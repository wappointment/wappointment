import { test, expect } from './fixtures';

test('calendar loads with month, week, list, and event action modes', async ({ adminPage }) => {
  const completedSetup = {
    step: 4,
    availability: { user_id: 1, name: 'Admin', avatar: '', timezone: 'UTC', horizon: 30, schedule: {} },
    service: { name: 'Consultation', duration: 60 },
    widget: {},
    booking_page: 0,
  };
  await adminPage.route('**/wp-json/wappointment/v1/setup', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ data: { setup: completedSetup, users: [], timezones: ['UTC'] } }),
  }));
  await adminPage.route('**/wp-json/wappointment/v1/calendar/events**', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ data: { configuration: { timezone: 'UTC', service: { id: 1, name: 'Consultation', duration: 60 }, locations: [] }, events: [
      { id: 'test-availability', title: 'Available', start: '2026-12-08T09:00:00Z', end: '2026-12-08T10:00:00Z', extendedProps: { kind: 'availability', recurrent: true } },
    ] } }),
  }));
  await adminPage.goto('/wp-admin/admin.php?page=wappointment-calendar');

  await expect(adminPage.getByRole('heading', { name: 'Calendar' })).toBeVisible();
  await expect(adminPage.locator('.fc-timeGridWeek-view')).toBeVisible();
  await expect(adminPage.locator('.fc-event').first()).toBeVisible();
  await expect(adminPage.getByRole('button', { name: 'Appointment', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await adminPage.getByRole('button', { name: 'Month', exact: true }).click();
  await expect(adminPage.locator('.fc-dayGridMonth-view')).toBeVisible();

  await adminPage.getByRole('button', { name: 'List', exact: true }).click();
  await expect(adminPage.locator('.fc-listWeek-view')).toBeVisible();

  await adminPage.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(adminPage.locator('.fc-timeGridWeek-view')).toBeVisible();

  await adminPage.getByRole('button', { name: 'Availability', exact: true }).click();
  await expect(adminPage.getByRole('button', { name: 'Availability', exact: true })).toHaveAttribute('aria-pressed', 'true');

  const startSlot = adminPage.locator('.fc-timegrid-slot-lane[data-time="09:00:00"]').first();
  const endSlot = adminPage.locator('.fc-timegrid-slot-lane[data-time="10:00:00"]').first();
  await startSlot.dragTo(endSlot);
  const dialog = adminPage.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Add availability' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);

  await adminPage.getByRole('button', { name: 'Busy time', exact: true }).click();
  await expect(adminPage.getByRole('button', { name: 'Busy time', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

// Setup coverage is maintained in setup.spec.js.
