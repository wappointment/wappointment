import React, { useEffect, useMemo, useRef, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';
import {
    addDays, dateTimeInZone, daySegments, layoutEvents, mergeIntervals,
    eventTimestamp, minuteTime, minuteTimestamp, shiftEvent,
} from '../utils/calendarTime';

export default function WeekCalendar({
    weekStart, calendars, calendarId, events, duration, durations = [duration], timezone, saving, activeSelection,
    onCalendarChange, onDurationChange, onTimezoneChange, onMoveWeek, onSelect, onEventClick, onEventMove,
    canMoveEvent = () => false, canDeleteEvent = () => false, canForceDeleteEvent = () => false,
    onEventDelete, onEventView, eventPreview,
}) {
    const [selection, setSelection] = useState(null);
    const [selectionError, setSelectionError] = useState('');
    const [movingEvent, setMovingEvent] = useState(null);
    const drag = useRef(null);
    const suppressClick = useRef(false);
    const body = useRef(null);
    useEffect(() => {
        if (!activeSelection) setSelection(null);
    }, [activeSelection]);
    useEffect(() => {
        const cancel = (event) => {
            if (event.key === 'Escape') {
                drag.current = null;
                setSelection(null);
                setMovingEvent(null);
            }
        };
        document.addEventListener('keydown', cancel);
        return () => document.removeEventListener('keydown', cancel);
    }, []);
    const calendar = calendars.find((item) => String(item.id) === String(calendarId)) || calendars[0];
    const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)), [weekStart]);
    const slots = calendar?.available_slots || [];
    const intervals = useMemo(() => mergeIntervals(calendar?.available_intervals || []), [calendar]);
    const calendarEvents = useMemo(() => events.filter((event) => event.calendar_id == null
        || Number(event.calendar_id) === Number(calendar?.id)), [events, calendar?.id]);
    const dayContents = useMemo(() => {
        const freeEvents = intervals.map((interval) => ({
            start_at: new Date(interval.start * 1000).toISOString().slice(0, 19),
            end_at: new Date(interval.end * 1000).toISOString().slice(0, 19),
        }));
        return days.map((day) => ({
            day,
            events: layoutEvents(daySegments(calendarEvents, day, timezone)),
            free: daySegments(freeEvents, day, timezone),
        }));
    }, [days, calendarEvents, intervals, timezone]);
    const startHour = 0;
    const endHour = Math.max(21, ...dayContents.flatMap((item) => [...item.events, ...item.free])
        .map((segment) => Math.ceil(segment.endMinute / 60)));
    const height = (endHour - startHour) * 45;
    const step = duration;
    const preview = movingEvent || eventPreview;
    const formatTime = (timestamp) => new Date(timestamp * 1000).toLocaleTimeString(undefined, {
        timeZone: timezone, hour: 'numeric', minute: '2-digit',
    });
    const point = (event) => {
        const rect = body.current.getBoundingClientRect();
        const columns = Array.from(body.current.querySelectorAll('.wap-week-column'));
        const index = columns.findIndex((column) => {
            const bounds = column.getBoundingClientRect();
            return event.clientX >= bounds.left && event.clientX <= bounds.right;
        });
        if (index === -1) return null;
        const minutes = startHour * 60 + Math.max(0, Math.min(rect.height - 0.01, event.clientY - rect.top))
            * (endHour - startHour) * 60 / rect.height;
        return { index, minute: Math.max(startHour * 60, Math.floor(minutes / step) * step) };
    };
    const range = (anchor, focus) => {
        const left = anchor.index * 1440 + anchor.minute;
        const right = focus.index * 1440 + focus.minute;
        const first = left <= right ? anchor : focus;
        const last = left <= right ? focus : anchor;
        return {
            start: minuteTimestamp(days[first.index], first.minute, timezone),
            end: minuteTimestamp(days[last.index], Math.min(endHour * 60, last.minute + step), timezone),
            calendarId: String(calendar?.id || ''),
        };
    };
    const select = (selected) => {
        if (selected.start < Date.now() / 1000) {
            setSelectionError(__('You cannot select a time in the past.', 'wappointment'));
            setSelection(null);
            return;
        }
        setSelectionError('');
        onSelect(selected);
    };
    const pointerDown = (event) => {
        suppressClick.current = false;
        if (event.button !== 0 || saving || !calendar || event.target.closest('.wap-calendar-event')) return;
        const anchor = point(event);
        if (!anchor) return;
        event.preventDefault();
        body.current.setPointerCapture?.(event.pointerId);
        drag.current = { anchor, x: event.clientX, y: event.clientY };
        setSelectionError('');
        try {
            const selected = range(anchor, anchor);
            if (selected.start < Date.now() / 1000) {
                drag.current = null;
                setSelectionError(__('You cannot select a time in the past.', 'wappointment'));
                return;
            }
            setSelection(selected);
        } catch (failure) {
            drag.current = null;
            setSelectionError(failure.message);
        }
    };
    const eventPointerDown = (pointer, event) => {
        suppressClick.current = false;
        if (pointer.button !== 0 || saving || !canMoveEvent(event)) return;
        const anchor = point(pointer);
        if (!anchor) return;
        pointer.stopPropagation();
        pointer.preventDefault();
        pointer.currentTarget.querySelector('.wap-event-main').focus({ preventScroll: true });
        body.current.setPointerCapture?.(pointer.pointerId);
        drag.current = { event, anchor, x: pointer.clientX, y: pointer.clientY };
        setSelection(null);
        setSelectionError('');
    };
    const eventDestination = (active, focus) => ({
        event: active.event,
        ...shiftEvent(active.event, (focus.index - active.anchor.index) * 1440
            + focus.minute - active.anchor.minute, timezone),
    });
    const pointerMove = (event) => {
        if (!drag.current) return;
        const focus = point(event);
        if (drag.current.event && !focus) setMovingEvent(null);
        if (focus) {
            try {
                if (drag.current.event) {
                    if (Math.hypot(event.clientX - drag.current.x, event.clientY - drag.current.y) >= 10) {
                        setMovingEvent(eventDestination(drag.current, focus));
                    }
                } else setSelection(range(drag.current.anchor, focus));
            } catch (failure) {
                setMovingEvent(null); setSelection(null); setSelectionError(failure.message);
            }
        }
    };
    const pointerUp = (event) => {
        const active = drag.current;
        drag.current = null;
        setMovingEvent(null);
        if (!active) return;
        const focus = point(event);
        const moved = Math.hypot(event.clientX - active.x, event.clientY - active.y) >= 10;
        if (active.event && !moved) {
            suppressClick.current = true;
            if (focus) onEventClick(active.event);
            return;
        }
        if (active.event && moved) {
            suppressClick.current = true;
            const rect = body.current.getBoundingClientRect();
            if (!focus || event.clientY < rect.top || event.clientY > rect.bottom) return;
            try {
                const destination = eventDestination(active, focus);
                if (destination.start === eventTimestamp(active.event.start_at)) return;
                if (destination.start < Date.now() / 1000) {
                    setSelectionError(__('You cannot move an event into the past.', 'wappointment'));
                    return;
                }
                onEventMove(destination);
            } catch (failure) {
                setSelectionError(failure.message);
            }
            return;
        }
        if (active.event || !focus || !moved) {
            setSelection(null);
            return;
        }
        try {
            const selected = range(active.anchor, focus);
            setSelection(selected);
            select(selected);
        } catch (failure) {
            setSelection(null); setSelectionError(failure.message);
        }
    };
    return <section className="wap-week-calendar" aria-label={__('Calendar events', 'wappointment')}>
        <h2 className="wap-visually-hidden">{__('Week calendar', 'wappointment')}</h2>
        <div className="wap-week-toolbar">
            <div className="wap-week-navigation">
                <button type="button" className="wap-icon-button" aria-label={__('Previous week', 'wappointment')}
                    disabled={saving} onClick={() => onMoveWeek(-1)}>&lt;</button>
                <strong>{new Date(`${days[0]}T12:00:00`).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}
                    {' - '}{new Date(`${days[6]}T12:00:00`).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
                <button type="button" className="wap-icon-button" aria-label={__('Next week', 'wappointment')}
                    disabled={saving} onClick={() => onMoveWeek(1)}>&gt;</button>
            </div>
            <div className="wap-calendar-profile">
                <span className="wap-calendar-avatar" aria-hidden="true">{calendar?.name.slice(0, 1).toUpperCase()}</span>
                <select aria-label={__('Calendar', 'wappointment')} value={calendar?.id || ''} disabled={saving}
                    onChange={(event) => onCalendarChange(event.target.value)}>
                    {calendars.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
            </div>
            <span className="wap-free-slots" title={__('Calendar slots use the selected interval and default buffer. Service-specific availability is checked when booking.', 'wappointment')}>
                {calendar?.availability_error ? __('Availability unavailable', 'wappointment')
                : sprintf(__('%s free slots', 'wappointment'), slots.length)}</span>
            <select aria-label={__('Calendar interval', 'wappointment')} value={duration} disabled={saving}
                onChange={(event) => onDurationChange(Number(event.target.value))}>
                {durations.map((minutes) => <option key={minutes} value={minutes}>{minutes} {__('min', 'wappointment')}</option>)}
            </select>
            <label className="wap-timezone-control">
                <span className="dashicons dashicons-admin-site-alt3" aria-hidden="true" />
                <select aria-label={__('Timezone', 'wappointment')} value={timezone} disabled={saving}
                    onChange={(event) => onTimezoneChange(event.target.value)}>
                    {Array.from(new Set([timezone, 'UTC', ...calendars.map((item) => item.timezone)]))
                        .filter(Boolean).map((zone) => <option key={zone} value={zone}>{zone}</option>)}
                </select>
            </label>
        </div>
        <div className="wap-calendar-help">
            <span>{__('Drag on the calendar to select a start and end time.', 'wappointment')}</span>
            <span>{__('Click an event for actions, or drag it to move it after confirmation.', 'wappointment')}</span>
        </div>
        {calendar?.availability_error && <p role="alert">{calendar.availability_error}</p>}
        {selectionError && <p role="alert">{selectionError}</p>}
        <div className="wap-week-scroll">
            <div className="wap-week-grid">
                <div className="wap-week-head">
                    <div />
                    {days.map((day) => <h3 key={day} className={day < dateTimeInZone(Date.now() / 1000, timezone).date ? 'is-past' : ''}>
                        {new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'numeric', day: 'numeric' })}
                    </h3>)}
                </div>
                <div className="wap-week-body" ref={body} style={{ height }} onPointerDown={pointerDown}
                    onPointerMove={pointerMove} onPointerUp={pointerUp}
                    onClickCapture={(event) => {
                        if (suppressClick.current) {
                            suppressClick.current = false;
                            event.stopPropagation();
                        }
                    }}
                    onKeyDown={() => { suppressClick.current = false; }}
                    onPointerCancel={() => { drag.current = null; setSelection(null); setMovingEvent(null); }}>
                    <div className="wap-hour-labels" aria-hidden="true">
                        {Array.from({ length: endHour - startHour }, (_, index) => <span key={index} style={{ top: index * 45 }}>
                            {minuteTime((index + startHour) * 60)}
                        </span>)}
                    </div>
                    {dayContents.map(({ day, events: displayedEvents, free }) => {
                        const dayStart = minuteTimestamp(day, startHour * 60, timezone);
                        const dayEnd = minuteTimestamp(day, endHour * 60, timezone);
                        const now = Date.now() / 1000;
                        const localNow = dateTimeInZone(now, timezone);
                        const past = day < localNow.date;
                        const [nowHour, nowMinute] = localNow.time.split(':').map(Number);
                        const geometry = (segment) => ({
                            top: (segment.startMinute - startHour * 60) * 0.75,
                            height: (segment.endMinute - segment.startMinute) * 0.75,
                        });
                        const selected = selection && selection.start < dayEnd && selection.end > dayStart
                            ? daySegments([{
                                start_at: new Date(selection.start * 1000).toISOString().slice(0, 19),
                                end_at: new Date(selection.end * 1000).toISOString().slice(0, 19),
                            }], day, timezone)[0] : null;
                        const moved = preview && daySegments([{
                            start_at: new Date(preview.start * 1000).toISOString().slice(0, 19),
                            end_at: new Date(preview.end * 1000).toISOString().slice(0, 19),
                        }], day, timezone)[0];
                        return <div className={`wap-week-column${past ? ' is-past' : ''}`} key={day} data-date={day} aria-label={day}>
                            {free.map((interval) => <div key={interval.start} className="wap-open-time" style={geometry(interval)} />)}
                            {day === localNow.date && <div className="wap-past-time" style={{
                                height: Math.min(endHour * 60, nowHour * 60 + nowMinute) * 0.75,
                            }} />}
                            {displayedEvents.map((event) => {
                                const eventStyle = geometry(event);
                                const isAppointment = Boolean(event.appointment_id);
                                const force = Boolean(isAppointment && event.appointment?.options?.locked && canForceDeleteEvent(event));
                                const deletable = canDeleteEvent(event) || force;
                                const deleteLabel = force ? __('Force delete appointment', 'wappointment')
                                    : isAppointment ? __('Delete appointment', 'wappointment') : __('Delete interval', 'wappointment');
                                return <div key={event.id} data-event-type={event.type} role="group" aria-label={event.title}
                                    data-event-id={event.id} data-draggable={canMoveEvent(event)}
                                    className={`wap-calendar-event wap-event-${event.type}${eventStyle.height < 45 ? ' is-compact' : ''}${event.end <= now ? ' is-past-event' : ''}${preview?.event.id === event.id ? ' is-dragging' : ''}`}
                                    title={[event.title, `${formatTime(event.start)} - ${formatTime(event.end)}`, event.locationName].filter(Boolean).join('\n')}
                                    style={{ ...eventStyle, left: `calc(${event.lane / event.lanes * 100}% + 3px)`,
                                        width: `calc(${100 / event.lanes}% - 6px)` }}
                                    onPointerDown={(pointer) => eventPointerDown(pointer, event)}>
                                    <button type="button" className="wap-event-main" disabled={saving} onClick={() => onEventClick(event)}>
                                        {isAppointment && <span className="wap-event-avatar dashicons dashicons-admin-users" aria-hidden="true" />}
                                        <span className="wap-event-description">
                                            <strong>{event.clientName || event.title}</strong>
                                            {event.serviceName && <span className="wap-event-service">{event.serviceName}</span>}
                                            <span>{formatTime(event.start)} - {formatTime(event.end)}</span>
                                            {event.locationName && <span className="wap-event-location">{event.locationName}</span>}
                                        </span>
                                    </button>
                                    <div className="wap-event-controls" onPointerDown={(pointer) => {
                                        pointer.stopPropagation(); suppressClick.current = false;
                                    }} onClick={(click) => click.stopPropagation()}>
                                        <button type="button" className="wap-event-control"
                                            aria-label={__('Delete event', 'wappointment')}
                                            title={deletable ? deleteLabel : isAppointment && event.appointment?.options?.locked
                                                ? __('Unlock this appointment before deleting it.', 'wappointment')
                                                : __('You do not have permission to delete this event, or it is protected.', 'wappointment')}
                                            disabled={saving || !deletable} onClick={() => onEventDelete(event)}>
                                            <span className="dashicons dashicons-trash" aria-hidden="true" />
                                        </button>
                                        {isAppointment && <button type="button" className="wap-event-control"
                                            aria-label={__('View appointment', 'wappointment')}
                                            title={__('View appointment', 'wappointment')}
                                            disabled={saving || !event.appointment} onClick={() => onEventView(event)}>
                                            <span className="dashicons dashicons-visibility" aria-hidden="true" />
                                        </button>}
                                    </div>
                                </div>;
                            })}
                            {selected && <div className="wap-range-highlight" style={geometry(selected)} role="status">
                                {formatTime(Math.max(dayStart, selection.start))} - {formatTime(Math.min(dayEnd, selection.end))}
                            </div>}
                            {moved && <div className="wap-range-highlight wap-event-preview" style={geometry(moved)} role="status">
                                {preview.event.title}<br />{formatTime(moved.start)} - {formatTime(moved.end)}
                            </div>}
                        </div>;
                    })}
                </div>
            </div>
        </div>
        <ul className="wap-event-legend">
            {[
                ['appointment_confirmed', __('Confirmed appointment', 'wappointment')],
                ['appointment_pending', __('Pending appointment', 'wappointment')],
                ['availability_busy', __('Busy time', 'wappointment')],
                ['availability_free', __('Available time', 'wappointment')],
            ].map(([type, label]) => <li key={type}><span className={`wap-legend-dot wap-event-${type}`} />{label}</li>)}
        </ul>
    </section>;
}
