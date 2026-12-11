import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToast, useToastState } from '../Contexts/ToastContext';

const VARIANTS = {
    success: { accent: '#5C6B52', defaultTitle: 'BERHASIL', Icon: CheckCircle2 },
    error: { accent: '#DC2626', defaultTitle: 'ERROR', Icon: AlertCircle },
    warning: { accent: '#D97706', defaultTitle: 'PERINGATAN', Icon: AlertTriangle },
    info: { accent: '#A3A19C', defaultTitle: 'INFORMASI', Icon: Info },
};

function ToastCard({ item, onDismiss }) {
    const variant = VARIANTS[item.type] ?? VARIANTS.info;
    const Icon = variant.Icon;
    const [visible, setVisible] = useState(false);
    const [leaving, setLeaving] = useState(false);

    useEffect(() => {
        const frame = window.requestAnimationFrame(() => setVisible(true));

        return () => window.cancelAnimationFrame(frame);
    }, []);

    useEffect(() => {
        const timer = window.setTimeout(() => setLeaving(true), item.duration);

        return () => window.clearTimeout(timer);
    }, [item.duration]);

    useEffect(() => {
        if (!leaving) {
            return undefined;
        }

        const timer = window.setTimeout(() => onDismiss(item.id), 220);

        return () => window.clearTimeout(timer);
    }, [leaving, onDismiss, item.id]);

    return (
        <div
            role={item.type === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto relative overflow-hidden rounded-md border border-white/15 bg-[#111111] text-[#F5F5F4] shadow-xl transition-all duration-200 ease-out ${
                visible && !leaving ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
            }`}
        >
            <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-[3px]"
                style={{ backgroundColor: variant.accent }}
            />

            <div className="flex items-start gap-3 py-3.5 pl-4 pr-10">
                <Icon
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: variant.accent }}
                    strokeWidth={1.8}
                />
                <div className="min-w-0 flex-1 space-y-1">
                    <p
                        className="font-mono text-[10px] uppercase tracking-[0.2em]"
                        style={{ color: variant.accent }}
                    >
                        {item.title || variant.defaultTitle}
                    </p>
                    <p className="text-sm leading-relaxed text-[#F5F5F4]">{item.message}</p>
                </div>
            </div>

            <button
                type="button"
                onClick={() => setLeaving(true)}
                aria-label="Tutup notifikasi"
                className="absolute right-2.5 top-2.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-[#F5F5F4]/50 transition-colors hover:bg-white/10 hover:text-[#F5F5F4]"
            >
                <X className="h-3.5 w-3.5" strokeWidth={1.8} />
            </button>

            <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 h-[2px] w-full origin-left"
                style={{
                    backgroundColor: variant.accent,
                    animation: `kalda-toast-progress ${item.duration}ms linear forwards`,
                }}
            />
        </div>
    );
}

export default function ToastContainer() {
    const toasts = useToastState();
    const { dismiss } = useToast();

    if (!toasts.length) {
        return null;
    }

    return (
        <div
            className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[calc(100vw-2.5rem)] max-w-sm flex-col gap-2.5"
            aria-live="polite"
            aria-atomic="false"
        >
            {toasts.map((item) => (
                <ToastCard key={item.id} item={item} onDismiss={dismiss} />
            ))}
        </div>
    );
}
