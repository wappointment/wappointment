import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ContactForm, { defaultCountry } from '../views/legacy-view/ContactForm';

jest.mock('@wordpress/i18n', () => ({ __: (text) => text }), { virtual: true });

function Fixture({ id = 'booking', phoneRequired = true, initialContact = { name: '', email: '', phone: '' }, customer = null, submit = jest.fn() }) {
    const [contact, setContact] = useState(initialContact);
    const [country, setCountry] = useState(() => defaultCountry(initialContact.phone));
    return <ContactForm id={id} catalog={{ customer }} contact={contact} setContact={setContact}
        phoneRequired={phoneRequired} busy={false} submit={submit} onBack={() => {}} country={country} setCountry={setCountry} />;
}

function chooseCountry(name, search = name) {
    fireEvent.click(screen.getByRole('button', { name: /Phone country/ }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Search countries' }), { target: { value: search } });
    fireEvent.click(screen.getByRole('option', { name: new RegExp(name) }));
}

test('shows inline validation and prevents submitting incomplete or invalid contact details', () => {
    const submit = jest.fn();
    render(<Fixture submit={submit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Email/)).toHaveFocus();
    expect(screen.getByText('Enter a valid email address.')).toBeVisible();
    expect(screen.getByText('Enter your name.')).toBeVisible();
    expect(screen.getByText('Enter a valid phone number.')).toBeVisible();
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'bad@address' } });
    fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: '   ' } });
    fireEvent.change(screen.getByRole('textbox', { name: /^Phone/ }), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: /^Phone/ })).toHaveAttribute('aria-invalid', 'true');
});

test('formats a national number using the selected country and preserves selection when editing', () => {
    const submit = jest.fn((event) => event.preventDefault());
    render(<Fixture submit={submit} />);
    chooseCountry('France');
    expect(screen.getByRole('button', { name: /Phone country: France \+33/ })).toBeVisible();
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: ' visitor@example.com ' } });
    fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: ' Visitor ' } });
    fireEvent.change(screen.getByRole('textbox', { name: /^Phone/ }), { target: { value: '06 12 34 56 78' } });
    expect(screen.getByRole('textbox', { name: /^Phone/ })).not.toHaveAttribute('aria-invalid');
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(submit).toHaveBeenCalledWith(expect.anything(), undefined, {
        email: 'visitor@example.com', name: 'Visitor', phone: '+33612345678',
    });
});

test('recognizes international numbers and validates optional phone numbers only when supplied', () => {
    const submit = jest.fn((event) => event.preventDefault());
    render(<Fixture phoneRequired={false} submit={submit}
        initialContact={{ name: 'Visitor', email: 'visitor@example.com', phone: '+442079460958' }} />);
    const phone = screen.getByRole('textbox', { name: /^Phone/ });
    expect(screen.getByRole('button', { name: /Phone country: United Kingdom \+44/ })).toBeVisible();
    fireEvent.change(phone, { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(submit).not.toHaveBeenCalled();
    fireEvent.change(phone, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(submit).toHaveBeenCalledWith(expect.anything(), undefined, expect.objectContaining({ phone: '' }));
    fireEvent.change(phone, { target: { value: '+33612345678' } });
    expect(screen.getByRole('button', { name: /Phone country: France \+33/ })).toBeVisible();
    chooseCountry('United Kingdom', '+44');
    expect(phone.value).not.toMatch(/^\+33/);
});

test('searches by name, code, and prefix and supports keyboard selection and dismissal', () => {
    const submit = jest.fn();
    render(<><Fixture submit={submit} /><button type="button">Outside</button></>);
    const trigger = screen.getByRole('button', { name: /Phone country/ });
    fireEvent.click(trigger);
    const search = screen.getByRole('combobox', { name: 'Search countries' });
    expect(search).toHaveFocus();
    fireEvent.change(search, { target: { value: 'france' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(screen.getByRole('button', { name: /Phone country: France \+33/ })).toHaveFocus();
    expect(submit).not.toHaveBeenCalled();

    fireEvent.click(trigger);
    fireEvent.change(screen.getByRole('combobox', { name: 'Search countries' }), { target: { value: '+44' } });
    expect(screen.getByRole('option', { name: /United Kingdom/ })).toBeVisible();
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search countries' }), { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search countries' }), { key: 'Escape' });
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);
    fireEvent.change(screen.getByRole('combobox', { name: 'Search countries' }), { target: { value: 'no-such-country' } });
    expect(screen.getByRole('status')).toHaveTextContent('No countries found.');
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search countries' }), { key: 'Enter' });
    expect(submit).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }));
    expect(screen.queryByRole('combobox', { name: 'Search countries' })).not.toBeInTheDocument();

    fireEvent.click(trigger);
    fireEvent.change(screen.getByRole('combobox', { name: 'Search countries' }), { target: { value: 'fr' } });
    expect(screen.getByRole('option', { name: /France/ })).toBeVisible();
});

test('country picker ids are unique for multiple widgets', () => {
    render(<><Fixture id="first" /><Fixture id="second" /></>);
    const buttons = screen.getAllByRole('button', { name: /Phone country/ });
    fireEvent.click(buttons[0]);
    expect(screen.getByRole('combobox', { name: 'Search countries' })).toHaveAttribute('aria-controls', 'first-phone-countries');
    fireEvent.click(buttons[1]);
    expect(screen.getByRole('combobox', { name: 'Search countries' })).toHaveAttribute('aria-controls', 'second-phone-countries');
});

test('retains the configured read-only account email', () => {
    render(<Fixture customer={{ force_email: true }} initialContact={{ name: 'Visitor', email: 'account@example.com', phone: '' }} />);
    expect(screen.getByLabelText(/Email/)).toHaveAttribute('readonly');
    expect(screen.getByText('Your account email is required for this booking.')).toBeVisible();
});
