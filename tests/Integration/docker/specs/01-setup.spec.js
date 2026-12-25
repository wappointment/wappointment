const { test, expect } = require('../fixtures');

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
}

test.describe.serial('01. WordPress and plugin setup', () => {
    test('install WordPress', async ({ page }) => {
        await page.goto('/wp-admin/install.php');
        await expect(page.getByRole('heading', { name: 'Information needed' })).toBeVisible();
        await page.getByLabel('Site Title').fill('Wappointment Playwright');
        await page.getByLabel('Username').fill(username);
        await page.getByLabel('Password', { exact: true }).fill(password);
        await page.getByLabel('Your Email').fill('admin@example.test');
        await page.getByRole('checkbox', { name: /discourage search engines/i }).check();
        await page.getByRole('button', { name: 'Install WordPress' }).click();
        await expect(page.getByRole('heading', { name: 'Success!' })).toBeVisible();
    });

    test('activate Wappointment', async ({ page }) => {
        await login(page);
        await page.goto('/wp-admin/plugins.php');
        const plugin = page.locator('tr[data-slug="wappointment"]');
        await expect(plugin).toContainText('Wappointment');
        await plugin.getByRole('link', { name: 'Activate' }).click();
        await expect(page.getByText('Plugin activated.')).toBeVisible();
    });

    test('start the setup wizard', async ({ page }) => {
        await login(page);
        await page.goto('/wp-admin/admin.php?page=wappointment_calendar');
        await expect(page.getByRole('heading', { name: 'Welcome to Wappointment' })).toBeVisible();
        await page.getByRole('button', { name: 'Start', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Weekly Availability' })).toBeVisible();
    });

    test('save the default weekly availability', async ({ page }) => {
        await login(page);
        await page.goto('/wp-admin/admin.php?page=wappointment_calendar');
        await expect(page.getByRole('heading', { name: 'Weekly Availability' })).toBeVisible();
        await expect(page.getByText('UTC [+0:00]')).toBeVisible();
        await expect(page.getByText('60 days', { exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Service Setup' })).toBeVisible();
    });

    test('create a free address service', async ({ page }) => {
        await login(page);
        await page.goto('/wp-admin/admin.php?page=wappointment_calendar');
        await expect(page.getByRole('heading', { name: 'Service Setup' })).toBeVisible();
        await page.getByRole('textbox', { name: 'Service name' }).fill('Consultation');
        await page.getByRole('button', { name: /At an address/ }).click();
        await page.getByRole('textbox', { name: 'Address' }).fill('123 Test Street');
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Booking Widget Setup' })).toBeVisible();
    });

    test('create the booking page and finish setup', async ({ page }) => {
        await login(page);
        await page.goto('/wp-admin/admin.php?page=wappointment_calendar');
        await expect(page.getByRole('heading', { name: 'Booking Widget Setup' })).toBeVisible();
        await expect(page.getByRole('checkbox', { name: 'Create a booking page' })).toBeChecked();
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        await expect(page.locator('.fc')).toBeVisible();
    });
});