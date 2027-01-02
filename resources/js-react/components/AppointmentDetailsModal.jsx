import React, { useRef } from 'react';
import { __ } from '@wordpress/i18n';
import useCalendarModal from '../hooks/useCalendarModal';
import { eventTimestamp } from '../utils/calendarTime';

export default function AppointmentDetailsModal({ event, calendar, timezone, onClose }) {
    const modal = useRef(null);
    useCalendarModal(modal, onClose, false);
    const appointment = event.appointment;
    const format = (value) => new Date(eventTimestamp(value) * 1000).toLocaleString(undefined, {
        timeZone: timezone, year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
    });
    const statuses = {
        appointment_confirmed: __('Confirmed', 'wappointment'),
        appointment_pending: __('Pending', 'wappointment'),
        appointment_cancelled: __('Cancelled', 'wappointment'),
    };
    const fields = [
        [__('Client', 'wappointment'), appointment.client_name],
        [__('Email', 'wappointment'), appointment.client_email],
        [__('Service', 'wappointment'), appointment.service_name],
        [__('Organizer', 'wappointment'), calendar?.name],
        [__('Location', 'wappointment'), event.locationName],
        [__('Status', 'wappointment'), statuses[event.type] || __('Unknown', 'wappointment')],
        [__('From', 'wappointment'), format(appointment.start_at)],
        [__('Until', 'wappointment'), format(appointment.end_at)],
        [__('Timezone', 'wappointment'), timezone],
    ];
    return <div className="wap-modal-overlay" onClick={(click) => {
        if (click.target === click.currentTarget) onClose();
    }}>
        <div className="wap-selection-modal" role="dialog" aria-modal="true" aria-labelledby="wap-appointment-details-title"
            tabIndex={-1} ref={modal}>
            <header>
                <h2 id="wap-appointment-details-title">{__('Appointment details', 'wappointment')}</h2>
                <button type="button" aria-label={__('Close dialog', 'wappointment')} onClick={onClose}>&times;</button>
            </header>
            <div className="wap-modal-body">
                <dl className="wap-appointment-details">
                    {fields.map(([label, value]) => <React.Fragment key={label}>
                        <dt>{label}</dt><dd>{value || __('Not provided', 'wappointment')}</dd>
                    </React.Fragment>)}
                </dl>
                <p>{__('Calendar times include any reserved buffer.', 'wappointment')}</p>
                <div className="wap-modal-buttons">
                    <button type="button" className="button" onClick={onClose}>{__('Close', 'wappointment')}</button>
                </div>
            </div>
        </div>
    </div>;
}
