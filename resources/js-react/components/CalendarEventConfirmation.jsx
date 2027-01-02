import React, { useRef } from 'react';
import { __ } from '@wordpress/i18n';
import useCalendarModal from '../hooks/useCalendarModal';
import { eventTimestamp } from '../utils/calendarTime';

export default function CalendarEventConfirmation({ change, timezone, saving, error, onClose, onConfirm }) {
    const modal = useRef(null);
    useCalendarModal(modal, onClose, saving);
    const moving = change.kind === 'move';
    const title = moving ? __('Move this event?', 'wappointment')
        : change.force ? __('Force delete this appointment?', 'wappointment') : __('Delete this event?', 'wappointment');
    const format = (timestamp) => new Date(timestamp * 1000).toLocaleString(undefined, {
        timeZone: timezone, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    });
    return <div className="wap-modal-overlay" onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
    }}>
        <div className="wap-selection-modal" role="dialog" aria-modal="true" aria-labelledby="wap-event-confirmation-title"
            tabIndex={-1} ref={modal}>
            <header>
                <h2 id="wap-event-confirmation-title">{title}</h2>
                <button type="button" aria-label={__('Close dialog', 'wappointment')} disabled={saving} onClick={onClose}>&times;</button>
            </header>
            <div className="wap-modal-body">
                <h3>{change.event.title}</h3>
                <div className="wap-selected-dates">
                    <p>{moving && <strong>{__('From:', 'wappointment')} </strong>}
                        {format(eventTimestamp(change.event.start_at))} - {format(eventTimestamp(change.event.end_at))}</p>
                    {moving && <p><strong>{__('To:', 'wappointment')} </strong>{format(change.start)} - {format(change.end)}</p>}
                    <small>{timezone}</small>
                </div>
                {!moving && <p>{__('This permanently deletes the event and cannot be undone.', 'wappointment')}</p>}
                {change.force && <p>{__('Force deletion overrides this appointment lock.', 'wappointment')}</p>}
                {error && <p role="alert">{error}</p>}
                <div className="wap-modal-buttons">
                    <button type="button" className="button" disabled={saving} onClick={onClose}>{__('Cancel', 'wappointment')}</button>
                    <button type="button" className="button button-primary" disabled={saving} onClick={onConfirm}>
                        {saving ? __('Saving...', 'wappointment')
                            : moving ? __('Confirm move', 'wappointment') : __('Confirm deletion', 'wappointment')}
                    </button>
                </div>
            </div>
        </div>
    </div>;
}
