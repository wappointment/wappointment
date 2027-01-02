import { useEffect, useRef } from 'react';

export default function useCalendarModal(modal, onClose, blocked) {
    const callbacks = useRef({ onClose, blocked });
    callbacks.current = { onClose, blocked };
    useEffect(() => {
        const previous = document.activeElement;
        const node = modal.current;
        node.querySelector('button')?.focus();
        const keydown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                if (!callbacks.current.blocked) callbacks.current.onClose();
            }
            if (event.key === 'Tab') {
                const focusable = Array.from(node.querySelectorAll('button, input, select, textarea'))
                    .filter((item) => !item.matches(':disabled'));
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (!first) {
                    event.preventDefault(); node.focus();
                } else if (!node.contains(document.activeElement)) {
                    event.preventDefault(); (event.shiftKey ? last : first).focus();
                } else if (event.shiftKey && (document.activeElement === first || document.activeElement === node)) {
                    event.preventDefault(); last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault(); first.focus();
                }
            }
        };
        document.addEventListener('keydown', keydown);
        return () => {
            document.removeEventListener('keydown', keydown);
            if (previous?.isConnected) previous.focus();
        };
    }, [modal]);
}
