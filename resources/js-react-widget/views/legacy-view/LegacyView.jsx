import React, { useEffect, useState } from 'react';
import { __ } from '@wordpress/i18n';
import TimezonePicker from './TimezonePicker';
import ContactForm, { defaultCountry } from './ContactForm';

function Choice({ children, onClick }) {
    return <button type="button" className="wap-legacy-choice" onClick={onClick}>{children}</button>;
}

function Summary({ label, children, onChange }) {
    return <div className="wap-legacy-summary">
        <div>{label}</div>
        {onChange ? <button type="button" className="wap-legacy-pill" onClick={onChange}>
            {children} <span aria-hidden="true">×</span>
        </button> : <span className="wap-legacy-pill">{children}</span>}
    </div>;
}

function SlotGroups({ slots, timezone, locale, change, disabled = false }) {
    const groups = [];
    const hourFormat = new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: 'numeric', hourCycle: 'h23' });
    slots.forEach((slot) => {
        const hour = Number(hourFormat.format(new Date(slot.start * 1000)));
        const period = hour < 12 ? __('Morning', 'wappointment')
            : hour < 17 ? __('Afternoon', 'wappointment') : __('Evening', 'wappointment');
        let group = groups[groups.length - 1];
        if (!group || group.period !== period) {
            group = { period, slots: [] };
            groups.push(group);
        }
        group.slots.push(slot);
    });
    return groups.map((group) => <div key={group.slots[0].start} className="wap-legacy-slot-group">
        <div className="wap-legacy-slot-period">{group.period}</div>
        <div className="wap-legacy-slot-list">
            {group.slots.map((slot) => <button type="button" key={slot.start} disabled={disabled} onClick={() => change('start', String(slot.start))}>
                {new Date(slot.start * 1000).toLocaleTimeString(locale, { timeZone: timezone, hour: 'numeric', minute: '2-digit' })}
            </button>)}
        </div>
    </div>);
}

export default function LegacyView({
    id, catalog, selection, service, calendar, calendars, locations, location,
    fixedService, fixedCalendar, fixedLocation, fixedDuration, date, currentMonth,
    monthDates, weekDates, firstDay, calendarView, dateLabel, addDays, addMonths,
    availability, availableDates, availableBounds, boundsError, retryBounds, datesError, busy, change, navigate, timezone, setTimezone, timezoneOptions, format,
    contact, setContact, phoneRequired, submit,
}) {
    const [exitingSlots, setExitingSlots] = useState(null);
    const [transitionKey, setTransitionKey] = useState(0);
    const [calendarTransition, setCalendarTransition] = useState(null);
    const [phoneCountry, setPhoneCountry] = useState(() => defaultCountry(contact.phone));

    useEffect(() => {
        if (catalog.customer?.phone) setPhoneCountry(defaultCountry(catalog.customer.phone));
    }, [catalog.customer?.phone]);

    useEffect(() => {
        if (!exitingSlots) return undefined;
        const timer = setTimeout(() => setExitingSlots(null), 250);
        return () => clearTimeout(timer);
    }, [exitingSlots]);

    useEffect(() => {
        if (!calendarTransition) return undefined;
        const timer = setTimeout(() => setCalendarTransition(null), 300);
        return () => clearTimeout(timer);
    }, [calendarTransition]);

    let step = 'calendar';
    if (!selection.service_id) step = 'service';
    else if (!selection.calendar_id) step = 'staff';
    else if (!selection.duration) step = 'duration';
    else if (!selection.location_id) step = 'location';
    else if (selection.start) step = 'details';

    const reset = (field) => change(field, '');
    const selectedDates = calendarView === 'week' ? weekDates : monthDates;
    const periodStart = calendarView === 'week' ? firstDay : currentMonth;
    const periodEnd = calendarView === 'week' ? addDays(firstDay, 6) : addDays(addMonths(currentMonth, 1), -1);
    const locale = window.wappointmentWidget?.locale || undefined;
    const todayParts = new Intl.DateTimeFormat('en-CA', {
        timeZone: calendar?.timezone || timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());
    const todayValues = Object.fromEntries(todayParts.map(({ type, value }) => [type, value]));
    const today = `${todayValues.year}-${todayValues.month}-${todayValues.day}`;
    const selectDate = (day) => {
        const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        setExitingSlots((previous) => {
            if (reducedMotion) return null;
            if (previous) return previous;
            return availability?.slots.length ? { date: selection.date, slots: availability.slots, timezone } : null;
        });
        setTransitionKey((previous) => previous + 1);
        change('date', day);
    };
    const navigateCalendar = (direction) => {
        setExitingSlots(null);
        const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion) {
            setCalendarTransition(null);
        } else {
            setCalendarTransition({
                direction,
                days: selectedDates,
                weekdays: weekDates,
                month: currentMonth,
                selectedDate: selection.date,
                availableDates: availableDates || [],
                slots: availability?.slots || [],
                timezone,
            });
        }
        navigate(calendarView === 'week' ? addDays(firstDay, direction * 7) : addMonths(date, direction));
    };

    return <div className="wap-legacy-flow">
        {calendar && <div className="wap-legacy-staff">
            {!fixedCalendar && calendars.length > 1
                ? <button type="button" onClick={() => reset('calendar_id')}>{calendar.name} <span aria-hidden="true">×</span></button>
                : calendar.name}
        </div>}
        {service && <Summary label={__('Service', 'wappointment')}
            onChange={!fixedService && catalog.services.length > 1 ? () => reset('service_id')
                : !fixedDuration && service.durations.length > 1 ? () => reset('duration') : undefined}>
            {service.name}{selection.duration && <> <strong>{selection.duration} {__('min', 'wappointment')}</strong></>}
        </Summary>}
        {location && <Summary label={__('Where', 'wappointment')}
            onChange={!fixedLocation && locations.length > 1 ? () => reset('location_id') : undefined}>
            {location.name}
        </Summary>}
        {selection.start && <Summary label={__('When', 'wappointment')} onChange={() => reset('start')}>
            {format(Number(selection.start))}
        </Summary>}
        <div key={step} className="wap-legacy-step">
            {step === 'service' && <>
                <h4>{__('Pick a service', 'wappointment')}</h4>
                {catalog.services.length ? catalog.services.map((row) =>
                    <Choice key={row.id} onClick={() => change('service_id', String(row.id))}>{row.name}</Choice>
                ) : <p role="status">{__('No services are configured for booking. Please contact the organizer.', 'wappointment')}</p>}
            </>}
            {step === 'staff' && <>
                <h4>{__('Pick a staff member', 'wappointment')}</h4>
                {calendars.map((row) => <Choice key={row.id} onClick={() => change('calendar_id', String(row.id))}>{row.name}</Choice>)}
                {!calendars.length && <p role="status">{__('No staff are available for this service.', 'wappointment')}</p>}
            </>}
            {step === 'duration' && <>
                <h4>{__('Select a duration', 'wappointment')}</h4>
                {service.durations.map((duration) => <Choice key={duration} onClick={() => change('duration', String(duration))}>
                    {duration} {__('min', 'wappointment')}
                </Choice>)}
            </>}
            {step === 'location' && <>
                <h4>{__('How should we meet?', 'wappointment')}</h4>
                {locations.map((row) => <Choice key={row.id} onClick={() => change('location_id', String(row.id))}>{row.name}</Choice>)}
                {!locations.length && <p role="status">{__('No locations are available for this service.', 'wappointment')}</p>}
            </>}
            {step === 'calendar' && <>
                <div className="wap-legacy-calendar-header">
                    <button type="button" aria-label={calendarView === 'week' ? __('Previous week', 'wappointment') : __('Previous month', 'wappointment')}
                        disabled={!availableBounds?.first || availableBounds.first >= periodStart}
                        onClick={() => navigateCalendar(-1)}>‹</button>
                    <span aria-live="polite">{calendarView === 'week'
                        ? `${dateLabel(firstDay, { month: 'short', day: 'numeric' })} – ${dateLabel(addDays(firstDay, 6), { month: 'short', day: 'numeric', year: 'numeric' })}`
                        : dateLabel(currentMonth, { month: 'long', year: 'numeric' })}</span>
                    <button type="button" aria-label={calendarView === 'week' ? __('Next week', 'wappointment') : __('Next month', 'wappointment')}
                        disabled={!availableBounds?.last || availableBounds.last <= periodEnd}
                        onClick={() => navigateCalendar(1)}>›</button>
                </div>
                {boundsError && <p role="alert">{boundsError} <button type="button" onClick={retryBounds}>{__('Retry', 'wappointment')}</button></p>}
                {datesError ? <p role="alert">{datesError}</p>
                    : !availableDates && <p role="status">{__('Loading available dates...', 'wappointment')}</p>}
                <div className={`wap-legacy-calendar-viewport${calendarTransition ? ' wap-legacy-calendar-viewport-animating' : ''}`}>
                {calendarTransition && <div key={calendarTransition.days[0]} className={`wap-legacy-calendar wap-legacy-calendar-out wap-legacy-calendar-out-${calendarTransition.direction > 0 ? 'next' : 'previous'}`} aria-hidden="true">
                    {calendarTransition.weekdays.map((day) => <span className="wap-legacy-weekday" key={day}>
                        {dateLabel(day, { weekday: 'short' })}
                    </span>)}
                    {calendarTransition.days.map((day, index) => <React.Fragment key={day}>
                        <span className="wap-legacy-calendar-day"
                            data-was-available={calendarTransition.availableDates.includes(day) && day >= today
                                && (calendarView === 'week' || day.slice(0, 7) === calendarTransition.month.slice(0, 7)) ? 'true' : undefined}
                            aria-pressed={day === calendarTransition.selectedDate}>
                            {dateLabel(day, { day: 'numeric' })}
                        </span>
                        {index % 7 === 6 && calendarTransition.slots.length > 0
                            && (calendarView === 'week' || calendarTransition.selectedDate.slice(0, 7) === calendarTransition.month.slice(0, 7))
                            && calendarTransition.days.slice(index - 6, index + 1).includes(calendarTransition.selectedDate)
                            && <div className="wap-legacy-calendar-preview-slots">
                                <div className="wap-legacy-timezone">{__('Timezone:', 'wappointment')} {calendarTransition.timezone}</div>
                                <div className="wap-legacy-slots">
                                    <SlotGroups slots={calendarTransition.slots} timezone={calendarTransition.timezone}
                                        locale={locale} change={change} disabled />
                                </div>
                            </div>}
                    </React.Fragment>)}
                </div>}
                <div key={`${calendarView}-${calendarView === 'week' ? firstDay : currentMonth}`}
                    className={`wap-legacy-calendar${calendarTransition ? ` wap-legacy-calendar-in-${calendarTransition.direction > 0 ? 'next' : 'previous'}` : ''}`}
                    role="group" aria-label={__('Choose appointment date', 'wappointment')}>
                    {weekDates.map((day) => <span className="wap-legacy-weekday" key={day}>
                        {dateLabel(day, { weekday: 'short' })}
                    </span>)}
                    {selectedDates.map((day, index) => <React.Fragment key={day}>
                        <button className="wap-legacy-calendar-day" type="button"
                            disabled={!availableDates?.includes(day) || day < today || (calendarView === 'month' && day.slice(0, 7) !== currentMonth.slice(0, 7))}
                            aria-label={dateLabel(day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                            aria-pressed={day === selection.date} onClick={() => selectDate(day)}>
                            {dateLabel(day, { day: 'numeric' })}
                        </button>
                        {index % 7 === 6 && exitingSlots
                            && (calendarView === 'week' || exitingSlots.date.slice(0, 7) === currentMonth.slice(0, 7))
                            && selectedDates.slice(index - 6, index + 1).includes(exitingSlots.date)
                            && <div className="wap-legacy-week-exit" aria-hidden="true">
                                <div>
                                    <div className="wap-legacy-week-slots wap-legacy-week-slots-exit">
                                        <div className="wap-legacy-timezone">{__('Timezone:', 'wappointment')} {exitingSlots.timezone}</div>
                                        <div className="wap-legacy-slots">
                                            <SlotGroups slots={exitingSlots.slots} timezone={exitingSlots.timezone}
                                                locale={locale} change={change} disabled />
                                        </div>
                                    </div>
                                </div>
                            </div>}
                        {index % 7 === 6 && !exitingSlots && (calendarView === 'week' || selection.date.slice(0, 7) === currentMonth.slice(0, 7))
                            && selectedDates.slice(index - 6, index + 1).includes(selection.date)
                            && <div key={`${selection.date}-${transitionKey}`} className="wap-legacy-week-slots">
                                <div className="wap-legacy-week-content">
                                    <div className="wap-legacy-week-content-inner">
                                        <TimezonePicker id={id} timezone={timezone} setTimezone={setTimezone} timezoneOptions={timezoneOptions} />
                                        <div className="wap-legacy-slots" aria-live="polite">
                                            {busy ? <p role="status">{__('Loading available times...', 'wappointment')}</p>
                                                : availability && (availability.slots.length
                                                    ? <div className="wap-legacy-slot-enter"><SlotGroups slots={availability.slots} timezone={timezone} locale={locale} change={change} /></div>
                                                    : <p role="status">{availability.noAvailableDates
                                                    ? __('No available times were found in the booking window.', 'wappointment')
                                                    : __('No times are available. Choose another date.', 'wappointment')}</p>)}
                                        </div>
                                    </div>
                                </div>
                            </div>}
                    </React.Fragment>)}
                </div>
                </div>
            </>}
            {step === 'details' && <ContactForm id={id} catalog={catalog} contact={contact} setContact={setContact}
                phoneRequired={phoneRequired} busy={busy} submit={submit} onBack={() => reset('start')}
                country={phoneCountry} setCountry={setPhoneCountry} />}
        </div>
    </div>;
}
