const { test, expect } = require('../fixtures');
const { randomUUID } = require('node:crypto');

let appointmentKey;

async function openBooking(page) {
    await page.goto('/?pagename=booking-page');
    await page.getByRole('button', { name: 'Book now' }).click();
    await expect(page.getByText('Consultation', { exact: true })).toBeVisible();
    await expect(page.locator('.calendarMonth .ddays .avail').first()).toBeVisible();
}

async function selectFutureSlot(page) {
    const header = page.locator('.calendarMonth > div').first();
    const currentMonth = await header.innerText();
    await page.locator('.calendarMonth .wbtn-top').last().click();
    await expect(header).not.toHaveText(currentMonth);
    const day = page.locator('.calendarMonth .ddays .avail')
        .filter({ hasText: /^\s*(?:[89]|[12]\d|3[01])\s*$/ }).first();
    await expect(day).toBeVisible();
    const date = (await day.innerText()).trim();
    await day.click();
    const slot = day.locator('xpath=../../..').locator('.wbtn-slot').first();
    await expect(slot).toBeVisible();
    const time = (await slot.innerText()).trim();
    await slot.click();
    return { date, time };
}

async function bookAppointment(page) {
    await openBooking(page);
    const slot = await selectFutureSlot(page);
    await page.getByRole('textbox', { name: /email/i }).fill(`playwright-${randomUUID()}@example.test`);
    await page.getByRole('textbox', { name: /full name/i }).fill('Playwright Visitor');
    const [response] = await Promise.all([
        page.waitForResponse((result) =>
            result.url().includes('/services/booking') && result.request().method() === 'POST'
        ),
        page.locator('.wbtn-confirm .wbtn-primary').click(),
    ]);
    const booking = await response.json();
    appointmentKey = booking.appointment && booking.appointment.edit_key;
    expect(response.status(), JSON.stringify(booking)).toBe(200);
    expect(appointmentKey).toMatch(/^[a-f0-9]{32}$/);
    expect(booking.payment_required).toBe(false);
    return { ...slot, booking };
}

async function openManagement(page, view) {
    const frontPage = await page.evaluate(() => window.apiWappointment.frontPage);
    const url = new URL(frontPage);
    url.searchParams.set('view', view);
    url.searchParams.set('appointmentkey', appointmentKey);
    await page.goto(url.toString());
}

async function loginAdmin(page) {
    await page.goto('/wp-login.php');
    await page.locator('#user_login').fill('playwright-admin');
    await page.locator('#user_pass').fill('Playwright-Local-2026!');
    await Promise.all([
        page.waitForURL(/wp-admin/),
        page.locator('#wp-submit').click(),
    ]);
    await page.goto('/wp-admin/admin.php?page=wappointment_calendar');
    await expect(page.locator('.fc')).toBeVisible();
}

async function adminApi(page, method, path, data = {}) {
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

async function createWidgetPage(page, shortcode) {
    const slug = `playwright-widget-${randomUUID().slice(0, 8)}`;
    const created = await page.evaluate(async ({ slug, shortcode }) => {
        const response = await fetch('/?rest_route=/wp/v2/pages', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                'X-WP-Nonce': window.apiWappointment.nonce,
            },
            body: JSON.stringify({
                title: 'Playwright booking widget options',
                slug,
                status: 'publish',
                content: shortcode,
            }),
        });
        return { status: response.status, body: await response.json() };
    }, { slug, shortcode });
    expect(created.status, JSON.stringify(created.body)).toBe(201);

    return {
        open: () => page.goto(`/?pagename=${slug}`),
        remove: async () => {
            const deleted = await page.evaluate(async (pageId) => {
                const response = await fetch(`/?rest_route=/wp/v2/pages/${pageId}&force=true`, {
                    method: 'DELETE',
                    credentials: 'same-origin',
                    headers: { 'X-WP-Nonce': window.apiWappointment.nonce },
                });
                return { status: response.status, body: await response.json() };
            }, created.body.id);
            expect(deleted.status, JSON.stringify(deleted.body)).toBe(200);
        },
    };
}

async function addSecondStaff(page) {
    const availabilityResult = await adminApi(page, 'GET', 'availability');
    expect(availabilityResult.status, JSON.stringify(availabilityResult.body)).toBe(200);
    const availability = availabilityResult.body;
    const service = availability.services.find((item) =>
        item.labels.some((label) => label.text === 'Free') &&
        !item.options.slots &&
        item.locations.length &&
        item.options.durations.length
    );
    expect(service, 'The local fixture must have an assigned free service').toBeTruthy();

    const calendarsResult = await adminApi(page, 'GET', 'calendars');
    expect(calendarsResult.status, JSON.stringify(calendarsResult.body)).toBe(200);
    const calendar = calendarsResult.body.calendars.find((item) =>
        item.services.includes(service.id)
    );
    expect(calendar, 'The free service must be assigned to a calendar').toBeTruthy();

    const name = `Playwright Staff ${randomUUID().slice(0, 8)}`;
    let createdId;
    try {
        const created = await adminApi(page, 'POST', 'calendars', {
            name,
            wp_uid: calendar.wp_uid,
            timezone: calendar.timezone,
            gravatar: calendar.gravatar,
            regav: calendar.regav,
            avb: calendar.avb,
        });
        expect(created.status, JSON.stringify(created.body)).toBe(200);
        createdId = created.body.result.id;
        expect(createdId).toBeGreaterThan(0);

        const assigned = await adminApi(page, 'POST', 'calendars/services', {
            id: createdId,
            services: [service.id],
        });
        expect(assigned.status, JSON.stringify(assigned.body)).toBe(200);

        const updatedAvailability = await adminApi(page, 'GET', 'availability');
        expect(updatedAvailability.status, JSON.stringify(updatedAvailability.body)).toBe(200);
        const eligibleStaff = updatedAvailability.body.staffs.filter((entry) =>
            entry.services.includes(service.id)
        );
        expect(eligibleStaff).toHaveLength(2);

        return {
            names: eligibleStaff.map((entry) => entry.n),
            remove: async () => {
                const deleted = await adminApi(page, 'POST', 'calendars/delete', { id: createdId });
                expect(deleted.status, JSON.stringify(deleted.body)).toBe(200);
            },
        };
    } catch (error) {
        if (createdId) await adminApi(page, 'POST', 'calendars/delete', { id: createdId });
        throw error;
    }
}

test.beforeEach(async () => {
    appointmentKey = undefined;
});

test.afterEach(async ({ request }) => {
    if (!appointmentKey) return;
    const response = await request.post('/?rest_route=/wappointment/v1/appointment/patch', {
        data: { appointmentkey: appointmentKey },
    });
    expect(response.status(), `Fixture cancellation failed: ${await response.text()}`).toBe(200);
});

test.describe('02. Visitor booking', () => {
    test('a guest books a free appointment', async ({ page }) => {
        const { time } = await bookAppointment(page);
        const confirmation = page.locator('.confirmation-cell');
        await expect(confirmation).toBeVisible();
        await expect(confirmation).toContainText('Appointment Booked');
        await expect(confirmation).toContainText('Consultation');
        await expect(confirmation).toContainText('60 min');
        await expect(confirmation).toContainText(time);
        await expect(confirmation).toContainText('123 Test Street');
        await page.getByText(/save it to your calendar/i).click();
        const calendarDownload = page.locator('.saveButtons a[download="event.ics"]').first();
        await expect(calendarDownload).toBeVisible();
        await expect(calendarDownload).toHaveAttribute('href', /.+/);
    });

    test('a guest can correct their details and return to the calendar', async ({ page }) => {
        await openBooking(page);
        await selectFutureSlot(page);
        await page.getByRole('textbox', { name: /email/i }).fill('invalid-email');
        await page.getByRole('textbox', { name: /full name/i }).fill('Playwright Visitor');
        const confirm = page.locator('.wbtn-confirm .wbtn-primary');
        await expect(confirm).toHaveClass(/wbtn-disabled/);
        await page.getByRole('textbox', { name: /email/i }).fill('visitor@example.test');
        await expect(confirm).not.toHaveClass(/wbtn-disabled/);
        await page.locator('.wbtn-confirm .wbtn-secondary').click();
        await expect(page.locator('.calendarMonth .ddays .dayselected')).toBeVisible();
    });

    test.describe('mobile', () => {
        test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

        test('a guest books from a phone', async ({ page }) => {
            const { time } = await bookAppointment(page);
            await expect(page.locator('.confirmation-cell')).toContainText(time);
        });
    });
});

test.describe('03. Appointment management', () => {
    test('a guest reschedules an appointment', async ({ page }) => {
        const { booking } = await bookAppointment(page);
        await expect(page.locator('.confirmation-cell')).toBeVisible();
        await openManagement(page, 'reschedule-event');
        await page.getByRole('button', { name: /reschedule/i }).click();
        const day = page.locator('.calendarMonth .ddays .dayselected');
        await expect(day).toBeVisible();
        const slot = day.locator('xpath=../../..').locator('.wbtn-slot').first();
        await expect(slot).toBeVisible();
        const time = (await slot.innerText()).trim();
        await slot.click();
        const [response] = await Promise.all([
            page.waitForResponse((result) =>
                result.url().includes('/booking/patch') && result.request().method() === 'POST'
            ),
            page.locator('.wbtn-confirm .wbtn-primary').click(),
        ]);
        expect(response.status(), await response.text()).toBe(200);
        expect((await response.json()).start_at).not.toBe(booking.appointment.start_at);
        await expect(page.locator('.confirmation-cell')).toContainText(time);
    });

    test('a guest cancels an appointment and the slot becomes available', async ({ page }) => {
        const { date, time } = await bookAppointment(page);
        await expect(page.locator('.confirmation-cell')).toBeVisible();
        await openManagement(page, 'cancel-event');
        await page.getByRole('button', { name: /cancel/i }).click();
        await expect(page.getByText('Are you sure you want to cancel your appointment?')).toBeVisible();
        const [response] = await Promise.all([
            page.waitForResponse((result) =>
                result.url().includes('/appointment/patch') && result.request().method() === 'POST'
            ),
            page.getByRole('button', { name: 'Confirm', exact: true }).click(),
        ]);
        if (response.status() === 200) appointmentKey = undefined;
        expect(response.status(), await response.text()).toBe(200);
        await expect(page.getByText('Appointment has been cancelled!')).toBeVisible();
        await openBooking(page);
        const header = page.locator('.calendarMonth > div').first();
        const currentMonth = await header.innerText();
        await page.locator('.calendarMonth .wbtn-top').last().click();
        await expect(header).not.toHaveText(currentMonth);
        const day = page.locator('.calendarMonth .ddays .avail').filter({ hasText: new RegExp(`^\\s*${date}\\s*$`) });
        await day.click();
        await expect(day.locator('xpath=../../..').locator('.wbtn-slot').filter({ hasText: time })).toBeVisible();
    });

});

test.describe('04. Booking widget shortcode options', () => {
    test.beforeEach(async ({ page }) => {
        await loginAdmin(page);
    });

    test('uses the configured booking button title', async ({ page }) => {
        const widgetPage = await createWidgetPage(page, '[wap_widget title="Schedule a visit"]');
        try {
            await widgetPage.open();
            await expect(page.getByRole('button', { name: 'Schedule a visit' })).toBeVisible();
        } finally {
            await widgetPage.remove();
        }
    });

    test('opens in a popup and the close control returns to the button', async ({ page }) => {
        const widgetPage = await createWidgetPage(
            page,
            '[wap_widget popup close_cross title="Popup appointment"]'
        );
        try {
            await widgetPage.open();
            await page.getByRole('button', { name: 'Popup appointment' }).click();
            await expect(page.locator('.wap-front.poppedup')).toBeVisible();
            await expect(page.locator('.wclose')).toBeVisible();
            await page.locator('.wclose').click();
            await expect(page.getByRole('button', { name: 'Popup appointment' })).toBeVisible();
            await expect(page.locator('.wap-front.poppedup')).toHaveCount(0);
        } finally {
            await widgetPage.remove();
        }
    });

    test('centers the booking widget in its container', async ({ page }) => {
        const widgetPage = await createWidgetPage(page, '[wap_widget center]');
        try {
            await widgetPage.open();
            await expect(page.locator('.wappo_module.d-flex.justify-content-center')).toBeVisible();
        } finally {
            await widgetPage.remove();
        }
    });

    test('automatically opens the calendar step', async ({ page }) => {
        const widgetPage = await createWidgetPage(page, '[wap_widget open]');
        try {
            await widgetPage.open();
            await expect(page.locator('.calendarMonth')).toBeVisible();
            await expect(page.locator('.wappointment_widget')).toHaveCount(0);
        } finally {
            await widgetPage.remove();
        }
    });

    test('expands the widget to the container width', async ({ page }) => {
        const widgetPage = await createWidgetPage(page, '[wap_widget large]');
        try {
            await widgetPage.open();
            await page.getByRole('button', { name: 'Book now!' }).click();
            await expect(page.locator('.wap-front.large-version')).toBeVisible();
        } finally {
            await widgetPage.remove();
        }
    });

    test('shows a week rather than a month of calendar days', async ({ page }) => {
        const widgetPage = await createWidgetPage(page, '[wap_widget week]');
        try {
            await widgetPage.open();
            await page.getByRole('button', { name: 'Book now!' }).click();
            const dayRows = page.locator('.calendarMonth .ddays');
            await expect(dayRows).toHaveCount(2);
        } finally {
            await widgetPage.remove();
        }
    });

    test('shows staff selection before service selection when requested', async ({ page }) => {
        const staff = await addSecondStaff(page);
        const widgetPage = await createWidgetPage(page, '[wap_widget staff_page]');
        try {
            await widgetPage.open();
            await page.getByRole('button', { name: 'Book now!' }).click();
            await expect(page.locator('.step-BookingStaffSelection .wbtn-staff')).toHaveCount(2);
        } finally {
            await widgetPage.remove();
            await staff.remove();
        }
    });

    test('randomly selects from all eligible staff instead of showing staff selection', async ({ page }) => {
        const staff = await addSecondStaff(page);
        const widgetPage = await createWidgetPage(page, '[wap_widget random]');
        try {
            await widgetPage.open();
            const button = page.getByRole('button', { name: 'Book now!' });
            await page.evaluate(() => {
                Math.random = () => 0.999999;
            });
            await button.click();
            const selectedStaff = page.locator('.wstaff-img');
            await expect(selectedStaff).toBeVisible();
            await expect(selectedStaff).toHaveAttribute('title', staff.names[staff.names.length - 1]);
            await expect(page.locator('.step-BookingStaffSelection')).toHaveCount(0);
        } finally {
            await widgetPage.remove();
            await staff.remove();
        }
    });
});