import React, { useEffect, useRef, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';
import apiFetch from '../utils/apiFetch';
import { dateTimeInZone, mergeIntervals } from '../utils/calendarTime';
import useCalendarModal from '../hooks/useCalendarModal';

export default function CalendarSelectionModal({ selection, calendar, services, locations, timezone, permissions, onClose, onSaved }) {
    const [action, setAction] = useState('');
    const [saving, busy] = useState(false);
    const [error, setError] = useState('');
    const [serviceId, setServiceId] = useState('');
    const [locationId, setLocationId] = useState(locations.length === 1 ? String(locations[0].id) : '');
    const [duration, setDuration] = useState('');
    const [search, setSearch] = useState('');
    const [clients, setClients] = useState([]);
    const [clientId, setClientId] = useState('');
    const [checked, setChecked] = useState(false);
    const [newClient, setNewClient] = useState(false);
    const [clientName, setClientName] = useState('');
    const [clientEmail, setClientEmail] = useState('');
    const [clientPhone, setClientPhone] = useState('');
    const modal = useRef(null);
    const startLocal = dateTimeInZone(selection.start, timezone);
    const endLocal = dateTimeInZone(selection.end, timezone);
    const singleDay = startLocal.date === dateTimeInZone(selection.end - 1, timezone).date;
    const intervals = mergeIntervals(calendar.available_intervals || []);
    const covered = intervals.some((interval) => interval.start <= selection.start && interval.end >= selection.end);
    const intersects = intervals.some((interval) => interval.start < selection.end && interval.end > selection.start);
    const canChange = permissions.calendarStatusesAdmin || permissions.selfStatuses;
    const canOpen = canChange && singleDay && !covered && !calendar.availability_error;
    const canBlock = canChange && intersects && !calendar.availability_error;
    const service = services.find((item) => String(item.id) === serviceId);
    const durations = (service?.options?.durations || []).map((item) => Number(item.duration));
    const title = action === 'book' ? __('Book an appointment for your client', 'wappointment')
        : action === 'open' ? __('Confirm that you are free?', 'wappointment')
            : action === 'block' ? __('Do you really want to block this time?', 'wappointment')
                : __('Choose an action', 'wappointment');
    useCalendarModal(modal, onClose, saving);
    useEffect(() => {
        if (action === 'book') modal.current.querySelector('select')?.focus();
        else modal.current.querySelector('button')?.focus();
    }, [action]);
    useEffect(() => {
        if (checked) modal.current.querySelector('input[type="search"]')?.focus();
    }, [checked]);
    const mutate = async (operation) => {
        busy(true); setError('');
        try {
            await operation();
        } catch (failure) {
            setError(failure.message);
            busy(false);
            return;
        }
        busy(false);
        onSaved(action);
    };
    const confirmStatus = () => {
        if (action === 'open' ? !canOpen : !canBlock) return;
        const admin = Boolean(permissions.calendarStatusesAdmin);
        mutate(() => apiFetch(`/me/calendars/${calendar.id}/statuses${admin ? '?scope=admin' : ''}`, {
            method: 'POST',
            body: JSON.stringify({
                type: action === 'open' ? 0 : 1, start: selection.start, end: selection.end,
                recur: 0, interval: 1, weekdays: [], month_day: null, until: null,
                ...(admin ? { scope: 'admin' } : {}),
            }),
        }));
    };
    const bookingInput = () => ({
        service_id: Number(serviceId), calendar_id: Number(calendar.id),
        location_id: Number(locationId), duration: Number(duration),
        date: dateTimeInZone(selection.start, calendar.timezone).date,
    });
    const checkTime = async (event) => {
        event.preventDefault();
        busy(true); setError(''); setChecked(false);
        try {
            const { data } = await apiFetch('/booking/availability', { method: 'POST', body: JSON.stringify(bookingInput()) });
            if (!data.slots.some((slot) => slot.start === selection.start)) {
                throw new Error(__('The selected starting time is not available for this service. Select another range on the calendar.', 'wappointment'));
            }
            setChecked(true);
        } catch (failure) {
            setError(failure.message);
        } finally {
            busy(false);
        }
    };
    const searchClients = async (event) => {
        event.preventDefault();
        busy(true); setError('');
        try {
            const query = new URLSearchParams({ page_num: '1', per_page: '100' });
            if (search) query.set('search', search);
            const { data } = await apiFetch(`/clients?${query}`);
            setClients(data.data);
        } catch (failure) {
            setError(failure.message);
        } finally {
            busy(false);
        }
    };
    const confirmBooking = (event) => {
        event.preventDefault();
        if (!checked || (!clientId && !newClient) || !permissions.appointmentsBook) return;
        mutate(async () => {
            let selectedClient = clientId;
            if (!selectedClient && newClient && permissions.clientsCreate) {
                const { data } = await apiFetch('/clients', {
                    method: 'POST',
                    body: JSON.stringify({ name: clientName, email: clientEmail, options: { phone: clientPhone } }),
                });
                selectedClient = String(data.id);
                setClientId(selectedClient);
            }
            try {
                await apiFetch('/appointments/book', {
                    method: 'POST',
                    body: JSON.stringify({ ...bookingInput(), client_id: Number(selectedClient), start: selection.start }),
                });
            } catch (failure) {
                if (newClient && selectedClient) {
                    throw new Error(sprintf(__('The client was created, but the booking failed: %s. Retrying will reuse this client.', 'wappointment'), failure.message));
                }
                throw failure;
            }
        });
    };
    const chooseService = (id) => {
        setServiceId(id); setChecked(false); setError('');
        const choices = services.find((item) => String(item.id) === id)?.options?.durations || [];
        setDuration(choices.length === 1 ? String(choices[0].duration) : '');
    };
    return <div className="wap-modal-overlay" onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
    }}>
        <div ref={modal} className="wap-selection-modal" role="dialog" aria-modal="true" aria-labelledby="wap-selection-title" tabIndex="-1">
            <header><h2 id="wap-selection-title">{title}</h2>
                <button type="button" aria-label={__('Close dialog', 'wappointment')} disabled={saving} onClick={onClose}>&times;</button>
            </header>
            <div className="wap-modal-body">
                <div className="wap-selected-dates">
                    <strong>{new Date(selection.start * 1000).toLocaleDateString(undefined, {
                        timeZone: timezone, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                    })}</strong>
                    <p>{sprintf(__('From %s until %s', 'wappointment'), startLocal.time,
                        singleDay ? endLocal.time : `${endLocal.date} ${endLocal.time}`)}</p>
                    <small>{calendar.name} &middot; {timezone}</small>
                </div>
                {error && <p role="alert" className="wap-modal-error">{error}</p>}
                {calendar.availability_error && <p role="alert">{calendar.availability_error}</p>}
                {!singleDay && <p>{__('Booking and opening time require a selection within one day.', 'wappointment')}</p>}
                {!action && <div className="wap-action-cards">
                    {[
                        ['book', 'calendar-alt', __('Book an appointment', 'wappointment'), __('On behalf of your client', 'wappointment'), permissions.appointmentsBook && singleDay],
                        ['open', 'yes-alt', __('Open this time', 'wappointment'), __('Allow new bookings', 'wappointment'), canOpen],
                        ['block', 'dismiss', __('Block this time', 'wappointment'), __('Prevent new bookings', 'wappointment'), canBlock],
                    ].map(([value, icon, label, description, enabled]) => <button key={value} type="button" disabled={!enabled}
                        className={`wap-action-card wap-action-${value}`} onClick={() => setAction(value)}>
                        <span className={`dashicons dashicons-${icon}`} aria-hidden="true" />
                        <strong>{label}</strong><span>{description}</span>
                    </button>)}
                </div>}
                {(action === 'open' || action === 'block') && <>
                    {action === 'open' && <p>{__('This opens time without special service or location conditions. Conditional availability is not yet supported in v3.', 'wappointment')}</p>}
                    <div className="wap-modal-footer">
                        <button type="button" className="button" disabled={saving} onClick={onClose}>{__('Cancel', 'wappointment')}</button>
                        <button type="button" className="button button-primary" disabled={saving} onClick={confirmStatus}>{__('Confirm', 'wappointment')}</button>
                    </div>
                </>}
                {action === 'book' && <>
                    <form onSubmit={checkTime}>
                        <fieldset disabled={saving}>
                            <label>{__('Service', 'wappointment')}<select value={serviceId} required onChange={(event) => chooseService(event.target.value)}>
                                <option value="">{__('Choose a service', 'wappointment')}</option>
                                {services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                            </select></label>
                            {service && <>
                                <label>{__('Location', 'wappointment')}<select value={locationId} required onChange={(event) => {
                                    setLocationId(event.target.value); setChecked(false);
                                }}>
                                    <option value="">{__('Choose a location', 'wappointment')}</option>
                                    {locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                                </select></label>
                                <label>{__('Duration', 'wappointment')}<select value={duration} required onChange={(event) => {
                                    setDuration(event.target.value); setChecked(false);
                                }}>
                                    <option value="">{__('Choose a duration', 'wappointment')}</option>
                                    {durations.map((minutes) => <option key={minutes} value={minutes}>{minutes} {__('minutes', 'wappointment')}</option>)}
                                </select></label>
                                <p>{sprintf(__('Calendar selection: %s minutes. The appointment uses the chosen service duration.', 'wappointment'),
                                    Math.round((selection.end - selection.start) / 60))}</p>
                                <button className="button" disabled={saving}>{__('Check selected time', 'wappointment')}</button>
                            </>}
                        </fieldset>
                    </form>
                    {checked && <>
                        {permissions.clientsCreate && <button type="button" className="button-link" disabled={saving || Boolean(clientId)}
                            onClick={() => setNewClient(!newClient)}>{newClient ? __('Use an existing client', 'wappointment') : __('New client', 'wappointment')}</button>}
                        {!newClient && <form onSubmit={searchClients}>
                            <label>{__('Find a client', 'wappointment')}<input type="search" value={search}
                                disabled={saving} onChange={(event) => setSearch(event.target.value)} /></label>
                            <button className="button" disabled={saving}>{__('Search clients', 'wappointment')}</button>
                        </form>}
                        <form onSubmit={confirmBooking}>
                        {!newClient && <label>{__('Client', 'wappointment')}<select value={clientId} disabled={saving} onChange={(event) => setClientId(event.target.value)}>
                            <option value="">{__('Choose a client', 'wappointment')}</option>
                            {clients.map((client) => <option key={client.id} value={client.id}>{client.name} ({client.email})</option>)}
                        </select></label>}
                        {newClient && <fieldset disabled={saving || Boolean(clientId)}>
                            <label>{__('Name', 'wappointment')}<input value={clientName} maxLength={100} required onChange={(event) => setClientName(event.target.value)} /></label>
                            <label>{__('Email', 'wappointment')}<input type="email" value={clientEmail} maxLength={191} required onChange={(event) => setClientEmail(event.target.value)} /></label>
                            <label>{__('Phone', 'wappointment')}<input type="tel" value={clientPhone} onChange={(event) => setClientPhone(event.target.value)} /></label>
                        </fieldset>}
                        <div className="wap-modal-footer">
                            <button type="button" className="button" disabled={saving} onClick={onClose}>{__('Cancel', 'wappointment')}</button>
                            <button className="button button-primary" disabled={saving || (!newClient && !clientId)}>{__('Confirm Booking', 'wappointment')}</button>
                        </div>
                        </form>
                    </>}
                </>}
                {action && <button type="button" className="button-link" disabled={saving} onClick={() => {
                    setAction(''); setError('');
                }}>{__('Back to actions', 'wappointment')}</button>}
            </div>
        </div>
    </div>;
}
