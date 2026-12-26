import React, { useEffect, useRef, useState } from 'react';
import { __ } from '@wordpress/i18n';

export default function TimezonePicker({ id, timezone, setTimezone, timezoneOptions }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [activeIndex, setActiveIndex] = useState(0);
    const rootRef = useRef(null);
    const triggerRef = useRef(null);
    const inputRef = useRef(null);
    const listRef = useRef(null);
    const options = timezoneOptions(timezone).filter((option) =>
        option.name.replace(/_/g, ' ').toLowerCase().includes(query.trim().toLowerCase().replace(/_/g, ' ')));
    const activeOption = options[activeIndex];
    const listId = `${id}-timezone-options`;

    useEffect(() => {
        if (!open) return undefined;
        inputRef.current?.focus();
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

    const select = (value) => {
        setTimezone(value);
        close();
    };

    return <div className="wap-legacy-timezone" ref={rootRef}
        onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}>
        <span>{__('Timezone:', 'wappointment')} </span>
        <button ref={triggerRef} type="button" className="wap-legacy-timezone-link"
            aria-expanded={open} aria-controls={open ? `${id}-timezone-picker` : undefined}
            onClick={() => {
                if (open) {
                    close();
                } else {
                    setQuery('');
                    setActiveIndex(0);
                    setOpen(true);
                }
            }}>{timezone}</button>
        {open && <div id={`${id}-timezone-picker`} className="wap-legacy-timezone-picker">
            <label htmlFor={`${id}-timezone-search`}>{__('Search timezones', 'wappointment')}</label>
            <input ref={inputRef} id={`${id}-timezone-search`} type="text" role="combobox"
                autoComplete="off" value={query} aria-expanded="true" aria-controls={listId}
                aria-autocomplete="list" aria-activedescendant={activeOption ? `${listId}-${activeIndex}` : undefined}
                placeholder={__('Search timezones', 'wappointment')}
                onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
                onKeyDown={(event) => {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                        event.preventDefault();
                        setActiveIndex((index) => Math.max(0, Math.min(options.length - 1,
                            index + (event.key === 'ArrowDown' ? 1 : -1))));
                    } else if (event.key === 'Enter' && activeOption) {
                        event.preventDefault();
                        select(activeOption.id);
                    } else if (event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();
                        close();
                    }
                }} />
            <ul id={listId} ref={listRef} role="listbox" aria-label={__('Available timezones', 'wappointment')}>
                {options.map((option, index) => <li id={`${listId}-${index}`} key={option.id} role="option"
                    aria-selected={index === activeIndex} onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setActiveIndex(index)} onClick={() => select(option.id)}>
                    {option.name}{option.id === timezone && <span aria-hidden="true"> &#10003;</span>}
                </li>)}
            </ul>
            {!options.length && <p role="status">{__('No timezones found.', 'wappointment')}</p>}
        </div>}
    </div>;
}
