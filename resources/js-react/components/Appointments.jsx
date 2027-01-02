import React, { useEffect, useMemo, useRef, useState } from 'react';
import { __ } from '@wordpress/i18n';
import apiFetch from '../utils/apiFetch';
import WeekCalendar from './WeekCalendar';
import CalendarSelectionModal from './CalendarSelectionModal';
import CalendarEventConfirmation from './CalendarEventConfirmation';
import AppointmentDetailsModal from './AppointmentDetailsModal';
import { addDays, localDateValue, dateTimeInZone, timestampInZone } from '../utils/calendarTime';

const appointmentsPerPage = 100;

function currentWeekStart() {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    return localDateValue(date);
}

export default function Appointments() {
    const permissions = window.wappointmentData?.permissions || {};
    const [appointments, setAppointments] = useState([]);
    const [events, setEvents] = useState([]);
    const [calendars, setCalendars] = useState([]);
    const [services, setServices] = useState([]);
    const [locations, setLocations] = useState([]);
    const [weekStart, setWeekStart] = useState(currentWeekStart);
    const [slotDuration, setSlotDuration] = useState(60);
    const [displayTimezone, setDisplayTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    const [selection, setSelection] = useState(null);
    const [clickedEventId, setClickedEventId] = useState(null);
    const [viewedEventId, setViewedEventId] = useState(null);
    const [change, setChange] = useState(null);
    const [changeError, setChangeError] = useState('');
    const changing = useRef(false);
    const [calendarFilter, setCalendarFilter] = useState('');
    const [notice, setNotice] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [editDate, setEditDate] = useState('');
    const [editTime, setEditTime] = useState('');
    const [editTimezone, setEditTimezone] = useState('UTC');
    const calendarEvents = useMemo(() => events.map((event) => {
        const appointment = event.appointment || appointments.find((item) => Number(item.id) === event.appointment_id);
        if (!appointment) return event;
        return {
            ...event, appointment, clientName: appointment.client_name, serviceName: appointment.service_name,
            locationName: locations.find((location) => Number(location.id) === Number(appointment.location_id))?.name,
        };
    }), [events, appointments, locations]);
    const load = async (selectedWeek = weekStart, selectedCalendar = calendarFilter,
        timezone = displayTimezone, duration = slotDuration) => {
        const query = new URLSearchParams({
            page: '1', per_page: String(appointmentsPerPage),
            from: String(timestampInZone(selectedWeek, '00:00', timezone)),
            to: String(timestampInZone(addDays(selectedWeek, 7), '00:00', timezone)),
            calendar_duration: String(duration),
        });
        if (selectedCalendar) query.set('calendar_id', selectedCalendar);
        const result = await apiFetch(`/appointments?${query.toString()}`);
        setAppointments(result.data.appointments);
        setEvents(result.data.events || []);
        setCalendars(result.data.calendars || []);
        setServices(result.data.services || []);
        setLocations(result.data.locations || []);
        return result.data;
    };
    useEffect(() => {
        const initialLoad = async () => {
            const data = await load();
            if (data.calendars.length) {
                const first = String(data.calendars[0].id);
                const choices = data.services.flatMap((service) => (service.options?.durations || []).map((item) => Number(item.duration)));
                const initialDuration = choices.includes(60) ? 60 : choices[0] || 60;
                setCalendarFilter(first);
                setSlotDuration(initialDuration);
                await load(weekStart, first, displayTimezone, initialDuration);
            }
        };
        initialLoad().catch((failure) => setError(failure.message)).finally(() => setLoading(false));
    }, []);
    const runQuery = async (selectedWeek = weekStart, selectedCalendar = calendarFilter,
        timezone = displayTimezone, duration = slotDuration) => {
        setSaving(true); setError('');
        try {
            await load(selectedWeek, selectedCalendar, timezone, duration);
        } catch (failure) {
            setError(failure.message);
        } finally {
            setSaving(false);
        }
    };
    const changeStatus = async (id, status) => {
        setSaving(true); setError('');
        try {
            await apiFetch('/appointments', { method: 'POST', body: JSON.stringify({ id: Number(id), status }) });
            setEditingId(null);
            setClickedEventId(null);
            await load();
        } catch (failure) {
            setError(failure.message);
        } finally {
            setSaving(false);
        }
    };
    const mutateAppointment = async (id, path, body = {}) => {
        setSaving(true); setError('');
        try {
            await apiFetch(`/appointments/${Number(id)}/${path}`, {
                method: 'POST',
                body: JSON.stringify(body),
            });
            setEditingId(null);
            setClickedEventId(null);
            await load();
        } catch (failure) {
            setError(failure.message);
        } finally {
            setSaving(false);
        }
    };
    const beginEdit = (appointment) => {
        if (!appointment || !permissions.appointmentsEdit) return;
        const start = new Date(`${appointment.start_at.replace(' ', 'T')}Z`);
        const calendar = calendars.find((item) => Number(item.id) === Number(appointment.staff_id));
        const timezone = calendar?.timezone || 'UTC';
        const local = dateTimeInZone(Math.floor(start.getTime() / 1000), timezone);
        setEditingId(Number(appointment.id));
        setEditTimezone(timezone);
        setEditDate(local.date);
        setEditTime(local.time);
    };
    const saveEdit = async (event, id) => {
        event.preventDefault();
        let start;
        try {
            start = timestampInZone(editDate, editTime, editTimezone);
        } catch (failure) {
            setError(failure.message);
            return;
        }
        await mutateAppointment(id, 'reschedule', { date: editDate, start });
    };
    const hasProvider = (event) => Object.keys(event.appointment?.options?.providers || {}).length > 0;
    const canChangeStatus = (event) => Boolean(event.status_id && event.calendar_id && event.status_editable
        && (permissions.calendarStatusesAdmin || permissions.selfStatuses)
        && ['availability_busy', 'availability_free'].includes(event.type));
    const canMoveEvent = (event) => event.appointment_id
        ? Boolean(permissions.appointmentsEdit && event.appointment && Number(event.appointment.status) >= 0 && !hasProvider(event))
        : canChangeStatus(event);
    const canDeleteEvent = (event, force = false) => event.appointment_id
        ? Boolean(event.appointment && !hasProvider(event) && (force ? permissions.appointmentsForceDelete
            : permissions.appointmentsDelete && !event.appointment.options?.locked))
        : !force && canChangeStatus(event);
    const beginChange = (pending) => {
        if (pending.kind === 'move' ? !canMoveEvent(pending.event) : !canDeleteEvent(pending.event, pending.force)) {
            setError(__('You do not have permission to change this event, or it is protected.', 'wappointment'));
            return;
        }
        setError(''); setNotice(''); setChangeError(''); setChange(pending); setEditingId(null);
    };
    const confirmChange = async () => {
        if (changing.current) return;
        const event = change.event;
        changing.current = true; setSaving(true); setChangeError('');
        try {
            let path;
            let body;
            if (event.appointment_id) {
                path = `/appointments/${event.appointment_id}/${change.kind === 'move' ? 'reschedule' : change.force ? 'force-delete' : 'delete'}`;
                if (change.kind === 'move') {
                    const calendar = calendars.find((item) => Number(item.id) === Number(event.calendar_id));
                    if (!calendar) throw new Error(__('This appointment calendar could not be loaded. Reload the calendar.', 'wappointment'));
                    body = { start: change.start, date: dateTimeInZone(change.start, calendar.timezone).date };
                } else body = {};
            } else {
                const admin = Boolean(permissions.calendarStatusesAdmin);
                path = `/me/calendars/${event.calendar_id}/statuses/${event.status_id}/${change.kind === 'move' ? 'put' : 'delete'}${admin ? '?scope=admin' : ''}`;
                body = {
                    single_only: true, ...(admin ? { scope: 'admin' } : {}),
                    ...(change.kind === 'move' ? {
                        type: event.type === 'availability_free' ? 0 : 1,
                        start: change.start, end: change.end, recur: 0,
                    } : {}),
                };
            }
            await apiFetch(path, { method: 'POST', body: JSON.stringify(body) });
        } catch (failure) {
            setChangeError(failure.message);
            setSaving(false); changing.current = false;
            return;
        }
        const updateTime = (item) => ({
            ...item, start_at: new Date(change.start * 1000).toISOString().slice(0, 19).replace('T', ' '),
            end_at: new Date(change.end * 1000).toISOString().slice(0, 19).replace('T', ' '),
        });
        setEvents((current) => change.kind === 'delete' ? current.filter((item) => item.id !== event.id)
            : current.map((item) => item.id !== event.id ? item
                : { ...updateTime(item), ...(item.appointment ? { appointment: updateTime(item.appointment) } : {}) }));
        if (event.appointment_id) {
            setAppointments((current) => change.kind === 'delete'
                ? current.filter((item) => Number(item.id) !== event.appointment_id)
                : current.map((item) => Number(item.id) === event.appointment_id ? updateTime(item) : item));
        }
        setChange(null); setClickedEventId(null);
        setNotice(change.kind === 'move' ? __('Event moved.', 'wappointment') : __('Event deleted.', 'wappointment'));
        await runQuery();
        changing.current = false;
    };
    const moveWeek = (amount) => {
        const nextWeek = addDays(weekStart, amount * 7);
        setWeekStart(nextWeek);
        setClickedEventId(null);
        setEditingId(null);
        setSelection(null);
        runQuery(nextWeek);
    };
    const date = (value) => new Date(`${value.replace(' ', 'T')}Z`).toLocaleString();
    const selectedCalendar = calendars.find((calendar) => String(calendar.id) === String(selection?.calendarId));
    const calendarDurations = Array.from(new Set([slotDuration,
        ...services.flatMap((service) => (service.options?.durations || []).map((item) => Number(item.duration)))
            .filter((duration) => duration >= 5 && duration <= 1440)])).sort((left, right) => left - right);
    const clickedEvent = calendarEvents.find((event) => event.id === clickedEventId);
    const clickedAppointment = clickedEvent?.appointment;
    const viewedEvent = calendarEvents.find((event) => event.id === viewedEventId);
    const refreshSelection = (action) => {
        setSelection(null);
        setNotice(action === 'book' ? 'Appointment booked.' : action === 'open' ? 'Free time added.' : 'Time blocked.');
        runQuery();
    };
    return <div className="wrap">
        <h1>Appointments</h1>
        {error && <div className="notice notice-error"><p role="alert">{error}</p></div>}
        {notice && <div className="notice notice-success"><p role="status">{notice}</p></div>}
        {loading ? <p role="status">Loading appointments...</p> : <WeekCalendar key={`${weekStart}:${displayTimezone}:${slotDuration}:${calendarFilter}`}
            weekStart={weekStart} calendars={calendars} calendarId={calendarFilter} activeSelection={selection}
            events={calendarEvents} duration={slotDuration} durations={calendarDurations} timezone={displayTimezone} saving={saving || Boolean(change)}
            eventPreview={change?.kind === 'move' ? change : null} canMoveEvent={canMoveEvent}
            canDeleteEvent={canDeleteEvent} canForceDeleteEvent={(event) => canDeleteEvent(event, true)}
            onEventDelete={(event) => beginChange({ event, kind: 'delete',
                force: Boolean(event.appointment?.options?.locked && canDeleteEvent(event, true)) })}
            onEventView={(event) => { setClickedEventId(null); setEditingId(null); setViewedEventId(event.id); }}
            onEventMove={(destination) => { setClickedEventId(null); beginChange({ ...destination, kind: 'move' }); }}
            onMoveWeek={moveWeek} onSelect={(selected) => { setClickedEventId(null); setSelection(selected); }}
            onEventClick={(event) => {
                if (event.appointment_id && !event.appointment) setError('This appointment could not be loaded. Reload the calendar.');
                else { setClickedEventId(event.id); setEditingId(null); }
            }}
            onCalendarChange={(id) => { setCalendarFilter(id); setClickedEventId(null); runQuery(weekStart, id); }}
            onDurationChange={(duration) => {
                setSlotDuration(duration); runQuery(weekStart, calendarFilter, displayTimezone, duration);
            }}
            onTimezoneChange={(timezone) => {
                setDisplayTimezone(timezone); runQuery(weekStart, calendarFilter, timezone);
            }} />}
        {clickedAppointment && <section className="wap-appointment-popover" aria-label="Appointment actions">
            <h3>{clickedAppointment.client_name} - {clickedAppointment.service_name}</h3>
            <p>{date(clickedAppointment.start_at)}</p>
            {permissions.appointmentsConfirm && Number(clickedAppointment.status) === 0 && <button className="button"
                disabled={saving} onClick={() => changeStatus(clickedAppointment.id, 1)}>Confirm appointment</button>}
            {permissions.appointmentsEdit && Number(clickedAppointment.status) >= 0 && <button className="button"
                disabled={saving} onClick={() => beginEdit(clickedAppointment)}>Reschedule</button>}
            {permissions.appointmentsCancel && Number(clickedAppointment.status) >= 0 && <button className="button"
                disabled={saving} onClick={() => changeStatus(clickedAppointment.id, -1)}>Cancel appointment</button>}
            {permissions.appointmentsLock && <button className="button" disabled={saving}
                onClick={() => { setClickedEventId(null); mutateAppointment(clickedAppointment.id, 'lock', { locked: !clickedAppointment.options?.locked }); }}>
                {clickedAppointment.options?.locked ? 'Unlock' : 'Lock'}
            </button>}
            {permissions.appointmentsDelete && <button className="button" disabled={saving || !canDeleteEvent(clickedEvent)}
                title={clickedAppointment.options?.locked ? __('Unlock this appointment before deleting it.', 'wappointment') : ''}
                onClick={() => beginChange({ event: clickedEvent, kind: 'delete' })}>{__('Delete appointment', 'wappointment')}</button>}
            {permissions.appointmentsForceDelete && clickedAppointment.options?.locked && <button className="button"
                disabled={saving || !canDeleteEvent(clickedEvent, true)}
                onClick={() => beginChange({ event: clickedEvent, kind: 'delete', force: true })}>{__('Force delete appointment', 'wappointment')}</button>}
            <button className="button" disabled={saving} onClick={() => { setClickedEventId(null); setEditingId(null); }}>Close</button>
            {editingId === Number(clickedAppointment.id) && <form onSubmit={(event) => saveEdit(event, clickedAppointment.id)}>
                <p>Times are entered in {editTimezone}.</p>
                <label>Date <input type="date" value={editDate} onChange={(event) => setEditDate(event.target.value)} required /></label>
                <label>Time <input type="time" value={editTime} onChange={(event) => setEditTime(event.target.value)} required /></label>
                <button className="button button-primary" disabled={saving}>Save time</button>
                <button className="button" type="button" disabled={saving} onClick={() => setEditingId(null)}>Close</button>
            </form>}
        </section>}
        {clickedEvent && !clickedEvent.appointment_id && <section className="wap-appointment-popover" aria-label={__('Availability actions', 'wappointment')}>
            <h3>{clickedEvent.title}</h3>
            <p>{date(clickedEvent.start_at)} - {date(clickedEvent.end_at)}</p>
            {canChangeStatus(clickedEvent) ? <>
                <p>{__('Drag this interval on the calendar to move it after confirmation.', 'wappointment')}</p>
                <button className="button" disabled={saving} onClick={() => beginChange({ event: clickedEvent, kind: 'delete' })}>
                    {__('Delete interval', 'wappointment')}
                </button>
            </> : <p>{clickedEvent.recurring ? __('Recurring availability is read-only here to protect its entire series.', 'wappointment')
                : !clickedEvent.status_editable ? __('External or conditional availability is read-only here.', 'wappointment')
                    : __('You do not have permission to change this interval.', 'wappointment')}</p>}
            <button className="button" disabled={saving} onClick={() => setClickedEventId(null)}>{__('Close', 'wappointment')}</button>
        </section>}
        {change && <CalendarEventConfirmation change={change} timezone={displayTimezone} saving={saving} error={changeError}
            onClose={() => { if (!changing.current) setChange(null); }} onConfirm={confirmChange} />}
        {viewedEvent?.appointment && <AppointmentDetailsModal event={viewedEvent}
            calendar={calendars.find((calendar) => Number(calendar.id) === Number(viewedEvent.calendar_id))}
            timezone={displayTimezone} onClose={() => setViewedEventId(null)} />}
        {selection && selectedCalendar && <CalendarSelectionModal selection={selection} calendar={selectedCalendar}
            services={services} locations={locations} timezone={displayTimezone} permissions={permissions}
            onClose={() => setSelection(null)} onSaved={refreshSelection} />}
    </div>;
}
