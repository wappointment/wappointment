const { test, expect } = require('@playwright/test');
const { randomUUID } = require('node:crypto');

const bookingPath = process.env.WAPPOINTMENT_BOOKING_PATH || '/booking-page/';
const serviceName = process.env.WAPPOINTMENT_SERVICE_NAME || 'Consultation';

async function openCalendar(page, selectedService = serviceName) {
    await page.goto(bookingPath);
    await page.getByRole('button', { name: 'Book now' }).click();
    await expect(page.getByText('Pick a service')).toBeVisible();
    await page.getByText(selectedService, { exact: true }).first().click();
    const day = page.locator('.calendarMonth .ddays .avail').first();
    await expect(day).toBeVisible();
    await day.click();
    await expect(page.locator('.wbtn-slot').first()).toBeVisible();
}

test('booking widget opens and presents its services', async ({ page }) => {
    await page.goto(bookingPath);
    await page.getByRole('button', { name: 'Book now' }).click();
    await expect(page.getByText('Pick a service')).toBeVisible();
    await expect(page.getByText(serviceName, { exact: true }).first()).toBeVisible();
});

test('service selection displays available dates and times', async ({ page }) => {
    await openCalendar(page);
    await expect(page.locator('.calendarMonth .dayselected')).toBeVisible();
    await expect(page.locator('.wbtn-slot').first()).not.toBeEmpty();
});

test('selecting a time opens the booking form and prevents invalid email submission', async ({ page }) => {
    await openCalendar(page);
    await page.locator('.wbtn-slot').first().click();
    const email = page.getByRole('textbox', { name: /email/i });
    await expect(email).toBeVisible();
    await email.fill('not-an-email');
    await page.getByRole('textbox', { name: /full name/i }).fill('Playwright Test');
    await page.getByRole('textbox', { name: /phone/i }).fill('+14165550123');
    await expect(page.locator('.wbtn-confirm .wbtn-primary')).toHaveClass(/wbtn-disabled/);
    await email.fill('playwright@example.test');
    await expect(page.locator('.wbtn-confirm .wbtn-primary')).not.toHaveClass(/wbtn-disabled/);
});

test('visitor can complete a free booking in the widget', async ({ page, request }) => {
    test.skip(process.env.WAPPOINTMENT_ALLOW_MUTATIONS !== '1', 'Set WAPPOINTMENT_ALLOW_MUTATIONS=1 for disposable booking tests');
    test.setTimeout(60000);
    await openCalendar(page, process.env.WAPPOINTMENT_UI_FREE_SERVICE_NAME || 'GET');
    const header = page.locator('.calendarMonth > div').first();
    const currentMonth = await header.innerText();
    await page.locator('.calendarMonth .wbtn-top').last().click();
    await expect(header).not.toHaveText(currentMonth);
    const futureDay = page.locator('.calendarMonth .ddays .avail')
        .filter({ hasText: /^\s*(?:[89]|[12]\d|3[01])\s*$/ }).first();
    await expect(futureDay, 'Free service needs available slots in the next month').toBeVisible();
    await futureDay.click();
    await expect(futureDay).toHaveClass(/dayselected/);
    await futureDay.locator('xpath=../../..').locator('.wbtn-slot').last().click();
    await page.getByRole('textbox', { name: /email/i }).fill(`playwright-${randomUUID()}@example.test`);
    await page.getByRole('textbox', { name: /full name/i }).fill('Playwright Test');
    await page.getByRole('textbox', { name: /phone/i }).fill('+14165550123');
    const confirm = page.locator('.wbtn-confirm .wbtn-primary');
    await expect(confirm).not.toHaveClass(/wbtn-disabled/);
    let booked;
    try {
        const [response] = await Promise.all([
            page.waitForResponse((response) =>
                response.url().includes('/services/booking') && response.request().method() === 'POST'
            ),
            confirm.click(),
        ]);
        expect(response.status(), await response.text()).toBe(200);
        booked = await response.json();
        expect(booked.appointment.edit_key).toMatch(/^[a-f0-9]{32}$/);
        expect(booked.payment_required).toBe(false);
        await expect(page.locator('.confirmation-cell')).toBeVisible();
    } finally {
        if (booked && booked.appointment && booked.appointment.edit_key) {
            const cleanup = await request.post('/?rest_route=/wappointment/v1/appointment/patch', {
                data: { appointmentkey: booked.appointment.edit_key },
            });
            expect(cleanup.status(), `Fixture cancellation failed: ${await cleanup.text()}`).toBe(200);
        }
    }
});

test('admin can open the dashboard, appointment calendar and settings', async ({ page }) => {
    const username = process.env.WAPPOINTMENT_ADMIN_USER;
    const password = process.env.WAPPOINTMENT_ADMIN_PASSWORD;
    test.skip(!username || !password, 'Set WAPPOINTMENT_ADMIN_USER and WAPPOINTMENT_ADMIN_PASSWORD');
    await page.goto('/wp-login.php');
    await page.locator('#user_login').fill(username);
    await page.locator('#user_pass').fill(password);
    await Promise.all([page.waitForURL(/wp-admin/), page.locator('#wp-submit').click()]);
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
    await page.goto('/wp-admin/admin.php?page=wappointment_calendar');
    await expect(page.locator('.fc')).toBeVisible();
    await page.goto('/wp-admin/admin.php?page=wappointment_settings');
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
    await expect(page.getByText('Calendars & Staff', { exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Weekly Availability' })).toBeVisible();
});
