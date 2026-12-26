import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import TimezonePicker from '../views/legacy-view/TimezonePicker';

jest.mock('@wordpress/i18n', () => ({ __: (text) => text }), { virtual: true });

const timezoneOptions = () => [
    { id: 'UTC', name: 'UTC' },
    { id: 'America/New_York', name: 'America/New_York' },
    { id: 'Europe/Paris', name: 'Europe/Paris' },
];

test('opens a searchable picker and selects a timezone with the keyboard', () => {
    const setTimezone = jest.fn();
    render(<TimezonePicker id="test" timezone="UTC" setTimezone={setTimezone} timezoneOptions={timezoneOptions} />);
    const trigger = screen.getByRole('button', { name: 'UTC' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    const search = screen.getByRole('combobox', { name: 'Search timezones' });
    expect(search).toHaveFocus();
    fireEvent.change(search, { target: { value: 'new york' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: 'America/New_York' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(setTimezone).toHaveBeenCalledWith('America/New_York');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
});

test('handles arrow keys, no matches, escape, and clicks outside', () => {
    render(<><TimezonePicker id="test" timezone="UTC" setTimezone={jest.fn()} timezoneOptions={timezoneOptions} />
        <button type="button">Outside</button></>);
    const trigger = screen.getByRole('button', { name: 'UTC' });
    fireEvent.click(trigger);
    const search = screen.getByRole('combobox', { name: 'Search timezones' });
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: 'America/New_York' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.change(search, { target: { value: 'not a timezone' } });
    expect(screen.getByRole('status')).toHaveTextContent('No timezones found.');
    expect(search).not.toHaveAttribute('aria-activedescendant');
    fireEvent.keyDown(search, { key: 'Escape' });
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(screen.getByRole('combobox')).toHaveValue('');
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }));
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
