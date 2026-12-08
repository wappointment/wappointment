import { test, expect } from './fixtures';

test('calendar drag offers appointment, blocked time, and free slot actions', async ({ adminPage }) => {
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
    body: JSON.stringify({ data: { configuration: { timezone: 'UTC', service: { id: 1, name: 'Consultation', duration: 60 }, locations: [{ id: 1, name: 'Main office' }] }, events: [
      { id: 'test-availability', title: 'Available', start: '2026-12-09T01:15:00Z', end: '2026-12-09T02:45:00Z', extendedProps: { kind: 'availability', recurrent: true } },
      { id: 'test-busy', title: 'Busy', start: '2026-12-09T03:15:00Z', end: '2026-12-09T04:45:00Z', extendedProps: { kind: 'busy', recurrent: false } },
      { id: 'test-appointment', title: 'Booked client', start: '2026-12-09T05:15:00Z', end: '2026-12-09T05:45:00Z', extendedProps: { kind: 'appointment', email: 'client@example.test' } },
    ] } }),
  }));
  await adminPage.goto('/wp-admin/admin.php?page=wappointment-calendar');

  await expect(adminPage.getByRole('heading', { name: 'Calendar' })).toBeVisible();
  await expect(adminPage.locator('.fc-timeGridWeek-view')).toBeVisible();
  await expect(adminPage.locator('.fc-event').first()).toBeVisible();

  await adminPage.getByRole('button', { name: 'Month', exact: true }).click();
  await expect(adminPage.locator('.fc-dayGridMonth-view')).toBeVisible();

  await adminPage.getByRole('button', { name: 'List', exact: true }).click();
  await expect(adminPage.locator('.fc-listWeek-view')).toBeVisible();

  await adminPage.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(adminPage.locator('.fc-timeGridWeek-view')).toBeVisible();

  await adminPage.addStyleTag({ content: '.fc-timegrid-event-harness, .fc-event { pointer-events: none !important; }' });
  const dragToOpenActionPicker = async (startTime = '01:00:00', endTime = '02:00:00') => {
    const startBounds = await adminPage.locator(`.fc-timegrid-slot-lane[data-time="${startTime}"]`).first().boundingBox();
    const endBounds = await adminPage.locator(`.fc-timegrid-slot-lane[data-time="${endTime}"]`).first().boundingBox();
    const x = startBounds.x + startBounds.width / 2;
    await adminPage.mouse.move(x, startBounds.y + startBounds.height / 2);
    await adminPage.mouse.down();
    await adminPage.mouse.move(x, endBounds.y + endBounds.height / 2, { steps: 4 });
    await adminPage.mouse.up();
    await expect(adminPage.getByRole('dialog')).toBeVisible();
    await expect(adminPage.getByRole('heading', { name: 'Choose what to add' })).toBeVisible();
  };

  await dragToOpenActionPicker('01:00:00', '02:00:00');
  const dialog = adminPage.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Open free slot' })).toBeDisabled();
  await expect(dialog.getByText('Overlaps existing free time.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Block time' })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await dragToOpenActionPicker('03:00:00', '04:00:00');
  await expect(dialog.getByRole('button', { name: 'Block time' })).toBeDisabled();
  await expect(dialog.getByText('Overlaps existing blocked time.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Open free slot' })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await dragToOpenActionPicker('05:00:00', '06:00:00');
  await expect(dialog.getByRole('button', { name: 'Book appointment for client' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Block time' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Open free slot' })).toBeDisabled();
  await expect(dialog.getByText('Overlaps a booked appointment.')).toHaveCount(3);
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await dragToOpenActionPicker('07:00:00', '08:00:00');
  await expect(dialog.getByRole('button', { name: 'Book appointment for client' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Block time' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Open free slot' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Open free slot' }).click();
  await expect(dialog.getByRole('heading', { name: 'Add free slot' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);

  await dragToOpenActionPicker();
  await dialog.getByRole('button', { name: 'Block time' }).click();
  await expect(dialog.getByRole('heading', { name: 'Add blocked time' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await dragToOpenActionPicker();
  await dialog.getByRole('button', { name: 'Book appointment for client' }).click();
  await expect(dialog.getByRole('heading', { name: 'Add appointment' })).toBeVisible();
  await expect(dialog.getByLabel('Customer name')).toBeVisible();
});

test('saving each calendar item reloads events for the current period', async ({ adminPage }) => {
  const completedSetup = {
    step: 4,
    availability: { user_id: 1, name: 'Admin', avatar: '', timezone: 'UTC', horizon: 30, schedule: {} },
    service: { name: 'Consultation', duration: 60 },
    widget: {},
    booking_page: 0,
  };
  let eventFetchCount = 0;
  let holdNextSave = false;
  let releasePendingSave = null;
  const savedEvents = [];
  await adminPage.route('**/wp-json/wappointment/v1/setup', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ data: { setup: completedSetup, users: [], timezones: ['UTC'] } }),
  }));
  await adminPage.route('**/wp-json/wappointment/v1/calendar/events**', async route => {
    if (route.request().method() === 'GET') {
      eventFetchCount += 1;
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            configuration: {
              timezone: 'UTC',
              service: { id: 1, name: 'Consultation', duration: 60 },
              locations: [{ id: 1, name: 'Main office' }],
            },
            events: [...savedEvents],
          },
        }),
      });
      return;
    }

    if (holdNextSave) {
      holdNextSave = false;
      await new Promise(resolve => { releasePendingSave = resolve; });
    }

    const event = route.request().postDataJSON();
    const savedEvent = {
      id: `saved-${savedEvents.length + 1}`,
      title: `Saved ${event.kind}`,
      start: `${event.start}:00Z`,
      end: `${event.end}:00Z`,
      extendedProps: { kind: event.kind },
    };
    savedEvents.push(savedEvent);
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: savedEvent }) });
  });

  await adminPage.goto('/wp-admin/admin.php?page=wappointment-calendar');
  await expect(adminPage.locator('.fc-timeGridWeek-view')).toBeVisible();
  await adminPage.addStyleTag({ content: '.fc-timegrid-event-harness, .fc-event { pointer-events: none !important; }' });

  const saveItem = async (startTime, endTime, actionLabel, saveLabel, customer = false, verifyOverlay = false) => {
    const startBounds = await adminPage.locator(`.fc-timegrid-slot-lane[data-time="${startTime}"]`).first().boundingBox();
    const endBounds = await adminPage.locator(`.fc-timegrid-slot-lane[data-time="${endTime}"]`).first().boundingBox();
    const x = startBounds.x + startBounds.width / 2;
    await adminPage.mouse.move(x, startBounds.y + startBounds.height / 2);
    await adminPage.mouse.down();
    await adminPage.mouse.move(x, endBounds.y + endBounds.height / 2, { steps: 4 });
    await adminPage.mouse.up();

    const dialog = adminPage.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Choose what to add' })).toBeVisible();
    await dialog.getByRole('button', { name: actionLabel }).click();
    if (customer) {
      await dialog.getByLabel('Customer name').fill('Test Client');
      await dialog.getByLabel('Customer email').fill('client@example.test');
    }

    const previousFetchCount = eventFetchCount;
    if (verifyOverlay) holdNextSave = true;
    await dialog.getByRole('button', { name: saveLabel }).click();
    if (verifyOverlay) {
      try {
        await expect.poll(() => typeof releasePendingSave).toBe('function');
        const overlay = adminPage.getByRole('status', { name: 'Saving calendar changes' });
        await expect(overlay).toBeVisible();
        await expect(overlay).toHaveCSS('position', 'fixed');
        await expect(overlay).toHaveCSS('inset', '0px');
        await expect(adminPage.locator('.wappointment-calendar-content')).toHaveAttribute('inert', '');
        await expect(overlay.locator('.wappointment-calendar-spinner')).toHaveCSS('animation-name', 'wappointment-calendar-spin');
      } finally {
        releasePendingSave?.();
        releasePendingSave = null;
      }
    }
    await expect.poll(() => eventFetchCount).toBeGreaterThan(previousFetchCount);
    await expect(adminPage.getByText(`Saved ${customer ? 'appointment' : saveLabel === 'Save blocked time' ? 'busy' : 'availability'}`)).toBeVisible();
    await adminPage.reload();
    await expect(adminPage.locator('.fc-timeGridWeek-view')).toBeVisible();
    await adminPage.addStyleTag({ content: '.fc-timegrid-event-harness, .fc-event { pointer-events: none !important; }' });
  };

  await saveItem('09:00:00', '10:00:00', 'Open free slot', 'Save free slot', false, true);
  await saveItem('09:00:00', '10:00:00', 'Block time', 'Save blocked time');
  await saveItem('09:00:00', '10:00:00', 'Book appointment for client', 'Save appointment', true);
});

test('calendar event icons delete busy/free events and reschedule or delete appointments', async ({ adminPage }) => {
  const completedSetup = {
    step: 4,
    availability: { user_id: 1, name: 'Admin', avatar: '', timezone: 'UTC', horizon: 30, schedule: {} },
    service: { name: 'Consultation', duration: 60 },
    widget: {},
    booking_page: 0,
  };
  const events = [
    { id: 'status-10', title: 'Busy', start: '2026-12-09T01:00:00Z', end: '2026-12-09T02:00:00Z', extendedProps: { kind: 'busy', recurrent: false, canManage: true } },
    { id: 'setup-availability-20261209-0', title: 'Available', start: '2026-12-09T03:00:00Z', end: '2026-12-09T04:00:00Z', extendedProps: { kind: 'availability', recurrent: true, canManage: true } },
    { id: 'appointment-21', title: 'Test Client', start: '2026-12-09T05:00:00Z', end: '2026-12-09T06:00:00Z', extendedProps: { kind: 'appointment', email: 'client@example.test', recurrent: false, canManage: true } },
  ];
  const mutations = [];

  await adminPage.route('**/wp-json/wappointment/v1/setup', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ data: { setup: completedSetup, users: [], timezones: ['UTC'] } }),
  }));
  await adminPage.route('**/wp-json/wappointment/v1/calendar/**', async route => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ data: { configuration: { timezone: 'UTC', service: { id: 1, name: 'Consultation', duration: 60 }, locations: [{ id: 1, name: 'Main office' }] }, events } }),
      });
      return;
    }

    const url = new URL(route.request().url());
    const rescheduleMatch = url.pathname.match(/\/calendar\/appointments\/(appointment-\d+)\/reschedule\/patch$/);
    if (rescheduleMatch) {
      const [, eventId] = rescheduleMatch;
      const update = route.request().postDataJSON();
      mutations.push({ eventId, operation: 'reschedule', body: update });
      const event = events.find(item => item.id === eventId);
      event.start = `${update.start}:00Z`;
      event.end = `${update.end}:00Z`;
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: { id: 21 } }) });
      return;
    }

    const match = url.pathname.match(/\/calendar\/events\/([^/]+)\/delete$/);
    expect(match).not.toBeNull();
    const [, eventId] = match;
    mutations.push({ eventId, operation: 'delete' });
    const eventIndex = events.findIndex(event => event.id === eventId);
    if (eventIndex !== -1) events.splice(eventIndex, 1);
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: { success: true } }) });
  });

  await adminPage.goto('/wp-admin/admin.php?page=wappointment-calendar');
  const busyEvent = adminPage.locator('.fc-event').filter({ hasText: 'Busy' }).first();
  const actionIcons = busyEvent.locator('.wappointment-event-actions');
  await expect(actionIcons).toHaveCSS('position', 'absolute');
  await expect(actionIcons).toHaveCSS('right', '1px');
  await expect(actionIcons.getByRole('button')).toHaveCount(1);
  await expect(actionIcons.getByRole('button', { name: 'Delete Busy' })).toBeVisible();
  const freeEvent = adminPage.locator('.fc-event').filter({ hasText: 'Available' }).first();
  await expect(freeEvent.locator('.wappointment-event-actions').getByRole('button')).toHaveCount(1);
  const appointmentEvent = adminPage.locator('.fc-event').filter({ hasText: 'Test Client' }).first();
  const appointmentActions = appointmentEvent.locator('.wappointment-event-actions');
  await expect(appointmentActions.getByRole('button')).toHaveCount(2);
  const rescheduleButton = appointmentActions.getByRole('button', { name: 'Reschedule Test Client' });
  await expect(appointmentActions.getByRole('button', { name: 'Delete Test Client' })).toBeVisible();

  adminPage.on('dialog', browserDialog => browserDialog.accept());
  for (const [eventId, title, actionLabel] of [
    ['status-10', 'Busy', 'Delete Busy'],
    ['setup-availability-20261209-0', 'Available', 'Delete occurrence Available'],
  ]) {
    const event = adminPage.locator('.fc-event').filter({ hasText: title }).first();
    const previousMutationCount = mutations.length;
    await event.getByRole('button', { name: actionLabel }).click();
    await expect.poll(() => mutations.length).toBeGreaterThan(previousMutationCount);
    expect(mutations.at(-1)).toMatchObject({ eventId });
    await expect(adminPage.locator('.fc-event').filter({ hasText: title })).toHaveCount(0);
  }

  await expect(adminPage.locator('.fc-event').filter({ hasText: 'Test Client' })).toBeVisible();
  await rescheduleButton.click();
  const rescheduleMode = adminPage.getByRole('status').filter({ hasText: 'Rescheduling Test Client' });
  await expect(rescheduleMode).toBeVisible();
  const ghost = adminPage.locator('.wappointment-calendar-reschedule-ghost');
  await expect(ghost).toBeVisible();
  await expect(ghost).toHaveCSS('border-top-style', 'dashed');
  await adminPage.mouse.move(320, 220);
  await expect.poll(() => ghost.evaluate(element => element.style.transform)).toContain('336px, 236px');

  const oldWeek = await adminPage.locator('.fc-toolbar-title').innerText();
  await adminPage.getByRole('button', { name: 'Next Week' }).click();
  await expect.poll(() => adminPage.locator('.fc-toolbar-title').innerText()).not.toBe(oldWeek);
  await expect(rescheduleMode).toBeVisible();

  const targetSlot = adminPage.locator('.fc-timegrid-slot-lane[data-time="07:00:00"]').first();
  const targetBounds = await targetSlot.boundingBox();
  await adminPage.mouse.click(targetBounds.x + targetBounds.width / 2, targetBounds.y + targetBounds.height / 2);
  const confirmation = adminPage.getByRole('dialog');
  await expect(confirmation.getByRole('heading', { name: 'Confirm reschedule' })).toBeVisible();
  await expect(confirmation.getByText('Move Test Client to this time?')).toBeVisible();
  await confirmation.getByRole('button', { name: 'Confirm reschedule' }).click();
  await expect.poll(() => mutations.length).toBe(3);
  expect(mutations.at(-1)).toMatchObject({ eventId: 'appointment-21', operation: 'reschedule' });
  expect(Date.parse(`${mutations.at(-1).body.end}:00Z`) - Date.parse(`${mutations.at(-1).body.start}:00Z`)).toBe(60 * 60 * 1000);
  await expect(adminPage.locator('.fc-event').filter({ hasText: 'Test Client' })).toBeVisible();

  const rescheduledAppointment = adminPage.locator('.fc-event').filter({ hasText: 'Test Client' }).first();
  await rescheduledAppointment.getByRole('button', { name: 'Delete Test Client' }).click();
  await expect.poll(() => mutations.length).toBe(4);
  expect(mutations.at(-1)).toMatchObject({ eventId: 'appointment-21', operation: 'delete' });
  await expect(adminPage.locator('.fc-event').filter({ hasText: 'Test Client' })).toHaveCount(0);
});

// Setup coverage is maintained in setup.spec.js.
