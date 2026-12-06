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

test('setup weekly schedule can be created by dragging and is submitted', async ({ adminPage }) => {
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const setup = {
    step: 1,
    availability: {
      user_id: 1,
      name: 'Admin',
      avatar: '',
      timezone: 'UTC',
      horizon: 30,
      schedule: Object.fromEntries(days.map(day => [day, []])),
    },
    service: { name: '', duration: 60, video: false, provider: '', address_enabled: false, address: '', phone: false, countries: '', require_phone: false },
    widget: { create_page: true, page_title: 'Booking', button_title: 'Book now', popup: true, close_by_cross: false, centered: false, open_calendar: false, full_width: false, week_view: false, staff_first: false, random_staff: false },
  };
  let submittedSchedule;

  await adminPage.route('**/wp-json/wappointment/v1/setup', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ data: { setup, users: [{ id: 1, name: 'Admin', email: 'admin@example.test' }], timezones: ['UTC'] } }),
  }));
  await adminPage.route('**/wp-json/wappointment/v1/setup/availability', async route => {
    submittedSchedule = route.request().postDataJSON().schedule;
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ data: { ...setup, step: 2, availability: route.request().postDataJSON() } }),
    });
  });

  await adminPage.goto('/wp-admin/admin.php?page=wappointment-calendar');
  await expect(adminPage.getByText('Set a standard weekly schedule')).toBeVisible();
  await adminPage.locator('.weekly-schedule-scroll').scrollIntoViewIfNeeded();
  const grid = adminPage.locator('.weekly-schedule-grid');
  const bounds = await grid.boundingBox();
  const x = bounds.x + (bounds.width / 14);
  await adminPage.mouse.move(x, bounds.y + 180);
  await adminPage.mouse.down();
  await adminPage.mouse.move(x, bounds.y + 225, { steps: 4 });
  await adminPage.mouse.up();

  const mondayRange = adminPage.getByRole('group', { name: 'monday 09:00 to 09:45 availability' });
  await expect(mondayRange).toBeVisible();
  const rangeBounds = await mondayRange.boundingBox();
  const gridBounds = await grid.boundingBox();
  await adminPage.mouse.move(rangeBounds.x + rangeBounds.width / 2, rangeBounds.y + rangeBounds.height / 2);
  await adminPage.mouse.down();
  await adminPage.mouse.move(gridBounds.x + (gridBounds.width * 1.5 / 7), gridBounds.y + 330, { steps: 5 });
  await adminPage.mouse.up();

  await expect(mondayRange).toHaveCount(0);
  const tuesdayRange = adminPage.getByRole('group', { name: 'tuesday 11:00 to 11:45 availability' });
  await expect(tuesdayRange).toBeVisible();
  const resizeHandle = adminPage.getByRole('button', { name: 'Resize tuesday availability end' });
  const resizeBounds = await resizeHandle.boundingBox();
  await adminPage.mouse.move(resizeBounds.x + resizeBounds.width / 2, resizeBounds.y + resizeBounds.height / 2);
  await adminPage.mouse.down();
  await adminPage.mouse.move(gridBounds.x + (gridBounds.width * 1.5 / 7), gridBounds.y + 375, { steps: 4 });
  await adminPage.mouse.up();
  await expect(adminPage.getByRole('group', { name: 'tuesday 11:00 to 12:15 availability' })).toBeVisible();

  await adminPage.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(adminPage.getByRole('heading', { name: '2. Service Setup' })).toBeVisible();
  expect(submittedSchedule.monday).toEqual([]);
  expect(submittedSchedule.tuesday).toEqual([{ start: '11:00', end: '12:15' }]);
});