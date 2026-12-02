import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

export default function AdminModal({ open, onClose, title, children, maxWidth = 'max-w-2xl', busy = false }) {
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        if (!open) return undefined;

        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !busy) {
                onCloseRef.current();
            }
        };

        document.addEventListener('keydown', onKeyDown);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [open, busy]);

    if (!open) return null;

    const handleBackdropClick = () => {
        if (!busy) {
            onClose();
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={title}
        >
            <div
                className="absolute inset-0 bg-[#111111]/40"
                onClick={handleBackdropClick}
                aria-hidden="true"
            />
            <div
                id="admin-modal"
                className={`relative w-full ${maxWidth} max-h-[90vh] overflow-y-auto border border-[#E5E5E5] bg-[#FFFFFF] shadow-xl`}
            >
                <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E5E5E5] bg-[#FFFFFF] px-5 py-4 sm:px-6">
                    <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold uppercase tracking-[0.08em] text-[#111111] sm:text-2xl">
                        {title}
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        className="inline-flex items-center justify-center border border-[#DCDAD5] p-1.5 text-[#7A7873] transition-colors hover:border-[#111111] hover:text-[#111111] disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label="Close modal"
                    >
                        <X className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                </div>
                <div className="px-5 py-5 sm:px-6 sm:py-6">{children}</div>
            </div>
        </div>
    );
}
