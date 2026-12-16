import { router } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatIdr } from '../utils/formatIdr';
import StudioAssetImage from './StudioAssetImage';

const QUICK_TAGS = ['RUNNER', 'JACKET', 'DENIM', 'TEE'];

export default function SearchOverlay({ open, onClose, sneakers = [], looks = [] }) {
    const [query, setQuery] = useState('');
    const inputRef = useRef(null);

    useEffect(() => {
        if (!open) {
            setQuery('');
            return undefined;
        }

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const focusTimer = setTimeout(() => {
            inputRef.current?.focus();
        }, 60);

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            clearTimeout(focusTimer);
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, onClose]);

    const normalized = query.trim().toLowerCase();

    const matchedSneakers = useMemo(() => {
        if (!normalized) {
            return [];
        }

        return sneakers
            .map((sneaker, index) => ({ sneaker, originalIndex: index }))
            .filter(({ sneaker }) => {
                const haystack = [
                    sneaker.name,
                    sneaker.code,
                    sneaker.sku,
                    sneaker.eyebrow,
                    sneaker.category,
                    sneaker.description,
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();

                return haystack.includes(normalized);
            });
    }, [sneakers, normalized]);

    const matchedLookEntries = useMemo(() => {
        if (!normalized) {
            return [];
        }

        const entries = [];

        looks.forEach((look, lookIndex) => {
            const lookText = [look.title, look.code, look.subtitle]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            if (lookText.includes(normalized)) {
                entries.push({
                    key: `look-${look.id}`,
                    type: 'look',
                    lookIndex,
                    look,
                    product: null,
                });
            }

            (look.items ?? []).forEach((lookItem) => {
                const product = lookItem.product;
                if (!product) {
                    return;
                }

                const pieceText = [
                    product.name,
                    product.category,
                    product.eyebrow,
                    product.sku,
                    product.description,
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();

                if (pieceText.includes(normalized)) {
                    entries.push({
                        key: `piece-${look.id}-${lookItem.id}`,
                        type: 'piece',
                        lookIndex,
                        look,
                        product,
                    });
                }
            });
        });

        return entries;
    }, [looks, normalized]);

    const hasResults = matchedSneakers.length > 0 || matchedLookEntries.length > 0;

    const handleSelectSneaker = (entry) => {
        onClose();
        if (entry?.sneaker?.slug) {
            router.visit(`/products/${entry.sneaker.slug}`);
            return;
        }
        window.dispatchEvent(
            new CustomEvent('kalda:select-sneaker', {
                detail: { index: entry.originalIndex, id: entry.sneaker.id },
            }),
        );
        document.getElementById('sneakers')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const handleSelectLookEntry = (entry) => {
        onClose();
        if (entry.type === 'piece' && entry.product?.slug) {
            router.visit(`/products/${entry.product.slug}`);
            return;
        }
        window.dispatchEvent(
            new CustomEvent('kalda:select-look', {
                detail: {
                    lookIndex: entry.lookIndex,
                    lookId: entry.look.id,
                    productId: entry.product?.id ?? null,
                },
            }),
        );
        document.getElementById('lookbook')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    return (
        <div
            className={`fixed inset-0 z-50 transition-opacity duration-300 ${open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
                }`}
            role="dialog"
            aria-modal="true"
            aria-label="Instant Archive Search"
            aria-hidden={!open}
        >
            <div
                className="fixed inset-0 bg-black/40 transition-opacity duration-300"
                onClick={onClose}
            />

            <div
                className={`relative z-10 max-h-[85vh] w-full overflow-y-auto rounded-none border-b border-black/15 bg-[#F8F8F6] text-[#111111] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${open ? 'translate-y-0' : '-translate-y-full'
                    }`}
            >
                <div className="mx-auto w-full max-w-[1440px] px-6 py-6 md:px-12 md:py-8">
                    <div className="flex items-end gap-4 border-b border-black/40 transition-colors focus-within:border-black">
                        <input
                            ref={inputRef}
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="SEARCH ARCHIVE, SNEAKERS, OR PIECES..."
                            aria-label="Search archive, sneakers, or pieces"
                            className="w-full rounded-none bg-transparent px-0 py-3 text-base uppercase tracking-wider text-[#111111] placeholder:text-black/35 focus:outline-none sm:text-lg"
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => {
                                    setQuery('');
                                    inputRef.current?.focus();
                                }}
                                className="shrink-0 cursor-pointer rounded-none py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-black/55 transition-colors hover:text-[#111111]"
                            >
                                CLEAR
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close search overlay"
                            className="shrink-0 cursor-pointer rounded-none py-3 font-mono text-[11px] uppercase tracking-[0.18em] text-[#111111] transition-opacity hover:opacity-60"
                        >
                            ESC / CLOSE [✕]
                        </button>
                    </div>

                    {!normalized ? (
                        <div className="pt-6">
                            <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-black/50">
                                QUICK FILTER TAGS
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {QUICK_TAGS.map((tag) => (
                                    <button
                                        key={tag}
                                        type="button"
                                        onClick={() => {
                                            setQuery(tag);
                                            inputRef.current?.focus();
                                        }}
                                        className="cursor-pointer rounded-none border border-black/25 bg-[#E8E6DF]/70 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#111111] transition-colors hover:border-black hover:bg-[#111111] hover:text-[#F8F8F6]"
                                    >
                                        {tag}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : !hasResults ? (
                        <div className="flex flex-col items-start justify-between gap-4 py-12 sm:flex-row sm:items-center">
                            <p className="font-mono text-xs uppercase tracking-[0.18em] text-black/60">
                                NO ARCHIVE ITEMS MATCH YOUR QUERY.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setQuery('');
                                    inputRef.current?.focus();
                                }}
                                className="cursor-pointer rounded-none border border-black/25 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#111111] transition-colors hover:border-black hover:bg-[#E8E6DF]"
                            >
                                RESET QUERY
                            </button>
                        </div>
                    ) : (
                        <div className="mt-6 grid grid-cols-1 divide-y divide-black/15 border border-black/15 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
                            <div className="p-5 lg:col-span-6">
                                <div className="mb-4 flex items-center justify-between border-b border-black/15 pb-3">
                                    <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-black/60">
                                        FOOTWEAR ARCHIVE ({matchedSneakers.length})
                                    </h3>
                                </div>

                                {matchedSneakers.length === 0 ? (
                                    <p className="py-6 font-mono text-[11px] uppercase tracking-[0.16em] text-black/40">
                                        NO MATCHING FOOTWEAR
                                    </p>
                                ) : (
                                    <ul className="divide-y divide-black/10">
                                        {matchedSneakers.map((entry) => (
                                            <li key={entry.sneaker.id}>
                                                <button
                                                    type="button"
                                                    onClick={() => handleSelectSneaker(entry)}
                                                    className="flex w-full cursor-pointer items-center gap-4 py-3 text-left transition-colors hover:bg-[#E8E6DF]/75 px-2"
                                                >
                                                    <div className="flex h-16 w-16 shrink-0 items-center justify-center border border-black/15 bg-[#E8E6DF]">
                                                        <StudioAssetImage
                                                            src={entry.sneaker.primary_image}
                                                            alt={entry.sneaker.name}
                                                            className="h-full w-full p-1"
                                                        />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        {entry.sneaker.eyebrow && (
                                                            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-black/45">
                                                                {entry.sneaker.eyebrow}
                                                            </p>
                                                        )}
                                                        <p className="truncate text-xs font-semibold uppercase tracking-[0.08em] text-[#111111]">
                                                            {entry.sneaker.name}
                                                        </p>
                                                        <p className="mt-1 font-mono text-xs text-black/80">
                                                            {formatIdr(entry.sneaker.price_idr)}
                                                        </p>
                                                    </div>
                                                    <span className="font-mono text-xs text-black/50">→</span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            <div className="p-5 lg:col-span-6">
                                <div className="mb-4 flex items-center justify-between border-b border-black/15 pb-3">
                                    <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-black/60">
                                        LOOKBOOK &amp; PIECES ({matchedLookEntries.length})
                                    </h3>
                                </div>

                                {matchedLookEntries.length === 0 ? (
                                    <p className="py-6 font-mono text-[11px] uppercase tracking-[0.16em] text-black/40">
                                        NO MATCHING LOOKS OR PIECES
                                    </p>
                                ) : (
                                    <ul className="divide-y divide-black/10">
                                        {matchedLookEntries.map((entry) => {
                                            const thumbSrc =
                                                entry.type === 'piece'
                                                    ? entry.product?.primary_image
                                                    : entry.look.hero_image;
                                            const title =
                                                entry.type === 'piece'
                                                    ? entry.product?.name
                                                    : `LOOK ${entry.look.code} — ${entry.look.title}`;
                                            const categoryLabel =
                                                entry.type === 'piece'
                                                    ? `${entry.product?.category ?? entry.product?.eyebrow ?? 'PIECE'} • LOOK ${entry.look.code}`
                                                    : `EDITORIAL LOOK ${entry.look.code}`;

                                            return (
                                                <li key={entry.key}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSelectLookEntry(entry)}
                                                        className="flex w-full cursor-pointer items-center gap-4 px-2 py-3 text-left transition-colors hover:bg-[#E8E6DF]/75"
                                                    >
                                                        <div className="flex h-16 w-14 shrink-0 items-center justify-center border border-black/15 bg-[#E8E6DF]">
                                                            <StudioAssetImage
                                                                src={thumbSrc}
                                                                alt={title}
                                                                className="h-full w-full p-1"
                                                            />
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-black/45">
                                                                {categoryLabel}
                                                            </p>
                                                            <p className="truncate text-xs font-semibold uppercase tracking-[0.08em] text-[#111111]">
                                                                {title}
                                                            </p>
                                                            {entry.type === 'piece' && entry.product?.price_idr != null && (
                                                                <p className="mt-1 font-mono text-xs text-black/80">
                                                                    {formatIdr(entry.product.price_idr)}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <span className="font-mono text-xs text-black/50">→</span>
                                                    </button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
