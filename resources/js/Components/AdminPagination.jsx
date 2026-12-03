import { Link } from '@inertiajs/react';

export default function AdminPagination({ paginator }) {
    if (!paginator || !Array.isArray(paginator.links) || paginator.last_page <= 1) {
        return null;
    }

    return (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-xs text-muted">
                Showing <span className="font-medium text-ink">{paginator.from ?? 0}</span>–
                <span className="font-medium text-ink">{paginator.to ?? 0}</span> of{' '}
                <span className="font-medium text-ink">{paginator.total ?? 0}</span>
            </p>

            <nav className="flex flex-wrap items-center gap-1" aria-label="Pagination">
                {paginator.links.map((link, index) => {
                    const label = link.label
                        .replace(/&laquo;/g, '«')
                        .replace(/&raquo;/g, '»');

                    if (!link.url) {
                        return (
                            <span
                                key={`${index}-${label}`}
                                className="inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-line px-2.5 text-xs text-muted/60"
                            >
                                {label}
                            </span>
                        );
                    }

                    return (
                        <Link
                            key={`${index}-${label}`}
                            href={link.url}
                            preserveScroll
                            preserveState
                            className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2.5 text-xs font-medium transition-colors ${
                                link.active
                                    ? 'border-ink bg-ink text-white'
                                    : 'border-line-strong bg-surface text-ink hover:border-ink'
                            }`}
                        >
                            {label}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
