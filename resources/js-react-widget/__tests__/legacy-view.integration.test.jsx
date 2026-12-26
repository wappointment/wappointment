import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import BookingWidget from '../components/BookingWidget';
import bookingFetch from '../api';

jest.mock('../api');
jest.mock('@wordpress/i18n', () => ({ __: (text) => text }), { virtual: true });

const start = 1893571200;
const setBookingMock = (handler) => bookingFetch.mockImplementation((path, data, signal) => {
    if (path === '/booking/availability' && data.availability_bounds) {
        return Promise.resolve({ first_available_date: '1900-01-01', last_available_date: '2199-12-31' });
    }
    if (path === '/booking/availability' && data.end_date) {
        const dates = [];
        for (let day = new Date(`${data.date}T00:00:00Z`); day.toISOString().slice(0, 10) <= data.end_date; day.setUTCDate(day.getUTCDate() + 1)) {
            dates.push(day.toISOString().slice(0, 10));
        }
        return Promise.resolve({ available_dates: dates });
    }
    return handler(path, data, signal);
});
const catalog = {
    services: [
        { id: 1, name: 'Consultation', durations: [30], fields: ['name', 'email'] },
        { id: 4, name: 'Follow-up', durations: [30], fields: ['name', 'email'] },
    ],
    calendars: [{ id: 2, name: 'Organizer', timezone: 'UTC' }],
    locations: [
        { id: 3, name: 'Office', type: 1, fields: [] },
        { id: 5, name: 'Phone', type: 2, fields: ['phone'] },
    ],
    calendar_service: [{ calendar_id: 2, service_id: 1 }, { calendar_id: 2, service_id: 4 }],
    service_location: [
        { service_id: 1, location_id: 3 }, { service_id: 1, location_id: 5 },
        { service_id: 4, location_id: 3 },
    ],
};

beforeEach(() => {
    window.history.replaceState({}, '', '/');
    window.localStorage.clear();
    window.localStorage.setItem('wappointment-customer-timezone', 'UTC');
    window.wappointmentWidget = { locale: 'en-US', rtl: false, weekStartsOn: 1 };
    bookingFetch.mockReset();
    setBookingMock((path) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability') return Promise.resolve({ timezone: 'UTC', slots: [{ start, end: start + 1800 }] });
        if (path === '/booking') return Promise.resolve({
            id: 10, start, end: start + 1800, status: 1, edit_key: 'a'.repeat(32), notification_sent: true,
        });
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
});

test('legacy view progresses through choices, calendar, details, and persisted confirmation', async () => {
    render(<BookingWidget title="Reserve" />);
    fireEvent.click(screen.getByRole('button', { name: 'Reserve' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Consultation' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Phone' }));
    await screen.findByRole('group', { name: 'Choose appointment date' });
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    await waitFor(() => expect(screen.getByRole('group', { name: 'Choose appointment date' }).querySelectorAll('button:not(:disabled)').length).toBeGreaterThan(0));
    const dates = screen.getByRole('group', { name: 'Choose appointment date' }).querySelectorAll('button:not(:disabled)');
    fireEvent.click(dates[0]);
    const time = await screen.findByRole('button', { name: /8:00 AM/i });
    fireEvent.click(time);
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'visitor@example.invalid' } });
    fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: 'Visitor' } });
    fireEvent.click(screen.getByRole('button', { name: /Phone country/ }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Search countries' }), { target: { value: 'France' } });
    fireEvent.click(screen.getByRole('option', { name: /France/ }));
    fireEvent.change(screen.getByRole('textbox', { name: /^Phone/ }), { target: { value: '06 12 34 56 78' } });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByRole('group', { name: 'Choose appointment date' })).toBeVisible();
    fireEvent.click(await screen.findByRole('button', { name: /8:00 AM/i }));
    expect(screen.getByLabelText(/Full name/)).toHaveValue('Visitor');
    expect(screen.getByRole('button', { name: /Phone country: France \+33/ })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByRole('heading', { name: 'Appointment Booked' })).toBeVisible();
    expect(bookingFetch).toHaveBeenCalledWith('/booking', expect.objectContaining({
        service_id: '1', calendar_id: '2', location_id: '5', duration: '30',
        start: String(start), name: 'Visitor', phone: '+33612345678',
    }));
});

test('changing the selected date reloads availability and shows failures', async () => {
    setBookingMock((path) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability') return Promise.reject(new Error('Availability unavailable'));
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
    render(<BookingWidget configuration={{ open: true }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Consultation' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Office' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Availability unavailable');
    const before = bookingFetch.mock.calls.filter(([path]) => path === '/booking/availability').length;
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    await waitFor(() => expect(bookingFetch.mock.calls.filter(([path]) => path === '/booking/availability').length).toBeGreaterThan(before));
});

test('automatically opens the first available date and lets the visitor choose a time', async () => {
    setBookingMock((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability') {
            return Promise.resolve({
                timezone: 'UTC',
                ...(data.first_available ? { date: '2099-02-01', slots: [{ start, end: start + 1800 }] } : { slots: [] }),
            });
        }
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
    render(<BookingWidget configuration={{ open: true }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Consultation' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Office' }));
    expect(await screen.findByRole('button', { name: /8:00 AM/i })).toBeVisible();
    expect(screen.getByRole('button', { name: /Sunday, February 1, 2099/ })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(screen.getByRole('button', { name: /Sunday, February 1, 2099/ })).toBeEnabled());
    expect(screen.queryByRole('button', { name: /Find first available time/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Full name/)).not.toBeInTheDocument();
});

test('reports when no date is available in the booking window', async () => {
    setBookingMock((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability') return Promise.resolve({
            timezone: 'UTC', slots: [], ...(data.first_available ? { date: data.date } : {}),
        });
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
    render(<BookingWidget configuration={{ open: true }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Consultation' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Office' }));
    expect(await screen.findByText('No available times were found in the booking window.')).toBeVisible();
});

test('a manually selected date is not overwritten by an older first-available search', async () => {
    let finishSearch;
    setBookingMock((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability' && data.first_available) {
            return new Promise((resolve) => { finishSearch = resolve; });
        }
        if (path === '/booking/availability') return Promise.resolve({ timezone: 'UTC', slots: [] });
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
    render(<BookingWidget configuration={{ open: true }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Consultation' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Office' }));
    await waitFor(() => expect(finishSearch).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    const month = screen.getByRole('group', { name: 'Choose appointment date' });
    await act(async () => finishSearch({ date: '2099-02-01', timezone: 'UTC', slots: [{ start, end: start + 1800 }] }));
    expect(screen.getByRole('group', { name: 'Choose appointment date' })).toBe(month);
    expect(screen.queryByText('February 2099')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /8:00 AM/i })).not.toBeInTheDocument();
});
