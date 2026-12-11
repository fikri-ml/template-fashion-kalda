import { Link, usePage } from '@inertiajs/react';
import { useFlashToasts } from '../Contexts/ToastContext';

export default function AdminAuthShell({ children, footerNote }) {
    const { flash } = usePage().props;
    useFlashToasts(flash);

    return (
        <div className="flex min-h-screen flex-col bg-canvas text-ink">
            <header className="border-b border-line">
                <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-6 md:px-10">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-2 font-[family-name:var(--font-display)] text-xl font-semibold tracking-[-0.03em] text-ink"
                    >
                        Kalda
                        <span className="rounded-full bg-olive-soft px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] text-olive">
                            Studio
                        </span>
                    </Link>
                    <Link href="/" className="text-sm text-muted transition-colors hover:text-ink">
                        Back to store
                    </Link>
                </div>
            </header>

            <main className="flex flex-1 items-center justify-center px-6 py-12 md:py-16">
                <div className="w-full max-w-[420px]">
                    <div className="rounded-xl border border-line bg-surface p-7 shadow-[0_1px_2px_rgba(24,24,27,0.04)] sm:p-8">
                        {children}
                    </div>
                    <p className="mt-6 text-center text-xs text-muted">
                        {footerNote || 'Kalda Studio · Jakarta, Indonesia'}
                    </p>
                </div>
            </main>

            <footer className="border-t border-line">
                <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-6 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between md:px-10">
                    <span>Kalda Studio</span>
                    <span>Private workspace for the Kalda team</span>
                </div>
            </footer>
        </div>
    );
}
