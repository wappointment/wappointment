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