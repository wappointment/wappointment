import { test, expect } from './fixtures';

test('setup start and next transitions retain the API setup state', async ({ adminPage }) => {
  const setup = {
    step: 0,
    availability: {
      user_id: 1,
      name: 'Admin',
      avatar: '',
      timezone: 'UTC',
      horizon: 30,
      schedule: Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day => [day, []])),
    },
    service: {
      name: '', duration: 60, video: false, provider: '', address_enabled: false,
      address: '', phone: false, countries: '', require_phone: false,
    },
    widget: {
      create_page: true, page_title: 'Booking', button_title: 'Book now', popup: true,
      close_by_cross: false, centered: false, open_calendar: false, full_width: false,
      week_view: false, staff_first: false, random_staff: false,
    },
  };

  await adminPage.route('**/wp-json/wappointment/v1/setup', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      data: {
        setup,
        users: [{ id: 1, name: 'Admin', email: 'admin@example.test' }],
        timezones: ['UTC'],
      },
    }),
  }));
  await adminPage.route('**/wp-json/wappointment/v1/setup/start', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ data: { setup: { ...setup, step: 1 } } }),
  }));
  await adminPage.route('**/wp-json/wappointment/v1/setup/availability', async route => {
    const availability = route.request().postDataJSON();
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ data: { setup: { ...setup, step: 2, availability } } }),
    });
  });

  await adminPage.goto('/wp-admin/admin.php?page=wappointment-calendar');
  await adminPage.getByRole('button', { name: 'Start' }).click();
  await expect(adminPage.getByRole('heading', { name: '1. Weekly Availability' })).toBeVisible();
  await adminPage.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(adminPage.getByRole('heading', { name: '2. Service Setup' })).toBeVisible();
});

test('setup weekly schedule can be created, moved, resized, and submitted', async ({ adminPage }) => {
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
    service: {
      name: '', duration: 60, video: false, provider: '', address_enabled: false,
      address: '', phone: false, countries: '', require_phone: false,
    },
    widget: {
      create_page: true, page_title: 'Booking', button_title: 'Book now', popup: true,
      close_by_cross: false, centered: false, open_calendar: false, full_width: false,
      week_view: false, staff_first: false, random_staff: false,
    },
  };
  let submittedSchedule;

  await adminPage.route('**/wp-json/wappointment/v1/setup', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      data: {
        setup,
        users: [{ id: 1, name: 'Admin', email: 'admin@example.test' }],
        timezones: ['UTC'],
      },
    }),
  }));
  await adminPage.route('**/wp-json/wappointment/v1/setup/availability', async route => {
    const availability = route.request().postDataJSON();
    submittedSchedule = availability.schedule;
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ data: { setup: { ...setup, step: 2, availability } } }),
    });
  });

  await adminPage.goto('/wp-admin/admin.php?page=wappointment-calendar');
  await expect(adminPage.getByText('Set a standard weekly schedule')).toBeVisible();
  await adminPage.locator('.weekly-schedule-scroll').scrollIntoViewIfNeeded();

  const grid = adminPage.locator('.weekly-schedule-grid');
  const bounds = await grid.boundingBox();
  const mondayX = bounds.x + (bounds.width / 14);

  await adminPage.mouse.move(mondayX, bounds.y + 180);
  await adminPage.mouse.down();
  await adminPage.mouse.move(mondayX, bounds.y + 225, { steps: 4 });
  await adminPage.mouse.up();

  const mondayRange = adminPage.getByRole('group', { name: 'monday 09:00 to 09:45 availability' });
  await expect(mondayRange).toBeVisible();

  const rangeBounds = await mondayRange.boundingBox();
  await adminPage.mouse.move(rangeBounds.x + rangeBounds.width / 2, rangeBounds.y + rangeBounds.height / 2);
  await adminPage.mouse.down();
  await adminPage.mouse.move(bounds.x + (bounds.width * 1.5 / 7), bounds.y + 330, { steps: 5 });
  await adminPage.mouse.up();

  await expect(mondayRange).toHaveCount(0);
  const tuesdayRange = adminPage.getByRole('group', { name: 'tuesday 11:00 to 11:45 availability' });
  await expect(tuesdayRange).toBeVisible();

  const resizeHandle = adminPage.getByRole('button', { name: 'Resize tuesday availability end' });
  const resizeBounds = await resizeHandle.boundingBox();
  await adminPage.mouse.move(resizeBounds.x + resizeBounds.width / 2, resizeBounds.y + resizeBounds.height / 2);
  await adminPage.mouse.down();
  await adminPage.mouse.move(bounds.x + (bounds.width * 1.5 / 7), bounds.y + 375, { steps: 4 });
  await adminPage.mouse.up();

  await expect(adminPage.getByRole('group', { name: 'tuesday 11:00 to 12:15 availability' })).toBeVisible();
  await adminPage.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(adminPage.getByRole('heading', { name: '2. Service Setup' })).toBeVisible();

  expect(submittedSchedule.monday).toEqual([]);
  expect(submittedSchedule.tuesday).toEqual([{ start: '11:00', end: '12:15' }]);
});

test('service setup supports independent delivery options and server validation', async ({ adminPage }) => {
  const setup = {
    step: 2,
    availability: {
      user_id: 1, name: 'Admin', avatar: '', timezone: 'UTC', horizon: 30,
      schedule: Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day => [day, []])),
    },
    service: {
      name: '', duration: 60, video: false, provider: '', address_enabled: false,
      address: '', phone: false, countries: '', require_phone: false,
    },
    widget: {
      create_page: true, page_title: 'Booking', button_title: 'Book now', popup: true,
      close_by_cross: false, centered: false, open_calendar: false, full_width: false,
      week_view: false, staff_first: false, random_staff: false,
    },
  };

  await adminPage.route('**/wp-json/wappointment/v1/setup', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ data: { setup, users: [{ id: 1, name: 'Admin', email: 'admin@example.test' }], timezones: ['UTC'] } }),
  }));
  await adminPage.route('**/wp-json/wappointment/v1/setup/service', route => route.fulfill({
    contentType: 'application/json',
    status: 400,
    body: JSON.stringify({ message: 'Enter a service name, duration and valid details for each selected delivery type.' }),
  }));

  await adminPage.goto('/wp-admin/admin.php?page=wappointment-calendar');
  await expect(adminPage.getByRole('heading', { name: '2. Service Setup' })).toBeVisible();

  await adminPage.getByLabel('Service name').fill('Consultation');
  await adminPage.getByRole('checkbox', { name: 'At an address', exact: true }).check();
  await adminPage.getByRole('textbox', { name: 'Address', exact: true }).fill('123 Example Street');
  await adminPage.getByRole('checkbox', { name: 'Phone', exact: true }).check();
  await adminPage.getByLabel('Accepted countries (two-letter codes separated by commas)').fill('GB, US');

  await adminPage.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(adminPage.getByRole('alert')).toContainText('Enter a service name');
});
