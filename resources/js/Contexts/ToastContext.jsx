import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const MAX_TOASTS = 4;
const DEFAULT_DURATION = 3500;
const MAX_SEEN_FLASHES = 50;

// Module-level so layout remounts and Inertia history restores cannot replay a flash.
const seenFlashIds = new Set();

function markFlashSeen(key) {
    if (seenFlashIds.has(key)) {
        return false;
    }

    seenFlashIds.add(key);

    if (seenFlashIds.size > MAX_SEEN_FLASHES) {
        seenFlashIds.delete(seenFlashIds.values().next().value);
    }

    return true;
}

const ToastContext = createContext({
    toast: () => null,
    dismiss: () => {},
});

const ToastStateContext = createContext([]);

const FLASH_TYPES = [
    ['success', 'BERHASIL'],
    ['error', 'ERROR'],
    ['warning', 'PERINGATAN'],
    ['info', 'INFORMASI'],
];

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const counterRef = useRef(0);

    const dismiss = useCallback((id) => {
        setToasts((previous) => previous.filter((item) => item.id !== id));
    }, []);

    const toast = useCallback((input, options = {}) => {
        const payload = typeof input === 'string' ? { message: input, ...options } : { ...input };
        const message = typeof payload.message === 'string' ? payload.message.trim() : '';

        if (!message) {
            return null;
        }

        const duration = Number.isFinite(payload.duration)
            ? Math.max(Number(payload.duration), 1500)
            : DEFAULT_DURATION;
        const id = `kalda-toast-${Date.now()}-${counterRef.current}`;
        counterRef.current += 1;

        setToasts((previous) => [
            ...previous.slice(-(MAX_TOASTS - 1)),
            {
                id,
                type: payload.type || 'info',
                title: payload.title || '',
                message,
                duration,
            },
        ]);

        return id;
    }, []);

    useEffect(() => {
        const handleToastEvent = (event) => {
            const detail = event?.detail;

            if (typeof detail === 'string') {
                toast(detail);

                return;
            }

            if (detail && typeof detail === 'object') {
                toast(detail);
            }
        };

        window.addEventListener('kalda:toast', handleToastEvent);

        return () => window.removeEventListener('kalda:toast', handleToastEvent);
    }, [toast]);

    const actions = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

    return (
        <ToastContext.Provider value={actions}>
            <ToastStateContext.Provider value={toasts}>{children}</ToastStateContext.Provider>
        </ToastContext.Provider>
    );
}

export function useToast() {
    return useContext(ToastContext);
}

export function useToastState() {
    return useContext(ToastStateContext);
}

export function dispatchToast(detail) {
    if (typeof window === 'undefined') {
        return;
    }

    window.dispatchEvent(new CustomEvent('kalda:toast', { detail }));
}

/**
 * Surface Laravel Inertia flash messages as toasts exactly once per response.
 */
export function useFlashToasts(flash) {
    const { toast } = useToast();

    useEffect(() => {
        if (!flash) {
            return;
        }

        const entries = FLASH_TYPES.filter(
            ([type]) => typeof flash[type] === 'string' && flash[type].trim() !== '',
        );

        if (!entries.length) {
            return;
        }

        const key = flash.id || entries.map(([type]) => `${type}:${flash[type]}`).join('|');

        if (!markFlashSeen(key)) {
            return;
        }

        entries.forEach(([type, title]) => {
            toast({
                type,
                title,
                message: flash[type],
            });
        });
    }, [flash, toast]);
}
