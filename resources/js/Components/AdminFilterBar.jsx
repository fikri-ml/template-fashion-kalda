import { router } from '@inertiajs/react';
import { Search, X } from 'lucide-react';
import { useState } from 'react';

export default function AdminFilterBar({
    routeUrl,
    filters = {},
    searchPlaceholder = 'Search…',
    selects = [],
    children = null,
}) {
    const [values, setValues] = useState(() => ({ ...filters }));

    const applyFilters = (nextValues) => {
        const cleaned = {};
        Object.entries(nextValues).forEach(([key, val]) => {
            if (val !== '' && val !== null && val !== undefined && val !== 'all') {
                cleaned[key] = val;
            }
        });

        router.get(routeUrl, cleaned, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        applyFilters(values);
    };

    const handleSelectChange = (name, value) => {
        const next = { ...values, [name]: value };
        setValues(next);
        applyFilters(next);
    };

    const handleReset = () => {
        const resetValues = {};
        Object.keys(values).forEach((key) => {
            resetValues[key] = key === 'search' ? '' : 'all';
        });
        setValues(resetValues);
        applyFilters(resetValues);
    };

    const hasActiveFilters = Object.entries(values).some(
        ([key, val]) => val !== '' && val !== 'all' && val !== null && val !== undefined && (key !== 'search' || val.trim() !== '')
    );

    return (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3.5">
            <form onSubmit={handleSubmit} className="flex flex-1 flex-wrap items-center gap-2.5">
                <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                        type="search"
                        value={values.search ?? ''}
                        onChange={(e) => setValues({ ...values, search: e.target.value })}
                        placeholder={searchPlaceholder}
                        className="field-input pl-9 py-2 text-sm"
                    />
                </div>

                {selects.map((select) => (
                    <select
                        key={select.name}
                        aria-label={select.label}
                        value={values[select.name] ?? 'all'}
                        onChange={(e) => handleSelectChange(select.name, e.target.value)}
                        className="rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                    >
                        {select.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                ))}

                <button type="submit" className="btn-secondary py-2 text-sm">
                    Filter
                </button>

                {hasActiveFilters && (
                    <button
                        type="button"
                        onClick={handleReset}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-2 text-xs font-medium text-muted hover:text-ink"
                    >
                        <X className="h-3.5 w-3.5" />
                        Clear
                    </button>
                )}
            </form>

            {children}
        </div>
    );
}
