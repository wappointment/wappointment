import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Setup from '../components/Setup';
import WeeklyScheduleEditor from '../components/WeeklyScheduleEditor';
import apiFetch from '../utils/apiFetch';

jest.mock('../utils/apiFetch');

const initial = {
  step: 0,
  availability: {
    user_id: 1, name: 'Admin', avatar: '', timezone: 'UTC', horizon: 60,
    schedule: Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
      .map(day => [day, day === 'monday' ? [{ start: '08:00', end: '12:00' }] : []])),
  },
  service: { name: '', duration: 60, video: false, provider: '', address_enabled: false, address: '', phone: false, countries: '', require_phone: false },
  widget: { create_page: true, page_title: 'Booking', button_title: 'Book now', popup: true, close_by_cross: false, centered: false, open_calendar: false, full_width: false, week_view: false, staff_first: false, random_staff: false },
};

beforeEach(() => {
  let state = JSON.parse(JSON.stringify(initial));
  apiFetch.mockReset();
  apiFetch.mockImplementation(async (path, options) => {
    if (path === '/setup') return { data: { setup: state, users: [{ id: 1, name: 'Admin', email: 'admin@example.test' }], timezones: ['UTC'] } };
    const body = JSON.parse(options.body);
    if (path === '/setup/start') state = { ...state, step: 1 };
    if (path === '/setup/availability') state = { ...state, availability: body, step: 2 };
    if (path === '/setup/service') state = { ...state, service: body, step: 3 };
    if (path === '/setup/finish') state = { ...state, widget: body, booking_page: 12, step: 4 };
    return { data: state };
  });
});

test('completes setup with independent delivery options and warns about unavailable booking', async () => {
  render(<Setup />);
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
  await screen.findByText('1. Weekly Availability');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText('2. Service Setup');
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Service name'), { target: { value: 'Consultation' } });
  fireEvent.click(screen.getByLabelText('At an address'));
  fireEvent.change(screen.getByLabelText('Address'), { target: { value: '123 Example Street' } });
  fireEvent.click(screen.getByLabelText('Phone'));
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Accepted countries/), { target: { value: 'GB, US' } });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText('3. Booking Widget Setup');
  fireEvent.click(screen.getByRole('button', { name: 'Finish setup' }));
  await screen.findByText('Setup saved');
  expect(screen.getByText(/page, if created, displays an unavailable message/)).toBeInTheDocument();
  expect(apiFetch).toHaveBeenCalledWith('/setup/service', expect.objectContaining({ method: 'POST' }));
});

test('shows server validation failures without advancing', async () => {
  apiFetch.mockImplementationOnce(async () => ({ data: { setup: { ...initial, step: 1 }, users: [{ id: 1, name: 'Admin', email: 'admin@example.test' }], timezones: ['UTC'] } }));
  apiFetch.mockRejectedValueOnce(Object.assign(new Error('HTTP 400'), { response: JSON.stringify({ message: 'Schedule times must be valid.' }) }));
  render(<Setup />);
  fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Schedule times must be valid.');
  await waitFor(() => expect(screen.getByText('1. Weekly Availability')).toBeInTheDocument());
});

test('dragging the weekly schedule creates a snapped availability range', () => {
  const schedule = Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day => [day, []]));
  const onChange = jest.fn();
  const { container } = render(<WeeklyScheduleEditor schedule={schedule} onChange={onChange} />);
  const grid = container.querySelector('.weekly-schedule-grid');
  grid.getBoundingClientRect = () => ({ left: 0, top: 0, width: 700, height: 1080, right: 700, bottom: 1080, x: 0, y: 0, toJSON: () => ({}) });
  const dispatchPointer = (type, coordinates) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, { button: 0, pointerId: 1, ...coordinates });
    grid.dispatchEvent(event);
  };

  act(() => {
    dispatchPointer('pointerdown', { clientX: 50, clientY: 180 });
    dispatchPointer('pointermove', { clientX: 50, clientY: 240 });
    dispatchPointer('pointerup', { clientX: 50, clientY: 240 });
  });

  expect(onChange).toHaveBeenCalledWith({
    monday: [{ start: '09:00', end: '10:00' }],
    tuesday: [],
    wednesday: [],
    thursday: [],
    friday: [],
    saturday: [],
    sunday: [],
  });
});
