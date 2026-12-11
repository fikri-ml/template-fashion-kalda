import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

export default function AdminModal({
    open,
    onClose,
    title,
    description,
    icon,
    children,
    maxWidth = 'max-w-2xl',
    busy = false,
}) {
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
            <div className="absolute inset-0 bg-ink/35 backdrop-blur-[2px]" onClick={handleBackdropClick} aria-hidden="true" />
            <div
                id="admin-modal"
                className={`relative max-h-[90vh] w-full overflow-y-auto rounded-xl border border-line bg-surface shadow-[0_24px_60px_rgba(24,24,27,0.16)] ${maxWidth}`}
            >
                <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-surface px-5 py-4 sm:px-6">
                    <div className="flex min-w-0 items-start gap-3">
                        {icon && (
                            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                                {icon}
                            </span>
                        )}
                        <div className="min-w-0">
                            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-[-0.02em] text-ink sm:text-xl">
                                {title}
                            </h2>
                            {description && (
                                <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
                            )}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line-strong text-muted transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label="Close modal"
                    >
                        <X className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                </div>
                <div className="px-5 py-5 sm:px-6 sm:py-6">{children}</div>
            </div>
        </div>
    );
}
