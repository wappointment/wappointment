import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import BookingWidget from '../components/BookingWidget';
import bookingFetch from '../api';
import apiFetch from '../../js-react/utils/apiFetch';
import Settings from '../../js-react/components/Settings';

jest.mock('../api');
jest.mock('@wordpress/i18n', () => ({ __: (text) => text }), { virtual: true });

const start = 1893571200;
const mockBounds = { first_available_date: '2029-01-01', last_available_date: '2099-12-31' };
const setBookingMock = (handler) => bookingFetch.mockImplementation((path, data, signal) => {
    if (path === '/booking/availability' && data.availability_bounds) return Promise.resolve(mockBounds);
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
    services: [{ id: 1, name: 'Consultation', durations: [30], fields: ['name', 'email'] }],
    calendars: [{ id: 2, name: 'Organizer', timezone: 'Europe/Paris' }],
    locations: [{ id: 3, name: 'Office', type: 1, fields: [] }],
    calendar_service: [{ calendar_id: 2, service_id: 1 }],
    service_location: [{ service_id: 1, location_id: 3 }],
};
const appointment = { id: 10, start, end: start + 1800, status: 1, edit_key: 'a'.repeat(32), notification_sent: false,
    service_id: 1, calendar_id: 2, location_id: 3, duration: 30 };

beforeEach(() => {
    jest.useFakeTimers({
        now: new Date('2030-01-02T08:00:00Z'),
        doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'nextTick', 'setImmediate', 'clearImmediate', 'performance', 'queueMicrotask'],
    });
    window.history.replaceState({}, '', '/');
    window.localStorage.clear();
    window.localStorage.setItem('wappointment-customer-timezone', 'UTC');
    window.wappointmentWidget = { locale: 'en-US', rtl: false, privacyPolicyUrl: '', weekStartsOn: 1 };
    bookingFetch.mockReset();
    setBookingMock((path) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability') return Promise.resolve({ timezone: 'Europe/Paris', slots: [{ start, end: start + 1800 }] });
        if (path === '/booking') return Promise.resolve(appointment);
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
});

afterEach(() => jest.useRealTimers());

test('keeps form labels unique across separately configured widget instances', async () => {
    render(<>
        <BookingWidget title="First booking" configuration={{ open: true }} instanceId="wappointment-1" />
        <BookingWidget title="Second booking" configuration={{ open: true }} instanceId="wappointment-2" />
    </>);

    await waitFor(() => expect(screen.getAllByRole('button', { name: 'UTC' })).toHaveLength(2));
    const timezoneButtons = screen.getAllByRole('button', { name: 'UTC' });
    fireEvent.click(timezoneButtons[0]);
    const firstSearchId = screen.getByRole('combobox', { name: 'Search timezones' }).id;
    fireEvent.click(timezoneButtons[1]);
    expect(screen.getByRole('combobox', { name: 'Search timezones' }).id).not.toBe(firstSearchId);
    expect(screen.getByRole('region', { name: 'First booking' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Second booking' })).toBeVisible();
});

async function chooseSlot() {
    render(<BookingWidget title="Reserve a meeting" />);
    fireEvent.click(screen.getByRole('button', { name: 'Reserve a meeting' }));
    const slot = await screen.findByRole('button', { name: /8:00 AM/i });
    fireEvent.click(slot);
    fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: 'Widget Customer' } });
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'customer@example.invalid' } });
}

test('only confirms a persisted booking and does not invent an email delivery', async () => {
    await chooseSlot();
    expect(bookingFetch).toHaveBeenCalledWith('/booking/availability', {
        service_id: '1', calendar_id: '2', location_id: '3', duration: '30', date: '2030-01-02',
    }, expect.any(AbortSignal));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm', exact: true }));
    expect(await screen.findByRole('heading', { name: 'Appointment Booked' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Appointment Booked' }).parentElement).toHaveClass('wap-confirmation-banner-booked');
    expect(screen.getByText('When:').parentElement).toHaveTextContent('2030');
    expect(screen.getByText('Service:').parentElement).toHaveTextContent('Consultation');
    expect(screen.getByText('Duration:').parentElement).toHaveTextContent('30 min');
    expect(screen.getByText('Location:').parentElement).toHaveTextContent('Office');
    expect(screen.getByText(/no confirmation email was sent/)).toBeVisible();
    expect(bookingFetch).toHaveBeenCalledWith('/booking', expect.objectContaining({
        service_id: '1', calendar_id: '2', location_id: '3', duration: '30',
        start: String(start), name: 'Widget Customer', email: 'customer@example.invalid',
    }));
});

test('downloads an escaped calendar event using the confirmed appointment time and details', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const createObjectURL = jest.fn(() => 'blob:wappointment-test');
    const revokeObjectURL = jest.fn();
    const clickAnchor = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
    try {
        await chooseSlot();
        fireEvent.click(screen.getByRole('button', { name: 'Confirm', exact: true }));
        await screen.findByRole('heading', { name: 'Appointment Booked' });
        fireEvent.click(screen.getByRole('button', { name: 'Add to calendar' }));

        const blob = createObjectURL.mock.calls[0][0];
        const content = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsText(blob);
        });
        expect(content).toContain('DTSTART:20300102T080000Z');
        expect(content).toContain('DTEND:20300102T083000Z');
        expect(content).toContain('SUMMARY:Consultation');
        expect(content).toContain('LOCATION:Office');
        expect(content).toContain('UID:10@');
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:wappointment-test');
    } finally {
        clickAnchor.mockRestore();
        if (originalCreateObjectURL) {
            Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: originalCreateObjectURL });
        } else {
            delete URL.createObjectURL;
        }
        if (originalRevokeObjectURL) {
            Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: originalRevokeObjectURL });
        } else {
            delete URL.revokeObjectURL;
        }
    }
});

test('prefills a signed-in customer and keeps the configured account email read-only', async () => {
    setBookingMock((path) => {
        if (path === '/booking/catalog') return Promise.resolve({
            ...catalog,
            customer: {
                name: 'Signed-in customer',
                email: 'account@example.invalid',
                phone: '',
                force_email: true,
            },
        });
        if (path === '/booking/availability') return Promise.resolve({
            timezone: 'Europe/Paris',
            slots: [{ start, end: start + 1800 }],
        });
        if (path === '/booking') return Promise.resolve(appointment);
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });

    render(<BookingWidget title="Reserve a meeting" />);
    fireEvent.click(screen.getByRole('button', { name: 'Reserve a meeting' }));
    fireEvent.click(await screen.findByRole('button', { name: /8:00 AM/i }));
    expect(await screen.findByLabelText(/Full name/)).toHaveValue('Signed-in customer');
    expect(screen.getByLabelText(/Email/)).toHaveValue('account@example.invalid');
    expect(screen.getByLabelText(/Email/)).toHaveAttribute('readonly');
});

test('finds the earliest available slot and persists the customer timezone', async () => {
    setBookingMock((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability') {
            return Promise.resolve(data.first_available
                ? { date: '2030-01-03', timezone: 'Europe/Paris', slots: [{ start, end: start + 1800 }] }
                : { timezone: 'Europe/Paris', slots: [] });
        }
        if (path === '/booking') return Promise.resolve(appointment);
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });

    render(<BookingWidget title="Reserve a meeting" configuration={{
        open: true, service_id: 1, calendar_id: 2, location_id: 3, duration: 30,
    }} />);
    await screen.findByRole('button', { name: /8:00 AM/i });
    fireEvent.click(screen.getByRole('button', { name: 'UTC' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Search timezones' }), { target: { value: 'honolulu' } });
    fireEvent.click(screen.getByRole('option', { name: 'Pacific/Honolulu' }));

    expect(screen.getByRole('button', { name: /Thursday, January 3, 2030/ })).toHaveAttribute('aria-pressed', 'true');
    expect(bookingFetch).toHaveBeenCalledWith('/booking/availability', {
        service_id: '1', calendar_id: '2', location_id: '3', duration: '30', date: '2030-01-02',
    }, expect.any(AbortSignal));
    expect(bookingFetch).toHaveBeenCalledWith('/booking/availability', {
        service_id: '1', calendar_id: '2', location_id: '3', duration: '30', date: '2030-01-03', first_available: true,
    }, expect.any(AbortSignal));
    expect(window.localStorage.getItem('wappointment-customer-timezone')).toBe('Pacific/Honolulu');

    fireEvent.click(screen.getByRole('button', { name: /10:00 PM/i }));
    fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: 'Widget Customer' } });
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'customer@example.invalid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm', exact: true }));
    await screen.findByRole('heading', { name: 'Appointment Booked' });
    expect(bookingFetch).toHaveBeenLastCalledWith('/booking', expect.objectContaining({
        timezone: 'Pacific/Honolulu',
    }));
});

test('preselected booking options are resolved against catalog relationships and sent to availability', async () => {
    render(<BookingWidget title="Reserve a meeting" configuration={{
        service_id: 1, calendar_id: 2, location_id: 3, duration: 30,
    }} />);

    fireEvent.click(screen.getByRole('button', { name: 'Reserve a meeting' }));
    await screen.findByRole('group', { name: 'Choose appointment date' });
    expect(screen.queryByLabelText('Service', { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Calendar', { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Appointment location')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Duration (minutes)')).not.toBeInTheDocument();
    await waitFor(() => expect(bookingFetch).toHaveBeenCalledWith('/booking/availability', expect.objectContaining({
        service_id: '1', calendar_id: '2', location_id: '3', duration: '30',
    }), expect.any(AbortSignal)));
});

test('month view navigates calendar dates and clears previously loaded slots', async () => {
    await chooseSlot();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('January 2030')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('February 2030')).toBeVisible();
    expect(screen.getByRole('button', { name: /February 2, 2030/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: /8:00 AM/i })).not.toBeInTheDocument();
});

test.each([
    ['month', {}, '2030-03-05', 'February 2030', 'March 2030'],
    ['week', { week: true }, '2030-01-16', 'Jan 7 – Jan 13, 2030', 'Jan 14 – Jan 20, 2030'],
])('limits %s navigation to the first and last available periods, including gaps', async (unit, configuration, last, gap, final) => {
    bookingFetch.mockImplementation((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability' && data.availability_bounds) return Promise.resolve({
            first_available_date: '2030-01-02', last_available_date: last,
        });
        if (path === '/booking/availability' && data.end_date) return Promise.resolve({ available_dates: [] });
        if (path === '/booking/availability') return Promise.resolve({ timezone: 'Europe/Paris', slots: [{ start, end: start + 1800 }] });
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });

    render(<BookingWidget configuration={{ open: true, ...configuration }} />);
    await screen.findByRole('button', { name: /8:00 AM/i });
    const forward = screen.getByRole('button', { name: `Next ${unit}` });
    const backward = screen.getByRole('button', { name: `Previous ${unit}` });
    await waitFor(() => expect(forward).toBeEnabled());
    expect(backward).toBeDisabled();
    fireEvent.click(forward);
    expect(screen.getByText(gap)).toBeVisible();
    expect(forward).toBeEnabled();
    expect(backward).toBeEnabled();
    fireEvent.click(forward);
    expect(screen.getByText(final)).toBeVisible();
    expect(forward).toBeDisabled();
    expect(backward).toBeEnabled();
    fireEvent.click(backward);
    fireEvent.click(backward);
    expect(backward).toBeDisabled();
});

test('disables both navigation arrows when no dates are available', async () => {
    bookingFetch.mockImplementation((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (data.availability_bounds) return Promise.resolve({ first_available_date: null, last_available_date: null });
        if (data.end_date) return Promise.resolve({ available_dates: [] });
        return Promise.resolve({ timezone: 'Europe/Paris', slots: [], ...(data.first_available ? { date: data.date } : {}) });
    });
    render(<BookingWidget configuration={{ open: true }} />);
    await screen.findByText('No available times were found in the booking window.');
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
});

test('keeps navigation disabled while loading bounds and allows retry after an error', async () => {
    let rejectBounds;
    bookingFetch.mockImplementation((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (data.availability_bounds) return new Promise((resolve, reject) => { rejectBounds = reject; });
        if (data.end_date) return Promise.resolve({ available_dates: [] });
        return Promise.resolve({ timezone: 'Europe/Paris', slots: [{ start, end: start + 1800 }] });
    });
    render(<BookingWidget configuration={{ open: true }} />);
    await waitFor(() => expect(rejectBounds).toBeDefined());
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    await act(async () => rejectBounds(new Error('Cannot load availability limits')));
    expect(screen.getByRole('alert')).toHaveTextContent('Cannot load availability limits');
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
    bookingFetch.mockImplementation((path, data) => data.availability_bounds
        ? Promise.resolve(mockBounds) : Promise.reject(new Error('Unexpected request')));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next month' })).toBeEnabled());
});

test('slides forward and backward between months without exposing the old calendar', async () => {
    const { container } = render(<BookingWidget configuration={{ open: true }} />);
    await screen.findByRole('button', { name: /8:00 AM/i });
    const oldGroup = screen.getByRole('group', { name: 'Choose appointment date' });
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('February 2030')).toBeVisible();
    expect(screen.getByRole('group', { name: 'Choose appointment date' })).toHaveClass('wap-legacy-calendar-in-next');
    expect(container.querySelector('.wap-legacy-calendar-out-next')).toHaveAttribute('aria-hidden', 'true');
    expect(oldGroup).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByText('January 2030')).toBeVisible();
    expect(screen.getByRole('group', { name: 'Choose appointment date' })).toHaveClass('wap-legacy-calendar-in-previous');
    expect(container.querySelector('.wap-legacy-calendar-out-previous')).toHaveAttribute('aria-hidden', 'true');
    await waitFor(() => expect(container.querySelector('.wap-legacy-calendar-out')).not.toBeInTheDocument());
});

test('week navigation uses the same directional transition', async () => {
    const { container } = render(<BookingWidget configuration={{ open: true, week: true }} />);
    await screen.findByRole('button', { name: /8:00 AM/i });
    fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByRole('group', { name: 'Choose appointment date' })).toHaveClass('wap-legacy-calendar-in-next');
    expect(container.querySelector('.wap-legacy-calendar-out-next')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous week' }));
    expect(screen.getByRole('group', { name: 'Choose appointment date' })).toHaveClass('wap-legacy-calendar-in-previous');
    expect(container.querySelector('.wap-legacy-calendar-out-previous')).toBeInTheDocument();
});

test('month navigation skips animation for reduced motion', async () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = jest.fn(() => ({ matches: true }));
    try {
        const { container } = render(<BookingWidget configuration={{ open: true }} />);
        await screen.findByRole('button', { name: /8:00 AM/i });
        fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
        expect(screen.getByText('February 2030')).toBeVisible();
        expect(container.querySelector('.wap-legacy-calendar-out')).not.toBeInTheDocument();
        expect(screen.getByRole('group', { name: 'Choose appointment date' })).not.toHaveClass('wap-legacy-calendar-in-next');
    } finally {
        window.matchMedia = originalMatchMedia;
    }
});

test('shows selected day slots directly below its week and moves them when another day is clicked', async () => {
    setBookingMock((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability') {
            const slotStart = data.date === '2030-01-10' ? start + 3600 : start;
            return Promise.resolve({ timezone: 'Europe/Paris', slots: [{ start: slotStart, end: slotStart + 1800 }] });
        }
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
    render(<BookingWidget configuration={{ open: true }} />);
    const firstSlot = await screen.findByRole('button', { name: /8:00 AM/i });
    const firstPanel = firstSlot.closest('.wap-legacy-week-slots');
    const sunday = screen.getByRole('button', { name: /Sunday, January 6, 2030/ });
    const monday = screen.getByRole('button', { name: /Monday, January 7, 2030/ });
    expect(sunday.nextElementSibling).toBe(firstPanel);
    expect(firstPanel.nextElementSibling).toBe(monday);
    const laterDay = screen.getByRole('button', { name: /Thursday, January 10, 2030/ });
    await waitFor(() => expect(laterDay).toBeEnabled());
    fireEvent.click(laterDay);
    const nextSlot = await screen.findByRole('button', { name: /9:00 AM/i });
    const nextPanel = nextSlot.closest('.wap-legacy-week-slots');
    expect(screen.getByRole('button', { name: /Sunday, January 13, 2030/ }).nextElementSibling).toBe(nextPanel);
    expect(nextPanel.nextElementSibling).toBe(screen.getByRole('button', { name: /Monday, January 14, 2030/ }));
    expect(screen.queryByRole('button', { name: /8:00 AM/i })).not.toBeInTheDocument();
    expect(laterDay).toHaveAttribute('aria-pressed', 'true');
    expect(bookingFetch).toHaveBeenCalledWith('/booking/availability', expect.objectContaining({ date: '2030-01-10' }), expect.any(AbortSignal));
});

test('closes the previous slots before opening the newly selected day', async () => {
    let finish;
    setBookingMock((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability' && data.date === '2030-01-03') {
            return new Promise((resolve) => { finish = resolve; });
        }
        if (path === '/booking/availability') return Promise.resolve({
            timezone: 'Europe/Paris', slots: [{ start, end: start + 1800 }],
        });
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
    const { container } = render(<BookingWidget configuration={{ open: true }} />);
    await screen.findByRole('button', { name: /8:00 AM/i });
    const nextDay = screen.getByRole('button', { name: /Thursday, January 3, 2030/ });
    await waitFor(() => expect(nextDay).toBeEnabled());
    fireEvent.click(nextDay);
    const outgoing = container.querySelector('.wap-legacy-week-exit');
    expect(outgoing).toHaveAttribute('aria-hidden', 'true');
    expect(outgoing.querySelector('.wap-legacy-slot-list button')).toBeDisabled();
    expect(screen.queryByRole('button', { name: /8:00 AM/i })).not.toBeInTheDocument();
    expect(container.querySelector('.wap-legacy-week-slots:not(.wap-legacy-week-slots-exit)')).not.toBeInTheDocument();
    await act(async () => finish({ timezone: 'Europe/Paris', slots: [{ start: start + 3600, end: start + 5400 }] }));
    expect(container.querySelector('.wap-legacy-week-exit')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /9:00 AM/i })).not.toBeInTheDocument();
    expect((await screen.findByRole('button', { name: /9:00 AM/i })).closest('.wap-legacy-slot-enter')).toBeInTheDocument();
    expect(container.querySelector('.wap-legacy-week-exit')).not.toBeInTheDocument();
});

test('rapid date selections keep closing the old box and open only the latest day', async () => {
    setBookingMock((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability') return Promise.resolve({
            timezone: 'Europe/Paris',
            slots: [{ start: start + (data.date === '2030-01-04' ? 7200 : data.date === '2030-01-03' ? 3600 : 0), end: start + 10800 }],
        });
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
    const { container } = render(<BookingWidget configuration={{ open: true }} />);
    await screen.findByRole('button', { name: /8:00 AM/i });
    const third = screen.getByRole('button', { name: /Thursday, January 3, 2030/ });
    const fourth = screen.getByRole('button', { name: /Friday, January 4, 2030/ });
    await waitFor(() => expect(fourth).toBeEnabled());
    fireEvent.click(third);
    fireEvent.click(fourth);
    expect(container.querySelector('.wap-legacy-week-exit')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /9:00 AM/i })).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /10:00 AM/i })).toBeVisible();
    expect(fourth).toHaveAttribute('aria-pressed', 'true');
});

test('does not retain outgoing slots when reduced motion is requested', async () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = jest.fn(() => ({ matches: true }));
    try {
        const { container } = render(<BookingWidget configuration={{ open: true }} />);
        await screen.findByRole('button', { name: /8:00 AM/i });
        const nextDay = screen.getByRole('button', { name: /Thursday, January 3, 2030/ });
        await waitFor(() => expect(nextDay).toBeEnabled());
        fireEvent.click(nextDay);
        expect(container.querySelector('.wap-legacy-week-exit')).not.toBeInTheDocument();
        await screen.findByRole('button', { name: /8:00 AM/i });
    } finally {
        window.matchMedia = originalMatchMedia;
    }
});

test('groups slots by the time of day in the visitor timezone', async () => {
    setBookingMock((path) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability') return Promise.resolve({
            timezone: 'Europe/Paris',
            slots: [0, 5, 10].map((hours) => ({ start: start + hours * 3600, end: start + hours * 3600 + 1800 })),
        });
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
    render(<BookingWidget configuration={{ open: true }} />);
    const morning = await screen.findByText('Morning');
    expect(morning.parentElement).toContainElement(screen.getByRole('button', { name: /8:00 AM/i }));
    expect(screen.getByText('Afternoon').parentElement).toContainElement(screen.getByRole('button', { name: /1:00 PM/i }));
    expect(screen.getByText('Evening').parentElement).toContainElement(screen.getByRole('button', { name: /6:00 PM/i }));
    fireEvent.click(screen.getByRole('button', { name: 'UTC' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Search timezones' }), { target: { value: 'Honolulu' } });
    fireEvent.click(screen.getByRole('option', { name: 'Pacific/Honolulu' }));
    expect(screen.getByText('Evening').parentElement).toContainElement(screen.getByRole('button', { name: /10:00 PM/i }));
    expect(screen.getByText('Morning').parentElement).toContainElement(screen.getByRole('button', { name: /3:00 AM/i }));
});

test('calendar disables unavailable days and reloads availability when changing months', async () => {
    let finishJanuary;
    bookingFetch.mockImplementation((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (data.availability_bounds) return Promise.resolve(mockBounds);
        if (path === '/booking/availability' && data.end_date) {
            if (data.date === '2029-12-31') return new Promise((resolve) => { finishJanuary = resolve; });
            return Promise.resolve({ available_dates: ['2030-02-05'] });
        }
        if (path === '/booking/availability') return Promise.resolve({ timezone: 'Europe/Paris', slots: [{ start, end: start + 1800 }] });
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
    render(<BookingWidget configuration={{ open: true }} />);
    const january2 = await screen.findByRole('button', { name: /Wednesday, January 2, 2030/ });
    await waitFor(() => expect(finishJanuary).toBeDefined());
    expect(january2).toBeDisabled();
    await act(async () => finishJanuary({ available_dates: ['2030-01-03'] }));
    expect(january2).toBeDisabled();
    const january3 = screen.getByRole('button', { name: /Thursday, January 3, 2030/ });
    expect(january3).toBeEnabled();
    fireEvent.click(january3);
    await waitFor(() => expect(january3).toHaveAttribute('aria-pressed', 'true'));
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    const february5 = screen.getByRole('button', { name: /Tuesday, February 5, 2030/ });
    await waitFor(() => expect(february5).toBeEnabled());
    expect(screen.getByRole('button', { name: /Monday, February 4, 2030/ })).toBeDisabled();
});

test('calendar ignores stale date ranges and reports range errors', async () => {
    let finishJanuary;
    bookingFetch.mockImplementation((path, data) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (data.availability_bounds) return Promise.resolve(mockBounds);
        if (path === '/booking/availability' && data.end_date) {
            if (data.date === '2029-12-31') return new Promise((resolve) => { finishJanuary = resolve; });
            return Promise.reject(new Error('Unable to load dates'));
        }
        if (path === '/booking/availability') return Promise.resolve({ timezone: 'Europe/Paris', slots: [{ start, end: start + 1800 }] });
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });
    render(<BookingWidget configuration={{ open: true }} />);
    await waitFor(() => expect(finishJanuary).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load dates');
    await act(async () => finishJanuary({ available_dates: ['2030-02-05'] }));
    expect(screen.getByRole('button', { name: /Tuesday, February 5, 2030/ })).toBeDisabled();
});

test('opens the appointment management link embedded in a confirmation email', async () => {
    window.history.replaceState({}, '', `/#wappointment=${appointment.edit_key}`);
    setBookingMock((path, data) => {
        if (path === '/booking/manage' && data.action === 'view') return Promise.resolve(appointment);
        return Promise.resolve(catalog);
    });

    render(<BookingWidget title="Reserve a meeting" />);

    expect(await screen.findByRole('heading', { name: 'Appointment Booked' })).toBeVisible();
    expect(bookingFetch).toHaveBeenCalledWith('/booking/manage', {
        action: 'view', edit_key: appointment.edit_key,
    }, expect.any(AbortSignal));
});

test('invalid appointment keys do not fall through to a fresh booking form', async () => {
    window.history.replaceState({}, '', '/?appointmentkey=invalid');
    render(<BookingWidget title="Reserve a meeting" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('This appointment link is invalid');
    expect(screen.queryByLabelText('Service', { exact: true })).not.toBeInTheDocument();
    expect(bookingFetch).not.toHaveBeenCalled();
});

test('expired appointment keys hide the booking form until the visitor chooses a new booking', async () => {
    window.history.replaceState({}, '', `/?appointmentkey=${appointment.edit_key}`);
    setBookingMock((path) => {
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        return Promise.reject(new Error('Appointment not found.'));
    });
    render(<BookingWidget title="Reserve a meeting" />);

    expect(await screen.findByText(/The link may have expired/)).toBeVisible();
    expect(screen.queryByLabelText('Service', { exact: true })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start a new booking' }));
    expect(await screen.findByRole('group', { name: 'Choose appointment date' })).toBeVisible();
});

test('legacy cancellation links ask for confirmation before changing the appointment', async () => {
    window.history.replaceState({}, '', `/?view=cancel-event&appointmentkey=${appointment.edit_key}`);
    setBookingMock((path, data) => {
        if (path === '/booking/manage' && data.action === 'view') return Promise.resolve(appointment);
        if (path === '/booking/manage' && data.action === 'cancel') return Promise.resolve({ ...appointment, status: -1 });
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });

    render(<BookingWidget title="Reserve a meeting" />);

    expect(await screen.findByRole('alertdialog')).toBeVisible();
    expect(bookingFetch).not.toHaveBeenCalledWith('/booking/manage', expect.objectContaining({ action: 'cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
    expect(await screen.findByRole('heading', { name: 'Appointment cancelled' })).toBeVisible();
    expect(bookingFetch).toHaveBeenCalledWith('/booking/manage', {
        action: 'cancel', edit_key: appointment.edit_key,
    });
});

test('popup dialog closes with Escape and returns keyboard focus to its trigger', async () => {
    render(<BookingWidget title="Reserve a meeting" configuration={{ open: true, popup: true, close_cross: true }} />);
    expect(await screen.findByRole('dialog', { name: 'Reserve a meeting' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(screen.getByRole('button', { name: 'Close', exact: true })).not.toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });

    const trigger = await screen.findByRole('button', { name: 'Reserve a meeting' });
    await waitFor(() => expect(trigger).toHaveFocus());
});

test('opens legacy appointment URLs directly in the reschedule flow', async () => {
    window.history.replaceState({}, '', `/?view=reschedule-event&appointmentkey=${appointment.edit_key}`);
    setBookingMock((path, data) => {
        if (path === '/booking/manage' && data.action === 'view') {
            return Promise.resolve({
                ...appointment, service_id: 1, calendar_id: 2, location_id: 3, duration: 30,
            });
        }
        if (path === '/booking/catalog') return Promise.resolve(catalog);
        if (path === '/booking/availability') return Promise.resolve({ timezone: 'Europe/Paris', slots: [] });
        return Promise.reject(new Error(`Unexpected booking endpoint: ${path}`));
    });

    render(<BookingWidget title="Reserve a meeting" />);

    expect(await screen.findByLabelText('Date in organizer timezone')).toHaveValue('2030-01-02');
    fireEvent.click(screen.getByRole('button', { name: 'Show available times' }));
    await waitFor(() => expect(bookingFetch).toHaveBeenCalledWith('/booking/availability', {
        date: '2030-01-02', edit_key: appointment.edit_key,
    }, expect.any(AbortSignal)));
    expect(screen.queryByLabelText('Email', { exact: true })).not.toBeInTheDocument();
});

test('legacy new-event links open booking and respect the configured first weekday', async () => {
    window.history.replaceState({}, '', '/?view=new-event');
    window.wappointmentWidget.weekStartsOn = 0;
    render(<BookingWidget title="Reserve a meeting" configuration={{ week: true }} />);

    await screen.findByRole('group', { name: 'Choose appointment date' });
    expect(screen.getByRole('button', { name: 'Sunday, December 30, 2029' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reserve a meeting' })).not.toBeInTheDocument();
});

test('renders the localized site privacy link and right-to-left direction', async () => {
    window.wappointmentWidget.locale = 'fr-FR';
    window.wappointmentWidget.rtl = true;
    window.wappointmentWidget.privacyPolicyUrl = 'https://example.invalid/privacy';
    render(<BookingWidget title="Reserve a meeting" configuration={{
        open: true, service_id: 1, calendar_id: 2, location_id: 3, duration: 30,
    }} />);
    expect(await screen.findByRole('button', { name: /mercredi 2 janvier 2030/ })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /8:00/i }));

    expect(await screen.findByRole('link', { name: 'privacy policy' })).toHaveAttribute(
        'href', 'https://example.invalid/privacy'
    );
    expect(screen.getByRole('link', { name: 'privacy policy' })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('region', { name: 'Reserve a meeting' })).toHaveAttribute('dir', 'rtl');
});

test('shows the saved legacy privacy notice instead of the default policy text', async () => {
    window.wappointmentWidget.privacyPolicyUrl = 'https://example.invalid/default-policy';
    window.wappointmentWidget.legacyPrivacyNotice = 'Please read <a href="https://example.invalid/custom-policy" target="_blank" rel="noopener noreferrer">our policy</a>.';
    await chooseSlot();

    expect(screen.getByText('our policy')).toHaveAttribute('href', 'https://example.invalid/custom-policy');
    expect(screen.queryByRole('link', { name: 'privacy policy' })).not.toBeInTheDocument();
});

test('cancellation sends only the management contract fields', async () => {
    await chooseSlot();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm', exact: true }));
    await screen.findByRole('heading', { name: 'Appointment Booked' });
    bookingFetch.mockResolvedValue({ ...appointment, status: -1 });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel appointment', exact: true }));
    await screen.findByRole('heading', { name: 'Appointment cancelled' });
    expect(screen.getByRole('heading', { name: 'Appointment cancelled' }).parentElement).not.toHaveClass('wap-confirmation-banner-booked');
    expect(bookingFetch).toHaveBeenLastCalledWith('/booking/manage', { action: 'cancel', edit_key: appointment.edit_key });
});

test('rescheduling uses only the secret key and selected new time', async () => {
    await chooseSlot();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm', exact: true }));
    await screen.findByRole('heading', { name: 'Appointment Booked' });
    fireEvent.click(screen.getByRole('button', { name: 'Reschedule appointment', exact: true }));
    bookingFetch.mockResolvedValue({ timezone: 'Europe/Paris', slots: [{ start, end: start + 1800 }] });
    fireEvent.click(screen.getByRole('button', { name: 'Show available times', exact: true }));
    await screen.findByLabelText('Available time');
    expect(bookingFetch).toHaveBeenLastCalledWith('/booking/availability', {
        edit_key: appointment.edit_key, date: '2030-01-02',
    }, expect.any(AbortSignal));
    fireEvent.change(screen.getByLabelText('Available time'), { target: { value: String(start) } });
    bookingFetch.mockResolvedValue(appointment);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm new time', exact: true }));
    await screen.findByRole('heading', { name: 'Appointment Booked' });
    expect(bookingFetch).toHaveBeenLastCalledWith('/booking/manage', {
        action: 'reschedule', edit_key: appointment.edit_key, date: '2030-01-02', start: String(start),
    });
});

test('shows a real conflict instead of a confirmation', async () => {
    await chooseSlot();
    setBookingMock((path) => path === '/booking'
        ? Promise.reject(new Error('This time is no longer available.')) : Promise.resolve(catalog));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm', exact: true }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This time is no longer available.');
    expect(screen.queryByRole('heading', { name: 'Appointment Booked' })).not.toBeInTheDocument();
});

test('manual approval is not presented as a confirmed appointment', async () => {
    await chooseSlot();
    bookingFetch.mockResolvedValue({ ...appointment, status: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm', exact: true }));
    expect(await screen.findByRole('heading', { name: 'Awaiting approval' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Awaiting approval' }).parentElement).not.toHaveClass('wap-confirmation-banner-booked');
    expect(screen.queryByRole('heading', { name: 'Appointment Booked' })).not.toBeInTheDocument();
});

test('does not send two bookings while a submission is pending', async () => {
    await chooseSlot();
    let finish;
    setBookingMock(() => new Promise((resolve) => { finish = resolve; }));
    const button = screen.getByRole('button', { name: 'Confirm', exact: true });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(bookingFetch.mock.calls.filter(([path]) => path === '/booking')).toHaveLength(1);
    await act(async () => finish(appointment));
    await screen.findByRole('heading', { name: 'Appointment Booked' });
});

test('rejects stale slot results after changing the selected date', async () => {
    await chooseSlot();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    let finish;
    setBookingMock((path, data) => data.date === '2030-01-03'
        ? new Promise((resolve) => { finish = resolve; })
        : Promise.resolve({ timezone: 'Europe/Paris', slots: [] }));
    fireEvent.click(screen.getByRole('button', { name: /Thursday, January 3, 2030/ }));
    await waitFor(() => expect(finish).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: /Friday, January 4, 2030/ }));
    await screen.findByText('No times are available. Choose another date.');
    await act(async () => finish({ timezone: 'Europe/Paris', slots: [{ start, end: start + 1800 }] }));
    await waitFor(() => expect(screen.getByRole('region')).toHaveAttribute('aria-busy', 'false'));
    expect(screen.queryByRole('button', { name: /8:00 AM/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Friday, January 4, 2030/ })).toHaveAttribute('aria-pressed', 'true');
});

test('admin setup errors retain the server explanation and response details', async () => {
    const previousFetch = global.fetch;
    window.wappointmentData = { apiUrl: '/wp-json/wappointment/v1', nonce: 'test-nonce' };
    const response = JSON.stringify({ message: 'This configuration cannot be overwritten.' });
    global.fetch = jest.fn().mockResolvedValue({
        ok: false, status: 409, statusText: 'Conflict',
        headers: { get: () => 'application/json; charset=UTF-8' },
        text: () => Promise.resolve(response),
    });
    try {
        await expect(apiFetch('/booking-settings')).rejects.toMatchObject({
            status: 409, response,
            message: 'HTTP 409: Conflict - This configuration cannot be overwritten.',
        });
    } finally {
        global.fetch = previousFetch;
        delete window.wappointmentData;
    }
});

test('settings save only changed fields rather than replaying legacy settings', async () => {
    const previousFetch = global.fetch;
    window.wappointmentData = { apiUrl: '/wp-json/wappointment/v1', nonce: 'test-nonce' };
    global.fetch = jest.fn()
        .mockResolvedValueOnce({
            ok: true,
            json: () => Promise.resolve({ success: true, data: { settings: {
                general: { approval_mode: 1 },
                notifications: {},
                advanced: { legacy_extension_setting: { preserve: true } },
            } } }),
        })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ success: true, data: { success: true, message: 'Settings saved successfully' } }) });
    try {
        render(<Settings />);
        const approval = await screen.findByLabelText('Booking Approval Mode');
        expect(screen.getByRole('button', { name: 'Save Settings' })).toBeDisabled();
        fireEvent.change(approval, { target: { value: '0' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));
        await screen.findByText('Settings saved successfully');
        expect(global.fetch).toHaveBeenLastCalledWith('/wp-json/wappointment/v1/settings', expect.objectContaining({
            method: 'POST', body: JSON.stringify({ approval_mode: 0 }),
        }));
        expect(screen.getByRole('button', { name: 'Save Settings' })).toBeDisabled();
    } finally {
        global.fetch = previousFetch;
        delete window.wappointmentData;
    }
});
