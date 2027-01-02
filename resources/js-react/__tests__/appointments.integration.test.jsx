import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import Appointments from '../components/Appointments';
import WeekCalendar from '../components/WeekCalendar';
import CalendarSelectionModal from '../components/CalendarSelectionModal';
import { addDays, dateTimeInZone, daySegments, eventTimestamp, layoutEvents, shiftEvent, timestampInZone } from '../utils/calendarTime';
import { server } from './mocks/server';

jest.mock('@wordpress/i18n', () => ({
  __: (message) => message,
  sprintf: (format, ...values) => {
    let index = 0;
    return format.replace(/%s/g, () => String(values[index++]));
  },
}), { virtual: true });

const API_BASE = 'http://localhost:8080/wp-json/wappointment/v1';

function appointmentData() {
  return {
    appointments: [{
      id: '17', staff_id: '2', service_id: '3', location_id: '4',
      start_at: '2030-01-02 09:00:00', end_at: '2030-01-02 09:45:00',
      status: '1', client_name: 'Jamie Doe', client_email: 'jamie@example.invalid',
      service_name: 'Consultation', options: { locked: true },
    }],
    events: [{
      id: 'appointment-17', appointment_id: 17, calendar_id: 2, type: 'appointment_confirmed',
      title: 'Jamie Doe - Consultation', start_at: '2030-01-02 09:00:00',
      end_at: '2030-01-02 09:45:00',
    }, {
      id: 'status-4-1893578400', appointment_id: null, calendar_id: 2, status_id: 4, status_editable: true, type: 'availability_busy',
      title: 'Busy', start_at: '2030-01-02 10:00:00', end_at: '2030-01-02 11:00:00',
    }, {
      id: 'status-5-1893578400', appointment_id: null, calendar_id: 2, status_id: 5, status_editable: true, type: 'availability_free',
      title: 'Available', start_at: '2030-01-02 08:00:00', end_at: '2030-01-02 09:00:00',
    }],
    calendars: [{
      id: '2', name: 'Organizer', timezone: 'UTC',
      available_slots: [],
      available_intervals: [{ start: 1893571200, end: 1893578400 }],
      availability_error: null,
    }],
    services: [{ id: '3', name: 'Consultation', options: { durations: [{ duration: 30 }] } }],
    locations: [{ id: '4', name: 'Office', type: '1' }],
    total: 1,
    page: 1,
    per_page: 100,
  };
}

function appointmentDataInWeek(from) {
  const data = appointmentData();
  const day = dateTimeInZone(from, Intl.DateTimeFormat().resolvedOptions().timeZone).date;
  [...data.appointments, ...data.events].forEach((item) => {
    item.start_at = item.start_at.replace('2030-01-02', day);
    item.end_at = item.end_at.replace('2030-01-02', day);
  });
  return data;
}

beforeEach(() => {
  window.wappointmentData = {
    apiUrl: API_BASE,
    nonce: 'test',
    permissions: {
      appointmentsConfirm: true, appointmentsCancel: true, appointmentsBook: true,
      appointmentsEdit: true, appointmentsLock: true, appointmentsDelete: true,
      appointmentsForceDelete: true,
      calendarStatusesAdmin: true, clientsCreate: true,
    },
  };
});

test('shows only the calendar and keeps appointment actions on event click', async () => {
  server.use(http.get(`${API_BASE}/appointments`, ({ request }) => HttpResponse.json({
    success: true, data: appointmentDataInWeek(Number(new URL(request.url).searchParams.get('from'))),
  })));
  render(<Appointments />);

  await screen.findByRole('heading', { name: 'Week calendar' });
  expect(screen.queryByText('Calendar filters and appointment list')).not.toBeInTheDocument();
  expect(screen.queryByText('Appointment list and actions')).not.toBeInTheDocument();
  expect(screen.queryByText('Book an appointment using a form')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Select time range' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Show week' })).not.toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.getByText('Confirmed appointment')).toBeInTheDocument();
  expect(screen.getByText('Busy time')).toBeInTheDocument();
  expect(screen.getByText('Available time')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /Jamie Doe/ }));
  expect(screen.getByRole('button', { name: 'Unlock' })).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'Reschedule' }));
  expect(screen.getByText('Times are entered in UTC.')).toBeInTheDocument();
  expect(screen.getByLabelText('Date')).toBeInTheDocument();
  expect(screen.getByLabelText('Time')).toBeInTheDocument();
});

test('week navigation and calendar controls continue querying the selected range', async () => {
  const requests = [];
  const data = appointmentData();
  data.calendars.push({ ...data.calendars[0], id: '5', name: 'Other organizer' });
  data.services[0].options.durations.push({ duration: 60 });
  server.use(http.get(`${API_BASE}/appointments`, ({ request }) => {
    requests.push(new URL(request.url).searchParams);
    return HttpResponse.json({ success: true, data });
  }));
  render(<Appointments />);
  await screen.findByRole('heading', { name: 'Week calendar' });
  const firstFrom = Number(requests.at(-1).get('from'));
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const firstDay = dateTimeInZone(firstFrom, timezone).date;
  await userEvent.click(screen.getByRole('button', { name: 'Next week' }));
  await waitFor(() => expect(requests.at(-1).get('from')).toBe(String(timestampInZone(addDays(firstDay, 7), '00:00', timezone))));
  await userEvent.click(screen.getByRole('button', { name: 'Previous week' }));
  await waitFor(() => expect(requests.at(-1).get('from')).toBe(String(firstFrom)));
  await userEvent.selectOptions(screen.getByLabelText('Calendar'), '5');
  await waitFor(() => expect(requests.at(-1).get('calendar_id')).toBe('5'));
  await userEvent.selectOptions(screen.getByLabelText('Calendar interval'), '30');
  await waitFor(() => expect(requests.at(-1).get('calendar_duration')).toBe('30'));
});

  function renderCalendar(onSelect, overrides = {}) {
    window.PointerEvent = MouseEvent;
    const view = render(<WeekCalendar
      weekStart="2030-01-01" calendars={appointmentData().calendars} calendarId="2"
      events={[]} duration={60} timezone="UTC" saving={false}
      onMoveWeek={() => {}} onCalendarChange={() => {}} onDurationChange={() => {}}
      onTimezoneChange={() => {}} onSelect={onSelect} onEventClick={() => {}} {...overrides}
    />);
    const body = view.container.querySelector('.wap-week-body');
    calendarBounds(view.container);
    return { ...view, body };
  }

function calendarBounds(container) {
  const body = container.querySelector('.wap-week-body');
  const height = Number.parseFloat(body.style.height);
  body.getBoundingClientRect = () => ({ top: 0, left: 0, bottom: height, right: 812, width: 812, height });
  container.querySelectorAll('.wap-week-column').forEach((column, index) => {
    column.getBoundingClientRect = () => ({ top: 0, left: 70 + index * 106, right: 170 + index * 106, bottom: height, width: 100, height });
  });
  return body;
}

async function renderFutureAppointments({ permissions = {}, prepare = () => {}, failure } = {}) {
  window.PointerEvent = MouseEvent;
  Object.assign(window.wappointmentData.permissions, permissions);
  const mutations = [];
  const changes = new Map();
  let data;
  server.use(
    http.get(`${API_BASE}/appointments`, ({ request }) => {
      data = appointmentDataInWeek(Number(new URL(request.url).searchParams.get('from')));
      prepare(data);
      data.events = data.events.flatMap((event) => {
        if (!changes.has(event.id)) return [event];
        const change = changes.get(event.id);
        return change ? [{ ...event, ...change }] : [];
      });
      data.appointments = data.appointments.flatMap((appointment) => {
        const id = `appointment-${appointment.id}`;
        if (!changes.has(id)) return [appointment];
        const change = changes.get(id);
        return change ? [{ ...appointment, ...change }] : [];
      });
      return HttpResponse.json({ success: true, data });
    }),
    ...['appointments/:id/:operation', 'me/calendars/:calendarId/statuses/:statusId/:operation'].map((path) =>
      http.post(`${API_BASE}/${path}`, async ({ request, params }) => {
        const body = await request.json();
        mutations.push({ url: new URL(request.url), body });
        if (failure) return HttpResponse.json({ message: failure }, { status: 409 });
        const event = data.events.find((item) => params.id
          ? item.appointment_id === Number(params.id) : item.status_id === Number(params.statusId));
        if (['delete', 'force-delete'].includes(params.operation)) changes.set(event.id, null);
        else {
          const end = body.end ?? body.start + eventTimestamp(event.end_at) - eventTimestamp(event.start_at);
          const sqlDate = (timestamp) => new Date(timestamp * 1000).toISOString().slice(0, 19).replace('T', ' ');
          changes.set(event.id, { start_at: sqlDate(body.start), end_at: sqlDate(end) });
        }
        return HttpResponse.json({ success: true, data: { updated: true, deleted: true } });
      })),
  );
  const view = render(<Appointments />);
  await screen.findByRole('heading', { name: 'Week calendar' });
  await userEvent.selectOptions(screen.getByLabelText('Timezone'), 'UTC');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Next week' })).toBeEnabled());
  await userEvent.click(screen.getByRole('button', { name: 'Next week' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Next week' })).toBeEnabled());
  return { ...view, body: calendarBounds(view.container), mutations, data };
}

function dragEvent(body, event, hour, column = 1) {
  const button = body.querySelector(`[data-event-id="${event.id}"]`);
  const originHour = Number(dateTimeInZone(eventTimestamp(event.start_at), 'UTC').time.slice(0, 2));
  fireEvent.pointerDown(button, { button: 0, clientX: 120, clientY: originHour * 45 + 4 });
  fireEvent.pointerMove(body, { clientX: 120 + column * 106, clientY: hour * 45 + 4 });
  fireEvent.pointerUp(body, { clientX: 120 + column * 106, clientY: hour * 45 + 4 });
}

test.each([
  ['appointment', 0, 11, '/appointments/17/reschedule'],
  ['busy interval', 1, 12, '/me/calendars/2/statuses/4/put'],
  ['opened interval', 2, 10, '/me/calendars/2/statuses/5/put'],
])('moves an %s only after drop confirmation, preserving duration and calendar scope', async (_, index, hour, path) => {
  const { body, mutations, data } = await renderFutureAppointments();
  const event = data.events[index];
  const originalStart = eventTimestamp(event.start_at);
  const destination = originalStart + 26 * 3600;
  const button = body.querySelector(`[data-event-id="${event.id}"]`);
  const originalTop = button.style.top;
  dragEvent(body, event, hour);
  expect(screen.getByRole('dialog', { name: 'Move this event?' })).toHaveTextContent('From:');
  expect(screen.getByRole('dialog')).toHaveTextContent('To:');
  expect(mutations).toHaveLength(0);
  expect(button.style.top).toBe(originalTop);
  expect(body.querySelector('.wap-event-preview')).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(body.querySelector('.wap-event-preview')).not.toBeInTheDocument();
  expect(mutations).toHaveLength(0);

  dragEvent(body, event, hour);
  await userEvent.click(screen.getByRole('button', { name: 'Confirm move' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await waitFor(() => expect(screen.getByRole('button', { name: 'Next week' })).toBeEnabled());
  expect(mutations).toHaveLength(1);
  expect(mutations[0].url.pathname).toBe(`/wp-json/wappointment/v1${path}`);
  expect(mutations[0].body).toMatchObject(event.appointment_id
    ? { start: destination, date: dateTimeInZone(destination, 'UTC').date }
    : { start: destination, end: destination + eventTimestamp(event.end_at) - originalStart,
      type: event.type === 'availability_free' ? 0 : 1, recur: 0, scope: 'admin', single_only: true });
  if (!event.appointment_id) expect(mutations[0].url.searchParams.get('scope')).toBe('admin');
  expect(body.querySelector(`[data-event-id="${event.id}"]`).style.top).toBe(`${hour * 45}px`);
});

test.each([
  [0, 'Delete appointment', '/appointments/17/delete'],
  [1, 'Delete interval', '/me/calendars/2/statuses/4/delete'],
  [2, 'Delete interval', '/me/calendars/2/statuses/5/delete'],
])('confirms deletion for event %s and cancellation leaves it unchanged', async (index, label, path) => {
  const { body, mutations, data } = await renderFutureAppointments({
    prepare: (data) => { data.appointments[0].options.locked = false; },
  });
  const event = data.events[index];
  await userEvent.click(body.querySelector(`[data-event-id="${event.id}"] .wap-event-main`));
  await userEvent.click(screen.getByRole('button', { name: label }));
  expect(screen.getByRole('dialog', { name: 'Delete this event?' })).toHaveTextContent(event.title);
  expect(mutations).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Cancel', exact: true }));
  expect(body.querySelector(`[data-event-id="${event.id}"]`)).toBeInTheDocument();
  expect(mutations).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: label }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm deletion' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(mutations).toHaveLength(1);
  expect(mutations[0].url.pathname).toBe(`/wp-json/wappointment/v1${path}`);
  if (!event.appointment_id) expect(mutations[0].body).toEqual({ scope: 'admin', single_only: true });
  expect(body.querySelector(`[data-event-id="${event.id}"]`)).not.toBeInTheDocument();
});

test('failed moves retain the original event and self-scoped requests never claim manager access', async () => {
  const { body, mutations, data } = await renderFutureAppointments({
    permissions: { calendarStatusesAdmin: false, selfStatuses: true }, failure: 'This interval now repeats.',
  });
  const event = data.events[1];
  const originalTop = body.querySelector(`[data-event-id="${event.id}"]`).style.top;
  dragEvent(body, event, 12);
  await userEvent.click(screen.getByRole('button', { name: 'Confirm move' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('This interval now repeats.');
  expect(mutations[0].body).toMatchObject({ single_only: true });
  expect(mutations[0].body.scope).toBeUndefined();
  expect(mutations[0].url.searchParams.has('scope')).toBe(false);
  expect(body.querySelector(`[data-event-id="${event.id}"]`).style.top).toBe(originalTop);
  await userEvent.click(screen.getByRole('button', { name: 'Cancel', exact: true }));
  expect(body.querySelector('.wap-event-preview')).not.toBeInTheDocument();
  expect(screen.queryByText('Event moved.')).not.toBeInTheDocument();
});

test('failed deletions keep the event and report the failure inside the confirmation', async () => {
  const { body, data } = await renderFutureAppointments({ failure: 'Could not delete the interval.' });
  const event = data.events[2];
  await userEvent.click(body.querySelector(`[data-event-id="${event.id}"] .wap-event-main`));
  await userEvent.click(screen.getByRole('button', { name: 'Delete interval' }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm deletion' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not delete the interval.');
  expect(body.querySelector(`[data-event-id="${event.id}"]`)).toBeInTheDocument();
  expect(screen.queryByText('Event deleted.')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel', exact: true }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test.each([0, 1, 2])('event %s has a delete icon that opens confirmation without selecting or dragging', async (index) => {
  const { body, data, mutations } = await renderFutureAppointments({
    prepare: (data) => { data.appointments[0].options.locked = false; },
  });
  const event = data.events[index];
  const card = body.querySelector(`[data-event-id="${event.id}"]`);
  const remove = within(card).getByRole('button', { name: 'Delete event' });
  fireEvent.pointerDown(remove, { button: 0, clientX: 120, clientY: 409 });
  fireEvent.pointerMove(body, { clientX: 226, clientY: 491 });
  fireEvent.pointerUp(body, { clientX: 226, clientY: 491 });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(body.querySelector('.wap-range-highlight')).not.toBeInTheDocument();
  await userEvent.click(remove);
  expect(screen.getByRole('dialog', { name: 'Delete this event?' })).toHaveTextContent(event.title);
  expect(screen.queryByRole('region', { name: 'Appointment actions' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Availability actions' })).not.toBeInTheDocument();
  expect(mutations).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Cancel', exact: true }));
  expect(card).toBeInTheDocument();
  expect(mutations).toHaveLength(0);
});

test('the view icon shows appointment details beyond the list page and restores keyboard focus', async () => {
  const { body, data, mutations } = await renderFutureAppointments({
    prepare: (data) => { data.events[0].appointment = data.appointments[0]; data.appointments = []; },
  });
  const card = body.querySelector(`[data-event-id="${data.events[0].id}"]`);
  const view = within(card).getByRole('button', { name: 'View appointment' });
  await userEvent.click(view);
  const dialog = screen.getByRole('dialog', { name: 'Appointment details' });
  expect(dialog).toHaveTextContent('Jamie Doe');
  expect(dialog).toHaveTextContent('jamie@example.invalid');
  expect(dialog).toHaveTextContent('Consultation');
  expect(dialog).toHaveTextContent('Organizer');
  expect(dialog).toHaveTextContent('Office');
  expect(dialog).toHaveTextContent('Confirmed');
  expect(dialog).toHaveTextContent(/9:00.*9:45/);
  expect(dialog).toHaveTextContent('UTC');
  expect(mutations).toHaveLength(0);
  expect(screen.queryByRole('region', { name: 'Appointment actions' })).not.toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(view).toHaveFocus();
  expect(mutations).toHaveLength(0);
  expect(within(body.querySelector('[data-event-type="availability_busy"]')).queryByRole('button', { name: 'View appointment' }))
    .not.toBeInTheDocument();
  expect(within(body.querySelector('[data-event-type="availability_free"]')).queryByRole('button', { name: 'View appointment' }))
    .not.toBeInTheDocument();
});

test('the delete icon on a locked appointment makes force deletion explicit before any save', async () => {
  const { body, data, mutations } = await renderFutureAppointments();
  const card = body.querySelector(`[data-event-id="${data.events[0].id}"]`);
  const remove = within(card).getByRole('button', { name: 'Delete event' });
  expect(remove).toHaveAttribute('title', 'Force delete appointment');
  await userEvent.click(remove);
  expect(screen.getByRole('dialog', { name: 'Force delete this appointment?' })).toHaveTextContent('overrides this appointment lock');
  expect(mutations).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Cancel', exact: true }));
  expect(card).toBeInTheDocument();
});

test('locked appointment deletion requires explicit force confirmation', async () => {
  const { body, mutations, data } = await renderFutureAppointments();
  await userEvent.click(body.querySelector(`[data-event-id="${data.events[0].id}"] .wap-event-main`));
  expect(screen.getByRole('button', { name: 'Delete appointment' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Force delete appointment' }));
  expect(screen.getByRole('dialog', { name: 'Force delete this appointment?' })).toHaveTextContent('overrides this appointment lock');
  expect(mutations).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Confirm deletion' }));
  await waitFor(() => expect(mutations).toHaveLength(1));
  expect(mutations[0].url.pathname).toBe('/wp-json/wappointment/v1/appointments/17/force-delete');
});

test('appointment drops submit the organizers date, not the displayed date', async () => {
  const { body, mutations, data } = await renderFutureAppointments({
    prepare: (data) => { data.calendars[0].timezone = 'Asia/Tokyo'; },
  });
  const event = data.events[0];
  const start = eventTimestamp(event.start_at) + 35 * 3600;
  dragEvent(body, event, 20);
  await userEvent.click(screen.getByRole('button', { name: 'Confirm move' }));
  await waitFor(() => expect(mutations).toHaveLength(1));
  expect(mutations[0].body).toEqual({ start, date: dateTimeInZone(start, 'Asia/Tokyo').date });
  expect(mutations[0].body.date).not.toBe(dateTimeInZone(start, 'UTC').date);
});

test('recurring/external intervals and missing permissions are read-only and cannot start event or range drags', async () => {
  const { body, mutations, data } = await renderFutureAppointments({
    permissions: { appointmentsEdit: false, appointmentsDelete: false, appointmentsForceDelete: false,
      calendarStatusesAdmin: false, selfStatuses: false },
    prepare: (data) => {
      Object.assign(data.events[1], { recurring: true, status_editable: false });
      Object.assign(data.events[2], { type: 'external', status_editable: false });
    },
  });
  for (const event of data.events) {
    expect(body.querySelector(`[data-event-id="${event.id}"]`)).toHaveAttribute('data-draggable', 'false');
    dragEvent(body, event, 12);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(body.querySelector('.wap-range-highlight')).not.toBeInTheDocument();
    await userEvent.click(body.querySelector(`[data-event-id="${event.id}"] .wap-event-main`));
    const actions = screen.getByRole('region', { name: event.appointment_id ? 'Appointment actions' : 'Availability actions' });
    expect(within(actions).queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
    expect(within(body.querySelector(`[data-event-id="${event.id}"]`)).getByRole('button', { name: 'Delete event' })).toBeDisabled();
  }
  expect(screen.getByText('External or conditional availability is read-only here.')).toBeInTheDocument();
  expect(mutations).toHaveLength(0);
});

test('cancelled, out-of-grid, unchanged, and past event drops do not request a move', () => {
  const event = { ...appointmentData().events[1], start_at: '2030-01-01 10:00:00', end_at: '2030-01-01 11:00:00' };
  const onEventMove = jest.fn();
  const { body } = renderCalendar(jest.fn(), { events: [event], canMoveEvent: () => true, onEventMove });
  const button = body.querySelector('.wap-calendar-event');
  fireEvent.pointerDown(button, { button: 0, clientX: 120, clientY: 454 });
  fireEvent.pointerMove(body, { clientX: 226, clientY: 544 });
  fireEvent.pointerCancel(body);
  fireEvent.pointerUp(body, { clientX: 226, clientY: 544 });
  fireEvent.pointerDown(button, { button: 0, clientX: 120, clientY: 454 });
  fireEvent.pointerUp(body, { clientX: 900, clientY: 544 });
  fireEvent.pointerDown(button, { button: 0, clientX: 120, clientY: 454 });
  fireEvent.pointerUp(body, { clientX: 135, clientY: 454 });
  const clock = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2030-01-02T12:00:00Z'));
  dragEvent(body, event, 11);
  clock.mockRestore();
  expect(onEventMove).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('You cannot move an event into the past.');
});

test('a pointer-captured event click opens actions once and does not select a range', () => {
  const event = { ...appointmentData().events[1], start_at: '2030-01-01 10:00:00', end_at: '2030-01-01 11:00:00' };
  const onEventClick = jest.fn();
  const onSelect = jest.fn();
  const { body } = renderCalendar(onSelect, { events: [event], canMoveEvent: () => true, onEventClick });
  body.setPointerCapture = jest.fn();
  const button = body.querySelector('.wap-calendar-event');
  fireEvent.pointerDown(button, { button: 0, clientX: 120, clientY: 454, pointerId: 1 });
  fireEvent.pointerUp(body, { clientX: 120, clientY: 454, pointerId: 1 });
  fireEvent.click(body);
  expect(body.setPointerCapture).toHaveBeenCalled();
  expect(onEventClick).toHaveBeenCalledTimes(1);
  expect(onEventClick).toHaveBeenCalledWith(expect.objectContaining({ id: event.id }));
  expect(onSelect).not.toHaveBeenCalled();
});

test('moving an overnight continuation preserves the whole event, including DST duration', () => {
  const event = { ...appointmentData().events[1], start_at: '2030-01-01 23:30:17', end_at: '2030-01-02 01:30:17' };
  const onEventMove = jest.fn();
  const { body } = renderCalendar(jest.fn(), { events: [event], duration: 30, canMoveEvent: () => true, onEventMove });
  const continuation = body.querySelectorAll('.wap-calendar-event')[1];
  fireEvent.pointerDown(continuation, { button: 0, clientX: 226, clientY: 4 });
  fireEvent.pointerMove(body, { clientX: 332, clientY: 49 });
  fireEvent.pointerUp(body, { clientX: 332, clientY: 49 });
  expect(onEventMove).toHaveBeenCalledWith(expect.objectContaining({
    start: Date.parse('2030-01-03T00:30:17Z') / 1000, end: Date.parse('2030-01-03T02:30:17Z') / 1000,
  }));
  const dst = { start_at: '2030-03-09 06:30:00', end_at: '2030-03-09 08:30:00' };
  expect(shiftEvent(dst, 1440, 'America/New_York')).toEqual({
    start: Date.parse('2030-03-10T06:30:00Z') / 1000, end: Date.parse('2030-03-10T08:30:00Z') / 1000,
  });
  expect(() => shiftEvent({ ...dst, start_at: '2030-03-09 07:30:00' }, 1440, 'America/New_York')).toThrow(/daylight-saving/);
});

  test.each([
    ['forward', 409, 491],
    ['reverse', 491, 409],
  ])('selects and normalizes a %s drag including the final snapped cell', (_, from, to) => {
    const onSelect = jest.fn();
    const { body } = renderCalendar(onSelect);
    fireEvent.pointerDown(body, { button: 0, clientX: 120, clientY: from });
    fireEvent.pointerMove(body, { clientX: 120, clientY: to });
    expect(screen.getByRole('status')).toHaveTextContent(/9:00.*11:00/);
    expect(screen.getByRole('status').style.top).toBe('405px');
    expect(screen.getByRole('status').style.height).toBe('90px');
    fireEvent.pointerUp(body, { clientX: 120, clientY: to });
    expect(onSelect).toHaveBeenCalledWith({
      calendarId: '2', start: Date.parse('2030-01-01T09:00:00Z') / 1000,
      end: Date.parse('2030-01-01T11:00:00Z') / 1000,
    });
  });

  test('does not open a dialog for a click, cancelled drag, or past selection', () => {
    const onSelect = jest.fn();
    const { body, unmount } = renderCalendar(onSelect);
    fireEvent.pointerDown(body, { button: 0, clientX: 120, clientY: 409 });
    fireEvent.pointerUp(body, { clientX: 120, clientY: 414 });
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.pointerDown(body, { button: 0, clientX: 120, clientY: 409 });
    fireEvent.pointerMove(body, { clientX: 120, clientY: 491 });
    fireEvent.pointerCancel(body);
    fireEvent.pointerUp(body, { clientX: 120, clientY: 491 });
    expect(onSelect).not.toHaveBeenCalled();
    unmount();
    const { body: pastBody } = renderCalendar(onSelect, { weekStart: '2020-01-01' });
    fireEvent.pointerDown(pastBody, { button: 0, clientX: 120, clientY: 409 });
    fireEvent.pointerMove(pastBody, { clientX: 120, clientY: 491 });
    fireEvent.pointerUp(pastBody, { clientX: 120, clientY: 491 });
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('You cannot select a time in the past.');
  });

  test('changing the calendar interval changes range snapping and Escape cancels a live drag', () => {
    const onSelect = jest.fn();
    const { body } = renderCalendar(onSelect, { duration: 30 });
    fireEvent.pointerDown(body, { button: 0, clientX: 120, clientY: 431.5 });
    fireEvent.pointerMove(body, { clientX: 120, clientY: 454 });
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.pointerUp(body, { clientX: 120, clientY: 454 });
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.pointerDown(body, { button: 0, clientX: 120, clientY: 431.5 });
    fireEvent.pointerMove(body, { clientX: 120, clientY: 454 });
    fireEvent.pointerUp(body, { clientX: 120, clientY: 454 });
    expect(onSelect).toHaveBeenCalledWith({
      calendarId: '2', start: Date.parse('2030-01-01T09:30:00Z') / 1000,
      end: Date.parse('2030-01-01T10:30:00Z') / 1000,
    });
  });

  function renderSelection({ start = '2030-01-02T08:00:00Z', end = '2030-01-02T09:00:00Z', calendar, permissions, onClose, onSaved } = {}) {
    return render(<CalendarSelectionModal
      selection={{ calendarId: '2', start: Date.parse(start) / 1000, end: Date.parse(end) / 1000 }}
      calendar={calendar || appointmentData().calendars[0]} services={appointmentData().services}
      locations={appointmentData().locations} timezone="UTC"
      permissions={permissions || window.wappointmentData.permissions}
      onClose={onClose || (() => {})} onSaved={onSaved || (() => {})}
    />);
  }

  test('uses complete free intervals, not slot count, to gate open and block actions', async () => {
    const view = renderSelection();
    expect(screen.getByRole('button', { name: /Book an appointment/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Open this time/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Block this time/ })).toBeEnabled();
    view.unmount();
    renderSelection({ start: '2030-01-02T03:00:00Z', end: '2030-01-02T05:00:00Z' });
    expect(screen.getByRole('button', { name: /Open this time/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Block this time/ })).toBeDisabled();
  });

  test('cancel does not save and confirmed opening sends the exact selected range and admin scope', async () => {
    const requests = [];
    const onClose = jest.fn();
    const onSaved = jest.fn();
    server.use(http.post(`${API_BASE}/me/calendars/2/statuses`, async ({ request }) => {
      requests.push({ url: request.url, body: await request.json() });
      return HttpResponse.json({ success: true, data: { id: 9 } });
    }));
    renderSelection({ start: '2030-01-02T03:00:00Z', end: '2030-01-02T05:00:00Z', onClose, onSaved });
    await userEvent.click(screen.getByRole('button', { name: /Open this time/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(requests).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('open'));
    expect(requests).toEqual([{
      url: `${API_BASE}/me/calendars/2/statuses?scope=admin`,
      body: {
        type: 0, start: Date.parse('2030-01-02T03:00:00Z') / 1000,
        end: Date.parse('2030-01-02T05:00:00Z') / 1000, scope: 'admin',
        recur: 0, interval: 1, weekdays: [], month_day: null, until: null,
      },
    }]);
  });

  test('self-scoped blocking sends no admin scope and reports mutation failures', async () => {
    const requests = [];
    const onSaved = jest.fn();
    server.use(http.post(`${API_BASE}/me/calendars/2/statuses`, async ({ request }) => {
      requests.push({ url: request.url, body: await request.json() });
      return HttpResponse.json({ message: 'This calendar is not yours.' }, { status: 403 });
    }));
    renderSelection({ permissions: { selfStatuses: true }, onSaved });
    await userEvent.click(screen.getByRole('button', { name: /Block this time/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This calendar is not yours.');
    expect(onSaved).not.toHaveBeenCalled();
    expect(requests[0]).toMatchObject({ url: `${API_BASE}/me/calendars/2/statuses`, body: { type: 1 } });
    expect(requests[0].body).not.toHaveProperty('scope');
  });

  test.each([
    ['multi-day without available time', { end: '2030-01-03T09:00:00Z', calendar: {
      ...appointmentData().calendars[0], available_intervals: [],
    } }],
    ['unauthorized', { permissions: {} }],
  ])('disables all range actions for an %s selection', (_, options) => {
    renderSelection(options);
    expect(screen.getByRole('button', { name: /Book an appointment/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Open this time/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Block this time/ })).toBeDisabled();
  });

  test('allows blocking a multi-day range that intersects free time, but not booking or opening it', () => {
    renderSelection({ end: '2030-01-03T09:00:00Z' });
    expect(screen.getByRole('button', { name: /Book an appointment/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Open this time/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Block this time/ })).toBeEnabled();
  });

  test('book-on-behalf keeps the selected start and chosen service duration', async () => {
    const booked = [];
    const selectedStart = Date.parse('2030-01-02T08:00:00Z') / 1000;
    server.use(
      http.post(`${API_BASE}/booking/availability`, () => HttpResponse.json({ success: true, data: {
        slots: [{ start: selectedStart - 1800 }, { start: selectedStart }],
      } })),
      http.get(`${API_BASE}/clients`, () => HttpResponse.json({ success: true, data: {
        data: [{ id: '8', name: 'Jamie Doe', email: 'jamie@example.invalid' }],
      } })),
      http.post(`${API_BASE}/appointments/book`, async ({ request }) => {
        booked.push(await request.json());
        return HttpResponse.json({ success: true, data: { id: 18 } });
      }),
    );
    const onSaved = jest.fn();
    renderSelection({ onSaved });
    await userEvent.click(screen.getByRole('button', { name: /Book an appointment/ }));
    await userEvent.selectOptions(screen.getByLabelText('Service'), '3');
    expect(screen.getByLabelText('Duration')).toHaveValue('30');
    await userEvent.click(screen.getByRole('button', { name: 'Check selected time' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Search clients' }));
    await userEvent.selectOptions(await screen.findByLabelText('Client'), '8');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm Booking' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('book'));
    expect(booked).toEqual([{
      client_id: 8, service_id: 3, calendar_id: 2, location_id: 4,
      duration: 30, date: '2030-01-02', start: selectedStart,
    }]);
  });

  test('refuses to substitute another available starting time', async () => {
    server.use(http.post(`${API_BASE}/booking/availability`, () => HttpResponse.json({ success: true, data: {
      slots: [{ start: Date.parse('2030-01-02T09:00:00Z') / 1000 }],
    } })));
    renderSelection();
    await userEvent.click(screen.getByRole('button', { name: /Book an appointment/ }));
    await userEvent.selectOptions(screen.getByLabelText('Service'), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Check selected time' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The selected starting time is not available');
    expect(screen.queryByRole('button', { name: 'Confirm Booking' })).not.toBeInTheDocument();
  });

  test('creates a new client only once if booking fails and is retried', async () => {
    const clients = [];
    const bookings = [];
    const start = Date.parse('2030-01-02T08:00:00Z') / 1000;
    const onSaved = jest.fn();
    server.use(
      http.post(`${API_BASE}/booking/availability`, () => HttpResponse.json({ success: true, data: { slots: [{ start }] } })),
      http.post(`${API_BASE}/clients`, async ({ request }) => {
        clients.push(await request.json());
        return HttpResponse.json({ success: true, data: { id: 35 } });
      }),
      http.post(`${API_BASE}/appointments/book`, async ({ request }) => {
        bookings.push(await request.json());
        return bookings.length === 1
          ? HttpResponse.json({ message: 'Time was just booked.' }, { status: 409 })
          : HttpResponse.json({ success: true, data: { id: 36 } });
      }),
    );
    renderSelection({ onSaved });
    await userEvent.click(screen.getByRole('button', { name: /Book an appointment/ }));
    await userEvent.selectOptions(screen.getByLabelText('Service'), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Check selected time' }));
    await userEvent.click(await screen.findByRole('button', { name: 'New client' }));
    await userEvent.type(screen.getByLabelText('Name'), 'New client');
    await userEvent.type(screen.getByLabelText('Email'), 'new@example.invalid');
    await userEvent.type(screen.getByLabelText('Phone'), '123456789');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm Booking' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The client was created, but the booking failed');
    expect(onSaved).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm Booking' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('book'));
    expect(clients).toEqual([{ name: 'New client', email: 'new@example.invalid', options: { phone: '123456789' } }]);
    expect(bookings).toHaveLength(2);
    expect(bookings[1]).toMatchObject({ client_id: 35, start });
  });

  test('calendar events outside the visible appointment page can still open their reschedule form', async () => {
    server.use(http.get(`${API_BASE}/appointments`, ({ request }) => {
      const data = appointmentDataInWeek(Number(new URL(request.url).searchParams.get('from')));
      data.events[0].appointment = data.appointments[0];
      data.appointments = [];
      return HttpResponse.json({ success: true, data });
    }));
    render(<Appointments />);
    await screen.findByRole('heading', { name: 'Week calendar' });
    await userEvent.click(await screen.findByRole('button', { name: /Jamie Doe/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Reschedule' }));
    expect(screen.getByLabelText('Time')).toHaveValue('09:00');
    expect(screen.getByText('Times are entered in UTC.')).toBeInTheDocument();
  });

  test('clips an overnight event into both days and gives overlapping events distinct lanes', () => {
    const event = { id: 'overnight', start_at: '2030-01-01 23:00:00', end_at: '2030-01-02 01:00:00' };
    expect(daySegments([event], '2030-01-01', 'UTC')[0]).toMatchObject({ startMinute: 1380, endMinute: 1440 });
    expect(daySegments([event], '2030-01-02', 'UTC')[0]).toMatchObject({ startMinute: 0, endMinute: 60 });
    const layout = layoutEvents([
      { id: 'a', startMinute: 540, endMinute: 600 },
      { id: 'b', startMinute: 570, endMinute: 630 },
      { id: 'c', startMinute: 660, endMinute: 690 },
    ]);
    expect(layout.map(({ id, lane, lanes }) => ({ id, lane, lanes }))).toEqual([
      { id: 'a', lane: 0, lanes: 2 }, { id: 'b', lane: 1, lanes: 2 }, { id: 'c', lane: 0, lanes: 1 },
    ]);
  });

  test('queries and selects in the displayed timezone, including DST boundaries', async () => {
    expect(timestampInZone('2030-03-10', '00:00', 'America/New_York')).toBe(Date.parse('2030-03-10T05:00:00Z') / 1000);
    expect(timestampInZone('2030-03-11', '00:00', 'America/New_York')).toBe(Date.parse('2030-03-11T04:00:00Z') / 1000);
    expect(() => timestampInZone('2030-03-10', '02:30', 'America/New_York')).toThrow(/daylight-saving/);
    const requests = [];
    const data = appointmentData();
    data.calendars[0].timezone = 'America/New_York';
    server.use(http.get(`${API_BASE}/appointments`, ({ request }) => {
      requests.push(new URL(request.url));
      return HttpResponse.json({ success: true, data });
    }));
    render(<Appointments />);
    await screen.findByRole('heading', { name: 'Week calendar' });
    const firstDay = dateTimeInZone(Number(requests.at(-1).searchParams.get('from')), Intl.DateTimeFormat().resolvedOptions().timeZone).date;
    await userEvent.selectOptions(screen.getByLabelText('Timezone'), 'America/New_York');
    await waitFor(() => expect(requests.at(-1).searchParams.get('to')).toBe(String(timestampInZone(addDays(firstDay, 7), '00:00', 'America/New_York'))));
    expect(requests.at(-1).searchParams.get('from')).toBe(String(timestampInZone(firstDay, '00:00', 'America/New_York')));
  });
