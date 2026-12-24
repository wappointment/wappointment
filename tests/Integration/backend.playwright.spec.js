const { test, expect } = require('@playwright/test');
const { randomUUID } = require('node:crypto');

const route = (path) => `/?rest_route=/wappointment/v1/${path}`;

async function availability(request) {
    const response = await request.get(route('availability'));
    expect(response.status()).toBe(200);
    return response.json();
}

function freeFixture(data) {
    const serviceId = process.env.WAPPOINTMENT_FREE_SERVICE_ID;
    const service = data.services.find((item) =>
        (!serviceId || String(item.id) === serviceId) &&
        item.labels.some((label) => label.text === 'Free') &&
        !item.options.slots &&
        item.locations.length &&
        item.options.durations.length &&
        data.staffs.some((staff) => staff.services.includes(item.id))
    );
    expect(service, 'Configure an assigned, non-group free service for integration tests').toBeTruthy();
    const staff = data.staffs.find((entry) => entry.services.includes(service.id));
    const duration = service.options.durations[0].duration;
    const minTime = Math.floor(Date.now() / 1000) + 7 * 86400;
    const increment = (data.starting_each || duration) * 60;
    const candidates = [];
    for (const interval of staff.availability) {
        if (interval.length !== 2) continue;
        for (let time = interval[0]; time + duration * 60 <= interval[1]; time += increment) {
            if (time > minTime) candidates.push(time);
        }
    }
    expect(candidates.length, 'Free service needs available slots at least seven days ahead').toBeGreaterThan(1);
    return { service, staff, duration, candidates };
}

async function expectPluginError(response, message) {
    expect(response.status()).toBe(500);
    const body = await response.json();
    expect(body.code).toBe('wappointment_error_rest');
    expect(body.message).toMatch(message);
    return body;
}

test('availability exposes consistent services, calendars, durations and intervals', async ({ request }) => {
    const data = await availability(request);
    expect(data.staffs.length).toBeGreaterThan(0);
    expect(data.services.length).toBeGreaterThan(0);
    for (const staff of data.staffs) {
        expect(staff.id).toBeGreaterThan(0);
        expect(Array.isArray(staff.services)).toBe(true);
        for (const interval of staff.availability) {
            expect(interval[0]).toBeGreaterThan(0);
            expect(interval[1]).toBeGreaterThan(interval[0]);
        }
    }
    const fixture = freeFixture(data);
    expect(fixture.duration).toBeGreaterThan(0);
    expect(fixture.service.locations[0].id).toBeGreaterThan(0);
});

test('date conversion honors the supplied timezone', async ({ request }) => {
    const timestamp = 1704110400;
    const utc = await request.post(route('convertdate'), { data: { timestamp, timezone: 'UTC' } });
    const tokyo = await request.post(route('convertdate'), { data: { timestamp, timezone: 'Asia/Tokyo' } });
    expect(utc.status()).toBe(200);
    expect(tokyo.status()).toBe(200);
    expect((await utc.json()).converted).toMatch(/12:00\s*pm/i);
    expect((await tokyo.json()).converted).toMatch(/9:00\s*pm/i);
});

for (const path of ['services', 'orders', 'health']) {
    test(`anonymous visitors cannot access admin ${path}`, async ({ request }) => {
        const response = await request.get(route(path));
        expect([401, 403]).toContain(response.status());
        expect((await response.json()).code).toBe('rest_forbidden');
    });
}

for (const value of [0, null, [0], '', '0', {}, true, 'onsite_ZZZ']) {
    test(`confirm rejects malformed transaction ID ${JSON.stringify(value)}`, async ({ request }) => {
        const response = await request.post(route('order/confirm'), { data: { transaction_id: value } });
        await expectPluginError(response, /forbidden/i);
    });
}

test('appointment lookup rejects malformed and unknown edit keys', async ({ request }) => {
    const malformed = await request.post(route('appointment'), { data: { appointmentkey: 0 } });
    await expectPluginError(malformed, /malformed/i);
    const missing = await request.post(route('appointment'), { data: { appointmentkey: '0'.repeat(32) } });
    await expectPluginError(missing, /can't find appointment/i);
});

for (const path of ['appointment/patch', 'booking/patch']) {
    test(`${path} rejects malformed appointment keys`, async ({ request }) => {
        const response = await request.post(route(path), {
            data: { appointmentkey: 0, time: 1800000000 },
        });
        await expectPluginError(response, /malformed/i);
    });
}

test('unknown order does not disclose appointment details', async ({ request }) => {
    const response = await request.post(route('order/confirm'), {
        data: { transaction_id: `onsite_${'a'.repeat(32)}`, edit_key: 'a'.repeat(32) },
    });
    const body = await expectPluginError(response, /unexpected error|forbidden/i);
    expect(JSON.stringify(body)).not.toMatch(/edit_key|@example\.(test|com)/i);
});

test('booking rejects invalid email and phone values', async ({ request }) => {
    const fixture = freeFixture(await availability(request));
    const valid = {
        email: `playwright-${randomUUID()}@example.test`,
        name: 'Playwright Test',
        phone: '+15551234567',
        ctz: 'UTC',
        time: fixture.candidates[0],
        location: fixture.service.locations[0].id,
        service: fixture.service.id,
        duration: fixture.duration,
        staff_id: fixture.staff.id,
    };
    let validationTime;
    for (const time of fixture.candidates.slice(0, 30)) {
        const response = await request.post(route('services/booking'), {
            data: { ...valid, time, email: 'not-an-email' },
        });
        const body = await response.json();
        expect(body.code).toBe('wappointment_error_rest');
        if (/review your fields/i.test(body.message)) {
            expect(body.data.errors.join(' ')).toMatch(/email/i);
            validationTime = time;
            break;
        }
        expect(body.message).toMatch(/cannot book|slot already booked/i);
    }
    expect(validationTime, 'No suitable slot found to exercise input validation').toBeTruthy();

    for (const [field, value, message] of [
        ['email', 'not-an-email', /email/i],
        ['phone', 'not-a-phone', /phone/i],
    ]) {
        const response = await request.post(route('services/booking'), {
            data: { ...valid, time: validationTime, [field]: value },
        });
        const body = await expectPluginError(response, /review your fields/i);
        expect(body.data.errors.join(' ')).toMatch(message);
    }
});

test('booking, lookup, double-booking prevention, rescheduling and cancellation', async ({ request }) => {
    test.skip(process.env.WAPPOINTMENT_ALLOW_MUTATIONS !== '1', 'Set WAPPOINTMENT_ALLOW_MUTATIONS=1 for disposable booking tests');
    test.setTimeout(120000);
    const fixture = freeFixture(await availability(request));
    const email = `playwright-${randomUUID()}@example.test`;
    const input = {
        email,
        name: 'Playwright Test',
        phone: '+15551234567',
        ctz: 'UTC',
        location: fixture.service.locations[0].id,
        service: fixture.service.id,
        duration: fixture.duration,
        staff_id: fixture.staff.id,
    };
    let booked;
    let bookedTime;
    let duplicateBooking;
    try {
        for (const time of fixture.candidates.slice(0, 30)) {
            const response = await request.post(route('services/booking'), { data: { ...input, time } });
            const body = await response.json();
            if (response.status() === 200) {
                expect(body.appointment).toBeTruthy();
                booked = body;
                bookedTime = time;
                break;
            }
            expect(body.code).toBe('wappointment_error_rest');
            expect(body.message).toMatch(/cannot book|slot already booked/i);
        }
        expect(booked, 'No bookable slot found among the first 30 advertised candidates').toBeTruthy();
        const appointment = booked.appointment;
        expect(appointment.edit_key).toMatch(/^[a-f0-9]{32}$/);
        expect(appointment.client.email).toBe(email);
        expect(appointment.start_at).toBe(bookedTime);
        expect(appointment.end_at - appointment.start_at).toBe(fixture.duration * 60);
        expect(booked.payment_required).toBe(false);

        const lookup = await request.post(route('appointment'), { data: { appointmentkey: appointment.edit_key } });
        expect(lookup.status()).toBe(200);
        const loaded = await lookup.json();
        expect(loaded.appointment.start_at).toBe(bookedTime);
        expect(loaded.client.email).toBe(email);
        expect(loaded.service.id).toBe(fixture.service.id);

        const duplicate = await request.post(route('services/booking'), {
            data: { ...input, email: `playwright-${randomUUID()}@example.test`, time: bookedTime },
        });
        if (duplicate.status() === 200) duplicateBooking = await duplicate.json();
        await expectPluginError(duplicate, /cannot book|slot already booked/i);

        const next = fixture.candidates.find((time) => time >= bookedTime + fixture.duration * 60);
        expect(next).toBeTruthy();
        const reschedule = await request.post(route('booking/patch'), {
            data: { appointmentkey: appointment.edit_key, time: next },
        });
        expect(reschedule.status(), await reschedule.text()).toBe(200);
        expect((await reschedule.json()).start_at).toBe(next);
        const reloaded = await request.post(route('appointment'), { data: { appointmentkey: appointment.edit_key } });
        expect(reloaded.status()).toBe(200);
        expect((await reloaded.json()).appointment.start_at).toBe(next);
    } finally {
        for (const result of [duplicateBooking, booked]) {
            if (!result || !result.appointment || !result.appointment.edit_key) continue;
            const cancel = await request.post(route('appointment/patch'), {
                data: { appointmentkey: result.appointment.edit_key },
            });
            expect(cancel.status(), `Fixture cancellation failed: ${await cancel.text()}`).toBe(200);
            expect((await cancel.json()).message).toMatch(/canceled/i);
            const lookup = await request.post(route('appointment'), {
                data: { appointmentkey: result.appointment.edit_key },
            });
            await expectPluginError(lookup, /can't find appointment/i);
        }
    }
});
