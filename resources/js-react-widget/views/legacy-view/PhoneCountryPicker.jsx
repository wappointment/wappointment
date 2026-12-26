import React, { useEffect, useRef, useState } from 'react';
import { __ } from '@wordpress/i18n';

function normalize(value) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export default function PhoneCountryPicker({ id, country, countries, flag, onChange }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [activeIndex, setActiveIndex] = useState(0);
    const rootRef = useRef(null);
    const triggerRef = useRef(null);
    const searchRef = useRef(null);
    const listRef = useRef(null);
    const selected = countries.find((option) => option.code === country);
    const search = normalize(query);
    const options = countries.filter((option) => normalize(option.name).includes(search)
        || option.code.toLowerCase().includes(search)
        || `+${option.callingCode}`.includes(search));
    const activeOption = options[activeIndex];
    const listId = `${id}-phone-countries`;

    useEffect(() => {
        if (!open) return undefined;
        searchRef.current?.focus();
        const handlePointer = (event) => {
            if (!rootRef.current?.contains(event.target)) setOpen(false);
        };
        document.addEventListener('pointerdown', handlePointer);
        return () => document.removeEventListener('pointerdown', handlePointer);
    }, [open]);

    useEffect(() => {
        if (open && activeOption) {
            listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
        }
    }, [open, activeIndex, query]);

    const close = () => {
        setOpen(false);
        triggerRef.current?.focus();
    };
    const select = (code) => {
        onChange(code);
        close();
    };

    return <div className="wap-legacy-phone-country" ref={rootRef}
        onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}>
        <button ref={triggerRef} type="button" className="wap-legacy-phone-country-trigger"
            aria-label={`${__('Phone country', 'wappointment')}: ${selected.name} +${selected.callingCode}`}
            aria-expanded={open} aria-controls={open ? `${id}-phone-country-picker` : undefined}
            onClick={() => {
                if (open) close();
                else {
                    setQuery('');
                    setActiveIndex(0);
                    setOpen(true);
                }
            }}>
            <span aria-hidden="true">{flag(country)} +{selected.callingCode} &#9662;</span>
        </button>
        {open && <div id={`${id}-phone-country-picker`} className="wap-legacy-phone-country-picker">
            <label htmlFor={`${id}-phone-country-search`}>{__('Search countries', 'wappointment')}</label>
            <input ref={searchRef} id={`${id}-phone-country-search`} type="text" role="combobox"
                autoComplete="off" value={query} aria-expanded="true" aria-controls={listId}
                aria-autocomplete="list" aria-activedescendant={activeOption ? `${listId}-${activeIndex}` : undefined}
                placeholder={__('Search country or prefix', 'wappointment')}
                onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
                onKeyDown={(event) => {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                        event.preventDefault();
                        setActiveIndex((index) => Math.max(0, Math.min(options.length - 1,
                            index + (event.key === 'ArrowDown' ? 1 : -1))));
                    } else if (event.key === 'Enter') {
                        event.preventDefault();
                        if (activeOption) select(activeOption.code);
                    } else if (event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();
                        close();
                    }
                }} />
            <ul id={listId} ref={listRef} role="listbox" aria-label={__('Available countries', 'wappointment')}>
                {options.map((option, index) => <li id={`${listId}-${index}`} key={option.code} role="option"
                    aria-selected={index === activeIndex} onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setActiveIndex(index)} onClick={() => select(option.code)}>
                    <span aria-hidden="true">{flag(option.code)} </span>{option.name} (+{option.callingCode})
                    {option.code === country && <span aria-hidden="true"> &#10003;</span>}
                </li>)}
            </ul>
            {!options.length && <p role="status">{__('No countries found.', 'wappointment')}</p>}
        </div>}
    </div>;
}
