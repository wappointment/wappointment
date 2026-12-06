import React, { useRef, useState } from 'react';
import './WeeklyScheduleEditor.css';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const DAY_START = 6 * 60;
const DAY_END = 24 * 60;
const SNAP_MINUTES = 15;
const PIXELS_PER_MINUTE = 1;

function parseTime(value) {
    const [hours, minutes] = value.split(':').map(Number);
    return (hours * 60) + minutes;
}

function formatTime(minutes) {
    if (minutes >= DAY_END) return '24:00';
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

function displayTime(minutes) {
    if (minutes >= DAY_END) return '24h';
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder ? `${hours}h${String(remainder).padStart(2, '0')}` : `${hours}h`;
}

function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
}

function snap(value) {
    return Math.round(value / SNAP_MINUTES) * SNAP_MINUTES;
}

function WeeklyScheduleEditor({ schedule, onChange, disabled = false }) {
    const gridRef = useRef(null);
    const dragRef = useRef(null);
    const [preview, setPreview] = useState(null);
    const [error, setError] = useState('');

    const getPoint = (clientX, clientY) => {
        const grid = gridRef.current;
        if (!grid) return null;
        const bounds = grid.getBoundingClientRect();
        const dayWidth = bounds.width / DAYS.length;
        const dayIndex = clamp(Math.floor((clientX - bounds.left) / dayWidth), 0, DAYS.length - 1);
        const rawMinute = DAY_START + ((clientY - bounds.top) / PIXELS_PER_MINUTE);
        return { dayIndex, minute: clamp(snap(rawMinute), DAY_START, DAY_END) };
    };

    const beginDrag = (event, drag) => {
        if (disabled || (event.button !== undefined && event.button !== 0)) return;
        event.preventDefault();
        if (event.currentTarget.setPointerCapture && event.pointerId !== undefined) {
            event.currentTarget.setPointerCapture(event.pointerId);
        }
        dragRef.current = { ...drag, pointerId: event.pointerId };
        setError('');
        setPreview(drag.preview);
    };

    const beginCreate = (event) => {
        if (event.target.closest('.weekly-schedule-block')) return;
        const point = getPoint(event.clientX, event.clientY);
        if (!point) return;
        beginDrag(event, {
            type: 'create',
            dayIndex: point.dayIndex,
            anchor: point.minute,
            preview: { dayIndex: point.dayIndex, start: point.minute, end: point.minute, draft: true },
        });
    };

    const beginBlockDrag = (event, type, dayIndex, rangeIndex, range) => {
        event.stopPropagation();
        const point = getPoint(event.clientX, event.clientY);
        if (!point) return;
        const start = parseTime(range.start);
        const end = parseTime(range.end);
        beginDrag(event, {
            type,
            dayIndex,
            rangeIndex,
            originalStart: start,
            originalEnd: end,
            pointerOffset: point.minute - start,
            preview: { dayIndex, sourceDayIndex: dayIndex, start, end, rangeIndex, draft: true },
        });
    };

    const handlePointerMove = (event) => {
        const drag = dragRef.current;
        if (!drag) return;
        const point = getPoint(event.clientX, event.clientY);
        if (!point) return;

        let next;
        if (drag.type === 'create') {
            next = {
                dayIndex: drag.dayIndex,
                start: Math.min(drag.anchor, point.minute),
                end: Math.max(drag.anchor, point.minute),
                draft: true,
            };
        } else if (drag.type === 'move') {
            const duration = drag.originalEnd - drag.originalStart;
            const start = clamp(snap(point.minute - drag.pointerOffset), DAY_START, DAY_END - duration);
            next = { dayIndex: point.dayIndex, sourceDayIndex: drag.dayIndex, start, end: start + duration, rangeIndex: drag.rangeIndex, draft: true };
        } else if (drag.type === 'resize-start') {
            next = {
                dayIndex: drag.dayIndex,
                start: clamp(point.minute, DAY_START, drag.originalEnd - SNAP_MINUTES),
                end: drag.originalEnd,
                rangeIndex: drag.rangeIndex,
                sourceDayIndex: drag.dayIndex,
                draft: true,
            };
        } else {
            next = {
                dayIndex: drag.dayIndex,
                start: drag.originalStart,
                end: clamp(point.minute, drag.originalStart + SNAP_MINUTES, DAY_END),
                rangeIndex: drag.rangeIndex,
                sourceDayIndex: drag.dayIndex,
                draft: true,
            };
        }
        dragRef.current.preview = next;
        setPreview(next);
    };

    const finishDrag = () => {
        const drag = dragRef.current;
        dragRef.current = null;
        setPreview(null);
        if (!drag?.preview) return;

        let { start, end } = drag.preview;
        if (drag.type === 'create' && start === end) {
            end = Math.min(start + 60, DAY_END);
        }
        if (end - start < SNAP_MINUTES) return;

        const day = DAYS[drag.preview.dayIndex];
        const ranges = (schedule[day] || []).filter((_, index) => !(day === DAYS[drag.dayIndex] && index === drag.rangeIndex));
        const overlaps = ranges.some(range => start < parseTime(range.end) && end > parseTime(range.start));
        if (overlaps) {
            setError(`That time overlaps existing availability on ${day}.`);
            return;
        }

        const updated = Object.fromEntries(DAYS.map(name => [name, [...(schedule[name] || [])]]));
        if (drag.type !== 'create') {
            updated[DAYS[drag.dayIndex]] = (updated[DAYS[drag.dayIndex]] || []).filter((_, index) => index !== drag.rangeIndex);
        }
        updated[day] = [...(updated[day] || []), { start: formatTime(start), end: formatTime(end) }]
            .sort((left, right) => left.start.localeCompare(right.start));
        onChange(updated);
    };

    const cancelDrag = () => {
        dragRef.current = null;
        setPreview(null);
    };

    const removeRange = (dayIndex, rangeIndex) => {
        const day = DAYS[dayIndex];
        const updated = Object.fromEntries(DAYS.map(name => [name, [...(schedule[name] || [])]]));
        updated[day] = updated[day].filter((_, index) => index !== rangeIndex);
        onChange(updated);
    };

    const dayHeight = (DAY_END - DAY_START) * PIXELS_PER_MINUTE;

    return (
        <div className="weekly-schedule-module">
            <div className="weekly-schedule-instructions">Drag across a day to add availability. Drag a block to move it; use its edges to resize.</div>
            {error && <p className="weekly-schedule-error" role="alert">{error}</p>}
            <div className="weekly-schedule-scroll" aria-label="Weekly availability editor">
                <div className="weekly-schedule-sheet">
                    <div className="weekly-schedule-corner">Hours</div>
                    {DAYS.map(day => (
                        <div className="weekly-schedule-day-heading" key={day}>
                            <span>{day[0].toUpperCase() + day.slice(1)}</span>
                            <span className="weekly-schedule-day-count">{(schedule[day] || []).length || ''}</span>
                        </div>
                    ))}
                    <div className="weekly-schedule-time-rail" style={{ height: dayHeight }}>
                        {Array.from({ length: 19 }, (_, index) => DAY_START + (index * 60)).map(minute => (
                            <span key={minute} style={{ top: (minute - DAY_START) * PIXELS_PER_MINUTE }}>{displayTime(minute)}</span>
                        ))}
                    </div>
                    <div
                        className="weekly-schedule-grid"
                        ref={gridRef}
                        style={{ height: dayHeight }}
                        onPointerDown={beginCreate}
                        onPointerMove={handlePointerMove}
                        onPointerUp={finishDrag}
                        onPointerCancel={cancelDrag}
                    >
                        {DAYS.map((day, dayIndex) => {
                            const ranges = (schedule[day] || []).map((range, rangeIndex) => ({
                                ...range,
                                rangeIndex,
                                startMinute: parseTime(range.start),
                                endMinute: parseTime(range.end),
                            }));
                            const activeRange = preview?.rangeIndex !== undefined && preview.sourceDayIndex === dayIndex ? preview.rangeIndex : -1;
                            const currentPreview = preview?.dayIndex === dayIndex ? preview : null;

                            return (
                                <div className="weekly-schedule-day" key={day} aria-label={day}>
                                    {ranges.filter(range => range.rangeIndex !== activeRange).map(range => (
                                        <div
                                            className="weekly-schedule-block"
                                            key={`${range.rangeIndex}-${range.start}`}
                                            role="group"
                                            aria-label={`${day} ${formatTime(range.startMinute)} to ${formatTime(range.endMinute)} availability`}
                                            style={{ top: (range.startMinute - DAY_START) * PIXELS_PER_MINUTE, height: (range.endMinute - range.startMinute) * PIXELS_PER_MINUTE }}
                                            onPointerDown={event => beginBlockDrag(event, 'move', dayIndex, range.rangeIndex, range)}
                                        >
                                            <button
                                                type="button"
                                                className="weekly-schedule-resize weekly-schedule-resize-start"
                                                aria-label={`Resize ${day} availability start`}
                                                disabled={disabled}
                                                onPointerDown={event => beginBlockDrag(event, 'resize-start', dayIndex, range.rangeIndex, range)}
                                            />
                                            <span className="weekly-schedule-block-time">{displayTime(range.startMinute)} - {displayTime(range.endMinute)}</span>
                                            <button
                                                type="button"
                                                className="weekly-schedule-remove"
                                                aria-label={`Remove ${day} availability`}
                                                disabled={disabled}
                                                onPointerDown={event => event.stopPropagation()}
                                                onClick={() => removeRange(dayIndex, range.rangeIndex)}
                                            >
                                                Remove
                                            </button>
                                            <button
                                                type="button"
                                                className="weekly-schedule-resize weekly-schedule-resize-end"
                                                aria-label={`Resize ${day} availability end`}
                                                disabled={disabled}
                                                onPointerDown={event => beginBlockDrag(event, 'resize-end', dayIndex, range.rangeIndex, range)}
                                            />
                                        </div>
                                    ))}
                                    {currentPreview && (
                                        <div
                                            className="weekly-schedule-block weekly-schedule-block-preview"
                                            aria-hidden="true"
                                            style={{
                                                top: (Math.min(currentPreview.start, currentPreview.end) - DAY_START) * PIXELS_PER_MINUTE,
                                                height: Math.max(SNAP_MINUTES, Math.abs(currentPreview.end - currentPreview.start)) * PIXELS_PER_MINUTE,
                                            }}
                                        />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default WeeklyScheduleEditor;