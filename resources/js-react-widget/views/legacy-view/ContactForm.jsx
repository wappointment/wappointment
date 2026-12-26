import React, { useState } from 'react';
import { __ } from '@wordpress/i18n';
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString } from 'libphonenumber-js';
import PhoneCountryPicker from './PhoneCountryPicker';

const countries = getCountries();
const countryNames = typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(undefined, { type: 'region' }) : null;
const countryOptions = countries.map((code) => ({
    code,
    name: countryNames?.of(code) || code,
    callingCode: getCountryCallingCode(code),
})).sort((a, b) => a.name.localeCompare(b.name));

function flag(code) {
    return String.fromCodePoint(...Array.from(code, (character) => 127397 + character.charCodeAt(0)));
}

function defaultCountry(phone) {
    const parsedCountry = parsePhoneNumberFromString(phone || '')?.country;
    if (parsedCountry && countries.includes(parsedCountry)) return parsedCountry;
    const locale = navigator.language || '';
    const region = locale.split(/[-_]/).find((part) => /^[a-z]{2}$/i.test(part) && part !== locale.split(/[-_]/)[0]);
    return countries.includes(region?.toUpperCase()) ? region.toUpperCase() : 'US';
}

function phoneNumber(value, country) {
    const text = value.trim();
    if (!/^\+?[\d ()\-.]+$/.test(text)) return null;
    const parsed = parsePhoneNumberFromString(text, country);
    return parsed && !parsed.ext && parsed.isValid() ? parsed : null;
}

export default function ContactForm({ id, catalog, contact, setContact, phoneRequired, busy, submit, onBack, country, setCountry }) {
    const [touched, setTouched] = useState({});
    const phone = phoneNumber(contact.phone, country);
    const errors = {
        email: /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(contact.email.trim())
            ? '' : __('Enter a valid email address.', 'wappointment'),
        name: contact.name.trim() ? '' : __('Enter your name.', 'wappointment'),
        phone: !contact.phone.trim() && !phoneRequired ? ''
            : phone ? '' : __('Enter a valid phone number.', 'wappointment'),
    };
    const update = (field, value) => setContact((previous) => ({ ...previous, [field]: value }));
    const showState = (field) => touched[field] || Boolean(contact[field].trim());
    const fieldClass = (field) => showState(field) && (contact[field].trim() || errors[field])
        ? ` wap-legacy-field-${errors[field] ? 'invalid' : 'valid'}` : '';
    const error = (field) => showState(field) && errors[field]
        ? <p className="wap-legacy-field-error" id={`${id}-${field}-error`} aria-live="polite">{errors[field]}</p> : null;
    const inputProps = (field) => ({
        'aria-invalid': showState(field) && Boolean(errors[field]) ? 'true' : undefined,
        'aria-describedby': showState(field) && errors[field] ? `${id}-${field}-error` : undefined,
        onBlur: () => setTouched((previous) => ({ ...previous, [field]: true })),
    });

    return <form noValidate onSubmit={(event) => {
        if (Object.values(errors).some(Boolean)) {
            event.preventDefault();
            setTouched({ email: true, name: true, phone: true });
            document.getElementById(`${id}-${Object.keys(errors).find((field) => errors[field])}`)?.focus();
            return;
        }
        submit(event, undefined, {
            ...contact, name: contact.name.trim(), email: contact.email.trim(),
            phone: phone ? phone.number : '',
        });
    }}>
        <div className={`wap-form-group${fieldClass('email')}`}>
            <label htmlFor={`${id}-email`}>{__('Email', 'wappointment')} *</label>
            <input id={`${id}-email`} type="email" required autoComplete="email" maxLength={191}
                readOnly={Boolean(catalog.customer?.force_email)} value={contact.email}
                onChange={(event) => update('email', event.target.value)} {...inputProps('email')} />
            {error('email')}
            {catalog.customer?.force_email && <p>{__('Your account email is required for this booking.', 'wappointment')}</p>}
        </div>
        <div className={`wap-form-group${fieldClass('name')}`}>
            <label htmlFor={`${id}-name`}>{__('Full name', 'wappointment')} *</label>
            <input id={`${id}-name`} type="text" required autoComplete="name" maxLength={100}
                value={contact.name} onChange={(event) => update('name', event.target.value)} {...inputProps('name')} />
            {error('name')}
        </div>
        <div className={`wap-form-group${fieldClass('phone')}`}>
            <label htmlFor={`${id}-phone`}>{__('Phone', 'wappointment')}{phoneRequired && ' *'}</label>
            <div className="wap-legacy-phone">
                <PhoneCountryPicker id={id} country={country} countries={countryOptions} flag={flag}
                    onChange={(value) => {
                        if (contact.phone.trim().startsWith('+')) {
                            const parsed = parsePhoneNumberFromString(contact.phone);
                            if (parsed) update('phone', parsed.formatNational());
                        }
                        setCountry(value);
                    }} />
                <input id={`${id}-phone`} type="tel" required={phoneRequired} autoComplete="tel" maxLength={40}
                    value={contact.phone} onChange={(event) => {
                        const value = event.target.value;
                        update('phone', value);
                        if (value.trim().startsWith('+')) {
                            const parsed = parsePhoneNumberFromString(value);
                            if (parsed?.country && countries.includes(parsed.country)) setCountry(parsed.country);
                        }
                    }} {...inputProps('phone')} />
            </div>
            {error('phone')}
        </div>
        {window.wappointmentWidget?.legacyPrivacyNotice != null ? (
            <div className="wap-privacy-policy" dangerouslySetInnerHTML={{ __html: window.wappointmentWidget.legacyPrivacyNotice }} />
        ) : window.wappointmentWidget?.privacyPolicyUrl && <p className="wap-privacy-policy">
            {__('Your information is handled according to the site', 'wappointment')}{' '}
            <a href={window.wappointmentWidget.privacyPolicyUrl} target="_blank" rel="noopener noreferrer">{__('privacy policy', 'wappointment')}</a>.
        </p>}
        <div className="wap-legacy-actions">
            <button type="button" onClick={onBack}>{__('Back', 'wappointment')}</button>
            <button type="submit" disabled={busy}>{__('Confirm', 'wappointment')}</button>
        </div>
    </form>;
}

export { defaultCountry };
