import React, { useEffect, useRef, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import luxonPlugin from '@fullcalendar/luxon3';
import './Calendar.css';
import apiFetch from '../utils/apiFetch';

const modes = [
    { id: 'appointment', label: 'Appointment' },
    { id: 'availability', label: 'Availability' },
    { id: 'busy', label: 'Busy time' },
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

function Calendar() {
    const calendarRef = useRef(null);
    const [mode, setMode] = useState('appointment');
    const [configuration, setConfiguration] = useState(null);
    const [calendarEvents, setCalendarEvents] = useState([]);
    const [dateRange, setDateRange] = useState(null);
    const [selection, setSelection] = useState(null);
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
        const params = new URLSearchParams(dateRange);

        apiFetch(`/calendar/events?${params}`).then(response => {
            if (!current) return;
            setConfiguration(response.data.configuration);
            setCalendarEvents(response.data.events);
            setLoadError('');
        }).catch(requestError => {
            if (current) setLoadError(requestError.message);
        });

        return () => { current = false; };
    }, [dateRange]);

    const handleSelect = (info) => {
        const timeZone = configuration?.timezone || 'local';
        let start = toInputDateTime(info.start, timeZone);
        let end = toInputDateTime(info.end, timeZone);
        if (info.allDay) {
            const date = start.slice(0, 10);
            start = `${date}T09:00`;
            end = `${date}T10:00`;
        }
        setSelection({ start, end });
        setRepeatWeekly(false);
        setRepeatUntil('');
        setCustomerName('');
        setCustomerEmail('');
        setLocationId(String(configuration?.locations?.[0]?.id || ''));
        setError('');
    };

    const closeForm = () => {
        if (!saving) setSelection(null);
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
            await apiFetch('/calendar/events', {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            setSelection(null);
            calendarRef.current?.getApi().refetchEvents();
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    };

    const title = modes.find(item => item.id === mode)?.label || 'Calendar event';

    return (
        <div className="wrap wappointment-calendar">
            <header className="wappointment-calendar-header">
                <h1>Calendar</h1>
                <div className="wappointment-calendar-modes" role="group" aria-label="Calendar action">
                    {modes.map(item => (
                        <button
                            key={item.id}
                            type="button"
                            className={`button ${mode === item.id ? 'button-primary' : ''}`}
                            aria-pressed={mode === item.id}
                            onClick={() => setMode(item.id)}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
            </header>

            {loadError && <div className="notice notice-error"><p>{loadError}</p></div>}

            <FullCalendar
                ref={calendarRef}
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
                eventClassNames={({ event }) => [`wappointment-event-${event.extendedProps.kind || 'busy'}`]}
                eventDidMount={({ event, el }) => {
                    if (event.extendedProps.kind === 'availability') {
                        const harness = el.closest('.fc-timegrid-event-harness, .fc-daygrid-event-harness');
                        if (harness) harness.style.pointerEvents = 'none';
                    }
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
                        <form onSubmit={saveEvent}>
                            <h2 id="calendar-event-title">Add {title.toLowerCase()}</h2>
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
                                    {saving ? 'Saving...' : `Save ${title.toLowerCase()}`}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </div>
    );
}

export default Calendar;