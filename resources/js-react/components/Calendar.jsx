import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import luxonPlugin from '@fullcalendar/luxon3';
import './Calendar.css';
import apiFetch from '../utils/apiFetch';
import { buildRoute } from '../config/routes';

const actions = [
    { id: 'appointment', label: 'Book appointment for client', title: 'appointment' },
    { id: 'busy', label: 'Block time', title: 'blocked time' },
    { id: 'availability', label: 'Open free slot', title: 'free slot' },
];

function dateParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(date).reduce((result, part) => ({ ...result, [part.type]: part.value }), {});
    return parts;
}

function toInputDateTime(date, timeZone) {
    const parts = dateParts(date, timeZone);
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function fetchCalendarData(range) {
    const params = new URLSearchParams(range);
    return apiFetch(`/calendar/events?${params}`);
}

function hasOverlappingEvent(events, kind, start, end) {
    return events.some(event => {
        if (event.extendedProps?.kind !== kind) return false;
        const eventStart = new Date(event.start).getTime();
        const eventEnd = new Date(event.end).getTime();
        return Number.isFinite(eventStart) && Number.isFinite(eventEnd)
            && eventStart < end && eventEnd > start;
    });
}

function Calendar() {
    const calendarContentRef = useRef(null);
    const rescheduleGhostRef = useRef(null);
    const [mode, setMode] = useState(null);
    const [configuration, setConfiguration] = useState(null);
    const [calendarEvents, setCalendarEvents] = useState([]);
    const [dateRange, setDateRange] = useState(null);
    const [selection, setSelection] = useState(null);
    const [reschedulingAppointment, setReschedulingAppointment] = useState(null);
    const [rescheduleConfirmation, setRescheduleConfirmation] = useState(null);
    const [showActionPicker, setShowActionPicker] = useState(false);
    const [repeatWeekly, setRepeatWeekly] = useState(false);
    const [repeatUntil, setRepeatUntil] = useState('');
    const [customerName, setCustomerName] = useState('');
    const [customerEmail, setCustomerEmail] = useState('');
    const [locationId, setLocationId] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        if (!dateRange) return undefined;
        let current = true;
        fetchCalendarData(dateRange).then(response => {
            if (!current) return;
            setConfiguration(response.data.configuration);
            setCalendarEvents(response.data.events);
            setLoadError('');
        }).catch(requestError => {
            if (current) setLoadError(requestError.message);
        });

        return () => { current = false; };
    }, [dateRange]);

    useLayoutEffect(() => {
        if (calendarContentRef.current) calendarContentRef.current.inert = saving;
    }, [saving]);

    useEffect(() => {
        if (!reschedulingAppointment) return undefined;
        const followPointer = event => {
            if (!rescheduleGhostRef.current) return;
            rescheduleGhostRef.current.style.transform = `translate3d(${event.clientX + 16}px, ${event.clientY + 16}px, 0)`;
        };
        window.addEventListener('pointermove', followPointer);
        return () => window.removeEventListener('pointermove', followPointer);
    }, [reschedulingAppointment]);

    const handleSelect = (info) => {
        if (reschedulingAppointment) return;
        const timeZone = configuration?.timezone || 'local';
        let start = toInputDateTime(info.start, timeZone);
        let end = toInputDateTime(info.end, timeZone);
        if (info.allDay) {
            const date = start.slice(0, 10);
            start = `${date}T09:00`;
            end = `${date}T10:00`;
        }
        setSelection({
            start,
            end,
            rangeStart: info.start.getTime(),
            rangeEnd: info.end.getTime(),
        });
        setMode(null);
        setShowActionPicker(true);
        setRepeatWeekly(false);
        setRepeatUntil('');
        setCustomerName('');
        setCustomerEmail('');
        setLocationId(String(configuration?.locations?.[0]?.id || ''));
        setError('');
    };

    const handleDateClick = (info) => {
        if (!reschedulingAppointment || info.allDay || !info.view.type.startsWith('timeGrid')) return;

        const timeZone = configuration?.timezone || 'local';
        const end = new Date(info.date.getTime() + reschedulingAppointment.duration);
        setRescheduleConfirmation({
            appointment: reschedulingAppointment,
            start: toInputDateTime(info.date, timeZone),
            end: toInputDateTime(end, timeZone),
        });
        setReschedulingAppointment(null);
        setError('');
    };

    const closeForm = () => {
        if (!saving) setSelection(null);
    };

    const refreshCurrentPeriod = async () => {
        if (!dateRange) return;
        const response = await fetchCalendarData(dateRange);
        setConfiguration(response.data.configuration);
        setCalendarEvents(response.data.events);
        setLoadError('');
    };

    const deleteEvent = async (event) => {
        const recurrent = Boolean(event.extendedProps.recurrent);
        const message = recurrent ? 'Delete this occurrence?' : 'Delete this calendar event?';
        if (!window.confirm(message)) return;

        setSaving(true);
        setLoadError('');
        try {
            const route = buildRoute('calendar.events.delete', { event_id: event.id });
            await apiFetch(route.path, { method: route.method });
            await refreshCurrentPeriod();
        } catch (requestError) {
            setLoadError(requestError.message);
        } finally {
            setSaving(false);
        }
    };

    const beginReschedule = (event) => {
        setReschedulingAppointment({
            id: event.id,
            title: event.title,
            start: event.start,
            end: event.end,
            duration: event.end.getTime() - event.start.getTime(),
        });
        setRescheduleConfirmation(null);
        setError('');
    };

    const cancelReschedule = () => {
        setReschedulingAppointment(null);
        setRescheduleConfirmation(null);
        setError('');
    };

    const confirmReschedule = async () => {
        if (!rescheduleConfirmation) return;

        setSaving(true);
        setError('');
        try {
            const route = buildRoute('calendar.appointments.reschedule', {
                event_id: rescheduleConfirmation.appointment.id,
            });
            await apiFetch(route.path, {
                method: route.method,
                body: JSON.stringify({
                    start: rescheduleConfirmation.start,
                    end: rescheduleConfirmation.end,
                }),
            });
            setRescheduleConfirmation(null);
            await refreshCurrentPeriod();
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    };

    const saveEvent = async (event) => {
        event.preventDefault();
        if (!selection) return;

        setSaving(true);
        setError('');
        const payload = {
            kind: mode,
            start: selection.start,
            end: selection.end,
            repeat_weekly: mode !== 'appointment' && repeatWeekly,
            repeat_until: repeatUntil || null,
        };
        if (mode === 'appointment') {
            payload.customer_name = customerName;
            payload.customer_email = customerEmail;
            payload.location_id = Number(locationId);
        }

        try {
            await apiFetch('/calendar/events', { method: 'POST', body: JSON.stringify(payload) });
            setSelection(null);
            await refreshCurrentPeriod();
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    };

    const title = actions.find(item => item.id === mode)?.title || 'calendar event';
    const appointmentConflict = selection
        ? hasOverlappingEvent(calendarEvents, 'appointment', selection.rangeStart, selection.rangeEnd)
        : false;

    return (
        <div className="wrap wappointment-calendar" aria-busy={saving}>
            <div ref={calendarContentRef} className="wappointment-calendar-content">
                <header className="wappointment-calendar-header">
                    <h1>Calendar</h1>
                </header>

                {loadError && <div className="notice notice-error"><p>{loadError}</p></div>}

                <FullCalendar
                    plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin, luxonPlugin]}
                    initialView="timeGridWeek"
                    headerToolbar={{
                        left: 'prev,next today',
                        center: 'title',
                        right: 'dayGridMonth,timeGridWeek,listWeek',
                    }}
                    buttonText={{ month: 'Month', week: 'Week', list: 'List' }}
                    height="auto"
                    timeZone={configuration?.timezone || 'local'}
                    selectable
                    selectMirror
                    selectMinDistance={4}
                    nowIndicator
                    events={calendarEvents}
                    datesSet={range => setDateRange({ start: range.startStr, end: range.endStr })}
                    select={handleSelect}
                    dateClick={handleDateClick}
                    eventClassNames={({ event }) => [`wappointment-event-${event.extendedProps.kind || 'busy'}`]}
                    eventContent={({ event, timeText }) => {
                        const canManage = event.extendedProps.canManage !== false;
                        const canDelete = canManage && ['availability', 'busy', 'appointment'].includes(event.extendedProps.kind);
                        const canReschedule = canManage && event.extendedProps.kind === 'appointment';
                        const recurrent = Boolean(event.extendedProps.recurrent);
                        return (
                            <div className="wappointment-event-content">
                                {(canDelete || canReschedule) && (
                                    <div className="wappointment-event-actions">
                                        {canReschedule && (
                                            <button
                                                type="button"
                                                className="wappointment-event-action"
                                                aria-label={`Reschedule ${event.title}`}
                                                title="Reschedule appointment"
                                                onMouseDown={clickEvent => clickEvent.stopPropagation()}
                                                onClick={clickEvent => {
                                                    clickEvent.preventDefault();
                                                    clickEvent.stopPropagation();
                                                    beginReschedule(event);
                                                }}
                                            >
                                                <span className="dashicons dashicons-calendar-alt" aria-hidden="true" />
                                            </button>
                                        )}
                                        {canDelete && (
                                        <button
                                            type="button"
                                            className="wappointment-event-action"
                                            aria-label={`${recurrent ? 'Delete occurrence' : 'Delete'} ${event.title}`}
                                            title={recurrent ? 'Delete this occurrence' : 'Delete event'}
                                            onMouseDown={clickEvent => clickEvent.stopPropagation()}
                                            onClick={clickEvent => {
                                                clickEvent.preventDefault();
                                                clickEvent.stopPropagation();
                                                deleteEvent(event);
                                            }}
                                        >
                                            <span className="dashicons dashicons-trash" aria-hidden="true" />
                                        </button>
                                        )}
                                    </div>
                                )}
                                <div className="wappointment-event-copy">
                                    {timeText && <span className="fc-event-time">{timeText}</span>}
                                    <span className="fc-event-title">{event.title}</span>
                                </div>
                            </div>
                        );
                    }}
                    eventClick={({ event }) => {
                        const email = event.extendedProps.email;
                        window.alert(email ? `${event.title}\n${email}` : event.title);
                    }}
                    allDaySlot={false}
                    slotDuration="00:30:00"
                    expandRows
                    dayMaxEvents
                    unselectAuto
                />

                {selection && (
                    <div className="wappointment-calendar-backdrop" onMouseDown={closeForm}>
                        <section
                            className="wappointment-calendar-dialog"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="calendar-event-title"
                            onMouseDown={event => event.stopPropagation()}
                        >
                            {showActionPicker ? (
                            <>
                                <h2 id="calendar-event-title">Choose what to add</h2>
                                <div className="wappointment-calendar-action-options">
                                    {actions.map(action => {
                                        const conflicts = appointmentConflict || (action.id !== 'appointment'
                                            && hasOverlappingEvent(calendarEvents, action.id, selection.rangeStart, selection.rangeEnd));
                                        return (
                                            <div key={action.id} className="wappointment-calendar-action-option">
                                                <button
                                                    type="button"
                                                    className="button"
                                                    disabled={conflicts}
                                                    onClick={() => {
                                                        setMode(action.id);
                                                        setShowActionPicker(false);
                                                    }}
                                                >
                                                    {action.label}
                                                </button>
                                                {appointmentConflict
                                                    ? <p>Overlaps a booked appointment.</p>
                                                    : conflicts && <p>Overlaps existing {action.id === 'availability' ? 'free time' : 'blocked time'}.</p>}
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="wappointment-calendar-dialog-actions">
                                    <button type="button" className="button" onClick={closeForm}>Cancel</button>
                                </div>
                            </>
                            ) : (
                                <form onSubmit={saveEvent}>
                                <h2 id="calendar-event-title">Add {title}</h2>
                                {error && <div className="notice notice-error"><p>{error}</p></div>}
                                <label>
                                    Starts
                                    <input type="datetime-local" required value={selection.start} onChange={event => setSelection(previous => ({ ...previous, start: event.target.value }))} />
                                </label>
                                <label>
                                    Ends
                                    <input type="datetime-local" required value={selection.end} onChange={event => setSelection(previous => ({ ...previous, end: event.target.value }))} />
                                </label>

                                {mode === 'appointment' && (
                                    <>
                                        <label>
                                            Customer name
                                            <input type="text" required maxLength="255" value={customerName} onChange={event => setCustomerName(event.target.value)} />
                                        </label>
                                        <label>
                                            Customer email
                                            <input type="email" required value={customerEmail} onChange={event => setCustomerEmail(event.target.value)} />
                                        </label>
                                        <label>
                                            Location
                                            <select required value={locationId} onChange={event => setLocationId(event.target.value)}>
                                                {(configuration?.locations || []).map(location => <option key={location.id} value={location.id}>{location.name}</option>)}
                                            </select>
                                        </label>
                                    </>
                                )}

                                {mode !== 'appointment' && (
                                    <>
                                        <label className="wappointment-calendar-checkbox">
                                            <input type="checkbox" checked={repeatWeekly} onChange={event => setRepeatWeekly(event.target.checked)} />
                                            Repeat weekly
                                        </label>
                                        {repeatWeekly && (
                                            <label>
                                                Repeat until (optional)
                                                <input type="date" value={repeatUntil} onChange={event => setRepeatUntil(event.target.value)} />
                                            </label>
                                        )}
                                    </>
                                )}

                                {mode === 'appointment' && !configuration?.service && <p className="notice notice-error">No service is configured. Complete setup before booking.</p>}
                                {mode === 'appointment' && !configuration?.locations?.length && <p className="notice notice-error">No service location is configured.</p>}

                                <div className="wappointment-calendar-dialog-actions">
                                    <button type="button" className="button" onClick={closeForm} disabled={saving}>Cancel</button>
                                    <button type="submit" className="button button-primary" disabled={saving || (mode === 'appointment' && (!configuration?.service || !configuration?.locations?.length))}>
                                        {saving ? 'Saving...' : `Save ${title}`}
                                    </button>
                                </div>
                                </form>
                            )}
                        </section>
                    </div>
                )}
            </div>
            {reschedulingAppointment && (
                <>
                    <div className="wappointment-calendar-reschedule-mode" role="status">
                        Rescheduling {reschedulingAppointment.title}. Choose a time slot, or cancel.
                        <button type="button" className="button" onClick={cancelReschedule}>Cancel</button>
                    </div>
                    <div ref={rescheduleGhostRef} className="wappointment-calendar-reschedule-ghost" aria-hidden="true">
                        <span className="dashicons dashicons-calendar-alt" />
                        <span>{reschedulingAppointment.title}</span>
                    </div>
                </>
            )}
            {rescheduleConfirmation && (
                <div className="wappointment-calendar-backdrop" onMouseDown={cancelReschedule}>
                    <section
                        className="wappointment-calendar-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="reschedule-confirm-title"
                        onMouseDown={event => event.stopPropagation()}
                    >
                        <h2 id="reschedule-confirm-title">Confirm reschedule</h2>
                        {error && <div className="notice notice-error"><p>{error}</p></div>}
                        <p>Move {rescheduleConfirmation.appointment.title} to this time?</p>
                        <p>
                            {rescheduleConfirmation.start.replace('T', ' ')} to{' '}
                            {rescheduleConfirmation.end.split('T')[1]}
                        </p>
                        <div className="wappointment-calendar-dialog-actions">
                            <button type="button" className="button" onClick={cancelReschedule} disabled={saving}>Cancel</button>
                            <button type="button" className="button button-primary" onClick={confirmReschedule} disabled={saving}>
                                {saving ? 'Rescheduling...' : 'Confirm reschedule'}
                            </button>
                        </div>
                    </section>
                </div>
            )}
            {saving && (
                <div className="wappointment-calendar-loading-overlay" role="status" aria-live="polite" aria-label="Saving calendar changes">
                    <span className="wappointment-calendar-spinner" aria-hidden="true" />
                    <span>Saving and refreshing calendar...</span>
                </div>
            )}
        </div>
    );
}

export default Calendar;