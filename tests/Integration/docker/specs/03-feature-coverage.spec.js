const { test, expect } = require('../fixtures');
const { createHash, randomUUID } = require('node:crypto');

const username = 'playwright-admin';
const password = 'Playwright-Local-2026!';

async function login(page) {
    await page.goto('/wp-login.php');
    await page.locator('#user_login').fill(username);
    await page.locator('#user_pass').fill(password);
    await Promise.all([
        page.waitForURL(/wp-admin/),
        page.locator('#wp-submit').click(),
    ]);
    await page.goto('/wp-admin/admin.php?page=wappointment_calendar');
    await expect(page.locator('.fc')).toBeVisible();
}

async function api(page, method, path, data = {}) {
    return page.evaluate(async ({ method, path, data }) => {
        const url = new URL('/', window.location.origin);
        url.searchParams.set('rest_route', `/wappointment/v1/${path}`);
        const options = {
            method,
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                'X-WP-Nonce': window.apiWappointment.nonce,
            },
        };
        if (method === 'GET') {
            for (const [key, value] of Object.entries(data)) {
                url.searchParams.set(key, value);
            }
        } else {
            options.body = JSON.stringify(data);
        }
        const response = await fetch(url, options);
        return { status: response.status, body: await response.json() };
    }, { method, path, data });
}

async function wordpressApi(page, path, method, data) {
    return page.evaluate(async ({ path, method, data }) => {
        const response = await fetch(path, {
            method,
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                'X-WP-Nonce': window.apiWappointment.nonce,
            },
            body: data === undefined ? undefined : JSON.stringify(data),
        });
        return { status: response.status, body: await response.json() };
    }, { path, method, data });
}

function expectOk(result) {
    expect(result.status, JSON.stringify(result.body)).toBe(200);
    return result.body;
}

async function freeBookingFixture(page) {
    const availability = expectOk(await api(page, 'GET', 'availability'));
    const service = availability.services.find((item) =>
        item.labels.some((label) => label.text === 'Free') &&
        !item.options.slots &&
        item.locations.length &&
        item.options.durations.length
    );
    expect(service, 'The local fixture must have an assigned free service').toBeTruthy();
    const staff = availability.staffs.find((entry) => entry.services.includes(service.id));
    expect(staff, 'The free service must be assigned to a staff calendar').toBeTruthy();
    const duration = service.options.durations[0].duration;
    const increment = (availability.starting_each || duration) * 60;
    const candidates = [];
    for (const interval of staff.availability) {
        for (let time = interval[0]; time + duration * 60 <= interval[1]; time += increment) {
            if (time > Math.floor(Date.now() / 1000) + 7 * 86400) candidates.push(time);
        }
    }
    expect(candidates.length).toBeGreaterThan(1);
    return { service, staff, duration, candidates };
}

async function bookGuest(page, email, fixture) {
    const input = {
        email,
        name: 'Playwright Feature Visitor',
        phone: '+15551234567',
        ctz: 'UTC',
        location: fixture.service.locations[0].id,
        service: fixture.service.id,
        duration: fixture.duration,
        staff_id: fixture.staff.id,
    };
    for (const time of fixture.candidates.slice(0, 30)) {
        const result = await api(page, 'POST', 'services/booking', { ...input, time });
        if (result.status === 200) return result.body;
        expect(result.body.code).toBe('wappointment_error_rest');
        expect(result.body.message).toMatch(/cannot book|slot already booked/i);
    }
    throw new Error('No bookable slot found among the first 30 advertised candidates');
}

test.describe('03. Feature coverage: administration and WordPress integration', () => {
    test.beforeEach(async ({ page }) => {
        await login(page);
    });

    test('admin reads services, calendars, clients, orders and health diagnostics', async ({ page }) => {
        const services = expectOk(await api(page, 'GET', 'services'));
        expect(services.services.length).toBeGreaterThan(0);

        const calendars = expectOk(await api(page, 'GET', 'calendars'));
        expect(calendars.calendars.length).toBeGreaterThan(0);
        expect(calendars.calendars[0].services.length).toBeGreaterThan(0);

        const clients = expectOk(await api(page, 'GET', 'client', { page: 1 }));
        expect(clients.clients).toHaveProperty('data');

        const orders = expectOk(await api(page, 'GET', 'orders', { page: 1 }));
        expect(orders.orders).toHaveProperty('data');

        const health = expectOk(await api(page, 'GET', 'health'));
        expect(health).toBeTruthy();
    });

    test('advanced booking policies save and read back without losing prior values', async ({ page }) => {
        const values = {
            approval_mode: 2,
            week_starts_on: 2,
            buffer_time: 15,
            allow_cancellation: false,
            allow_rescheduling: false,
            hours_before_booking_allowed: 6,
            hours_before_cancellation_allowed: 48,
            hours_before_rescheduling_allowed: 48,
        };
        const original = {};

        try {
            for (const key of Object.keys(values)) {
                original[key] = expectOk(await api(page, 'GET', `settings/${key}`));
            }
            for (const [key, value] of Object.entries(values)) {
                expectOk(await api(page, 'POST', 'settings', { key, val: value }));
                expect(await api(page, 'GET', `settings/${key}`)).toMatchObject({
                    status: 200,
                    body: value,
                });
            }
        } finally {
            for (const [key, value] of Object.entries(original)) {
                await api(page, 'POST', 'settings', { key, val: value });
            }
        }
    });

    test('admin creates a delivery location and service, assigns it to staff, then removes it', async ({ page }) => {
        const availableCalendars = expectOk(await api(page, 'GET', 'calendars'));
        const calendar = availableCalendars.calendars[0];
        const originalServices = [...calendar.services];
        const unique = randomUUID().slice(0, 8);
        const locationIds = [];
        let serviceId;

        try {
            const location = expectOk(await api(page, 'POST', 'services/location', {
                name: `Test address ${unique}`,
                type: 1,
                options: { address: '123 Playwright Test Street' },
            }));
            locationIds.push(location.result.id);

            const phoneLocation = expectOk(await api(page, 'POST', 'services/location', {
                name: `Test phone ${unique}`,
                type: 2,
                options: { countries: ['CA', 'US'] },
            }));
            locationIds.push(phoneLocation.result.id);

            const videoLocation = expectOk(await api(page, 'POST', 'services/location', {
                name: `Test video ${unique}`,
                type: 5,
                options: { video: 'jitsi' },
            }));
            locationIds.push(videoLocation.result.id);
            expect(locationIds.every((id) => id > 0)).toBe(true);

            const service = expectOk(await api(page, 'POST', 'services', {
                name: `Test consultation ${unique}`,
                locations_id: locationIds,
                options: {
                    durations: [{ duration: 30 }],
                    fields: ['email', 'name'],
                },
            }));
            serviceId = service.result.id;
            expect(serviceId).toBeGreaterThan(0);

            const assigned = expectOk(await api(page, 'POST', 'calendars/services', {
                id: calendar.id,
                services: [...originalServices, serviceId],
            }));
            expect(assigned.message).toMatch(/assigned/i);

            const updatedCalendars = expectOk(await api(page, 'GET', 'calendars'));
            const updatedCalendar = updatedCalendars.calendars.find((entry) => entry.id === calendar.id);
            expect(updatedCalendar.services).toContain(serviceId);

            const publicAvailability = expectOk(await api(page, 'GET', 'availability'));
            const publicService = publicAvailability.services.find((entry) => entry.id === serviceId);
            expect(publicService).toBeTruthy();
            expect(publicService.locations.map((entry) => entry.id)).toEqual(expect.arrayContaining(locationIds));
        } finally {
            await api(page, 'POST', 'calendars/services', {
                id: calendar.id,
                services: originalServices,
            });
            if (serviceId) await api(page, 'POST', 'services/delete', { id: serviceId });
            for (const locationId of locationIds) {
                await api(page, 'POST', 'services/location/delete', { id: locationId });
            }
        }
    });

    test('a visitor pays on site and the admin processes the resulting order', async ({ page }) => {
        const calendars = expectOk(await api(page, 'GET', 'calendars'));
        const calendar = calendars.calendars[0];
        const originalServices = [...calendar.services];
        const onsiteEnabled = expectOk(await api(page, 'GET', 'settings/onsite_enabled'));
        const freeFixture = await freeBookingFixture(page);
        const unique = randomUUID().slice(0, 8);
        const email = `playwright-${unique}@example.test`;
        let locationId;
        let serviceId;
        let appointmentKey;

        try {
            expectOk(await api(page, 'POST', 'settings', { key: 'onsite_enabled', val: true }));
            const location = expectOk(await api(page, 'POST', 'services/location', {
                name: `Paid service address ${unique}`,
                type: 1,
                options: { address: '456 Playwright Test Street' },
            }));
            locationId = location.result.id;

            const service = expectOk(await api(page, 'POST', 'services', {
                name: `Paid consultation ${unique}`,
                locations_id: [locationId],
                options: {
                    woo_sellable: true,
                    durations: [{ duration: 30, woo_price: '25.00' }],
                    fields: ['email', 'name'],
                },
            }));
            serviceId = service.result.id;
            expectOk(await api(page, 'POST', 'calendars/services', {
                id: calendar.id,
                services: [...originalServices, serviceId],
            }));

            const availability = expectOk(await api(page, 'GET', 'availability'));
            const paidService = availability.services.find((item) => item.id === serviceId);
            expect(paidService).toBeTruthy();
            const paidFixture = { ...freeFixture, service: paidService, duration: 30 };
            const booking = await bookGuest(page, email, paidFixture);
            appointmentKey = booking.appointment.edit_key;
            expect(booking.payment_required).toBe(true);
            expect(booking.order.transaction_id).toMatch(/^onsite_[a-f0-9]{32}$/);

            const confirmation = expectOk(await api(page, 'POST', 'order/confirm', {
                transaction_id: booking.order.transaction_id,
                edit_key: appointmentKey,
            }));
            expect(confirmation.order.id).toBe(booking.order.id);

            const orders = expectOk(await api(page, 'GET', 'orders', { page: 1 }));
            expect(orders.orders.data.some((order) => order.id === booking.order.id)).toBe(true);

            const paid = expectOk(await api(page, 'POST', 'order/paid', {
                order_id: booking.order.id,
                purchase_info: 'Playwright payment fixture',
            }));
            expect(paid.message).toMatch(/paid/i);

            const cancelled = expectOk(await api(page, 'POST', 'order/cancel', {
                order_id: booking.order.id,
                cancel_info: 'Playwright cleanup',
            }));
            expect(cancelled.message).toMatch(/cancelled/i);
        } finally {
            await api(page, 'POST', 'calendars/services', {
                id: calendar.id,
                services: originalServices,
            });
            if (appointmentKey) await api(page, 'POST', 'appointment/patch', { appointmentkey: appointmentKey });
            if (serviceId) await api(page, 'POST', 'services/delete', { id: serviceId });
            if (locationId) await api(page, 'POST', 'services/location/delete', { id: locationId });
            await api(page, 'POST', 'settings', { key: 'onsite_enabled', val: onsiteEnabled });
        }
    });

    test('admin creates and removes an extra-availability override', async ({ page }) => {
        const calendars = expectOk(await api(page, 'GET', 'calendars'));
        const staffId = calendars.calendars[0].id;
        const start = Math.floor(Date.now() / 1000) + 45 * 86400;
        let statusId;

        try {
            const created = expectOk(await api(page, 'POST', 'status', {
                type: 'free',
                start,
                end: start + 30 * 60,
                timezone: 'UTC',
                staff_id: staffId,
            }));
            expect(created.message).toMatch(/extra free time added/i);

            const events = expectOk(await api(page, 'POST', 'events/list', {
                start: new Date(start * 1000).toISOString(),
                end: new Date((start + 60 * 60) * 1000).toISOString(),
                timezone: 'UTC',
                staff_id: staffId,
            }));
            expect(events).toHaveProperty('events');
            const override = events.events.find((event) => event.rendering === 'background');
            expect(override).toBeTruthy();
            statusId = override.delId;

            const removed = expectOk(await api(page, 'POST', 'status/delete', { id: statusId }));
            expect(removed.message).toMatch(/deleted/i);
            statusId = undefined;
        } finally {
            if (statusId) await api(page, 'POST', 'status/delete', { id: statusId });
        }
    });

    test('admin imports, refreshes and disconnects a mocked external ICS calendar', async ({ page }) => {
        const calendar = expectOk(await api(page, 'GET', 'calendars')).calendars[0];
        const remoteSetting = expectOk(await api(page, 'GET', 'settings/wp_remote'));
        const calendarUrl = `https://calendar.google.com/playwright-fixture.ics?${randomUUID()}`;
        const calendarId = createHash('md5').update(calendarUrl).digest('hex');
        let connected = false;

        try {
            expectOk(await api(page, 'POST', 'settings', { key: 'wp_remote', val: true }));
            const imported = expectOk(await api(page, 'POST', 'calendars/savecal', {
                calendar_id: calendar.id,
                calurl: calendarUrl,
            }));
            connected = true;
            expect(imported.message).toMatch(/saved/i);

            const refreshed = expectOk(await api(page, 'POST', 'calendars/refreshcalendars', {
                staff_id: calendar.id,
            }));
            expect(refreshed.message).toMatch(/refreshed/i);

            const eventDay = new Date(Date.now() + 14 * 86400000);
            eventDay.setUTCHours(10, 0, 0, 0);
            const events = expectOk(await api(page, 'POST', 'events/list', {
                start: new Date(eventDay.getTime() - 3600000).toISOString(),
                end: new Date(eventDay.getTime() + 2 * 3600000).toISOString(),
                timezone: 'UTC',
                staff_id: calendar.id,
            }));
            expect(events.events.some((event) => event.source === calendarId)).toBe(true);

            const disconnected = expectOk(await api(page, 'POST', 'calendars/disconnect', {
                staff_id: calendar.id,
                calendar_id: calendarId,
            }));
            expect(disconnected.message).toMatch(/disconnected/i);
            connected = false;
        } finally {
            if (connected) {
                await api(page, 'POST', 'calendars/disconnect', {
                    staff_id: calendar.id,
                    calendar_id: calendarId,
                });
            }
            await api(page, 'POST', 'settings', { key: 'wp_remote', val: remoteSetting });
        }
    });

    test('admin confirms, reschedules and cancels an appointment', async ({ page }) => {
        const approvalMode = expectOk(await api(page, 'GET', 'settings/approval_mode'));
        const fixture = await freeBookingFixture(page);
        const email = `playwright-${randomUUID()}@example.test`;
        const bookingKeys = [];
        let cancelled = false;

        try {
            expectOk(await api(page, 'POST', 'settings', { key: 'approval_mode', val: 2 }));
            const booking = await bookGuest(page, email, fixture);
            bookingKeys.push(booking.appointment.edit_key);
            expect(booking.appointment.status).toBe(0);

            const events = expectOk(await api(page, 'POST', 'events/list', {
                start: new Date((booking.appointment.start_at - 3600) * 1000).toISOString(),
                end: new Date((booking.appointment.end_at + 3600) * 1000).toISOString(),
                timezone: 'UTC',
                staff_id: fixture.staff.id,
            }));
            const appointmentId = events.events.find((event) => event.client.email === email)?.id;
            expect(appointmentId).toBeGreaterThan(0);

            const confirmed = expectOk(await api(page, 'POST', 'events/put', { id: appointmentId }));
            expect(confirmed.message).toMatch(/confirmed/i);

            const nextTime = fixture.candidates.find((time) =>
                time >= booking.appointment.start_at + fixture.duration * 60
            );
            expect(nextTime).toBeTruthy();
            const rescheduled = expectOk(await api(page, 'POST', 'events/patch', {
                id: appointmentId,
                start: nextTime,
            }));
            expect(rescheduled.message).toMatch(/updated/i);

            const cancelledResult = expectOk(await api(page, 'POST', 'events/delete', {
                id: appointmentId,
            }));
            expect(cancelledResult.message).toMatch(/cancelled/i);
            cancelled = true;
        } finally {
            if (!cancelled) {
                for (const appointmentkey of bookingKeys) {
                    await api(page, 'POST', 'appointment/patch', { appointmentkey });
                }
            }
            await api(page, 'POST', 'settings', { key: 'approval_mode', val: approvalMode });
        }
    });

    test('client search, editing, deletion and booking restoration work together', async ({ page }) => {
        const fixture = await freeBookingFixture(page);
        const email = `playwright-${randomUUID()}@example.test`;
        const bookingKeys = [];
        let clientId;

        try {
            const firstBooking = await bookGuest(page, email, fixture);
            bookingKeys.push(firstBooking.appointment.edit_key);

            const clients = expectOk(await api(page, 'GET', 'client', { page: 1, search: email }));
            const client = clients.clients.data.find((entry) => entry.email === email);
            expect(client).toBeTruthy();
            clientId = client.id;

            const editedName = 'Edited Playwright Visitor';
            expectOk(await api(page, 'POST', 'client', {
                id: clientId,
                email,
                name: editedName,
                options: client.options,
            }));
            const search = expectOk(await api(page, 'POST', 'client/search', { email }));
            expect(search.find((entry) => entry.id === clientId).name).toBe(editedName);

            expectOk(await api(page, 'POST', 'client/delete', { id: clientId }));
            await api(page, 'POST', 'appointment/patch', {
                appointmentkey: firstBooking.appointment.edit_key,
            });
            bookingKeys.length = 0;

            const restoredBooking = await bookGuest(page, email, fixture);
            bookingKeys.push(restoredBooking.appointment.edit_key);
            expect(restoredBooking.appointment.client.id).toBe(clientId);
            expect(restoredBooking.appointment.client.name).toBe('Playwright Feature Visitor');
        } finally {
            for (const appointmentkey of bookingKeys) {
                await api(page, 'POST', 'appointment/patch', { appointmentkey });
            }
        }
    });

    test('admin creates and edits reminders and sends a test email', async ({ page }) => {
        const initial = expectOk(await api(page, 'GET', 'reminder'));
        const reminder = JSON.parse(JSON.stringify(initial.defaultReminders.email));
        const unique = randomUUID().slice(0, 8);
        reminder.subject = `Playwright reminder ${unique}`;
        let reminderId;

        try {
            expectOk(await api(page, 'POST', 'reminder', reminder));

            const createdList = expectOk(await api(page, 'GET', 'reminder'));
            const created = createdList.reminders.find((item) => item.subject === reminder.subject);
            expect(created).toBeTruthy();
            reminderId = created.id;

            const updatedSubject = `Updated Playwright reminder ${unique}`;
            expectOk(await api(page, 'POST', 'reminder/patch', {
                ...reminder,
                id: reminderId,
                subject: updatedSubject,
            }));

            const updatedList = expectOk(await api(page, 'GET', 'reminder'));
            expect(updatedList.reminders.some((item) => item.subject === updatedSubject)).toBe(true);

            const mailConfig = expectOk(await api(page, 'GET', 'settings/mail_config'));
            const testEmail = expectOk(await api(page, 'POST', 'settings/sendtestemail', {
                data: mailConfig,
                recipient: 'preview@example.test',
            }));
            expect(testEmail.message).toMatch(/configuration completed/i);

            expectOk(await api(page, 'POST', 'reminder/delete', { id: reminderId }));
            reminderId = undefined;
            const deletedList = expectOk(await api(page, 'GET', 'reminder'));
            expect(deletedList.reminders.some((item) => item.id === created.id)).toBe(false);
        } finally {
            if (reminderId) await api(page, 'POST', 'reminder/delete', { id: reminderId });
        }
    });

    test('booking and appointment shortcodes render from a WordPress page', async ({ page }) => {
        const slug = `playwright-feature-${randomUUID().slice(0, 8)}`;
        let pageId;

        try {
            const created = await wordpressApi(page, '/?rest_route=/wp/v2/pages', 'POST', {
                title: 'Playwright shortcode integration',
                slug,
                status: 'publish',
                content: '[wap_widget popup title="Playwright appointment"]',
            });
            expect(created.status, JSON.stringify(created.body)).toBe(201);
            pageId = created.body.id;

            await page.goto(created.body.link);
            const button = page.getByRole('button', { name: 'Playwright appointment' });
            await expect(button).toBeVisible();
            await button.click();
            await expect(page.getByText('Consultation', { exact: true })).toBeVisible();
            await expect(page.locator('.calendarMonth')).toBeVisible();
        } finally {
            if (pageId) {
                const deleted = await wordpressApi(
                    page,
                    `/?rest_route=/wp/v2/pages/${pageId}&force=true`,
                    'DELETE'
                );
                expect(deleted.status, JSON.stringify(deleted.body)).toBe(200);
            }
        }
    });
});
