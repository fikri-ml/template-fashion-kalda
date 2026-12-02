import { router } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useBagDrawer } from '../Layouts/StorefrontLayout';
import { formatIdr } from '../utils/formatIdr';
import ProductImage from './ProductImage';

export default function LookbookSection({ looks = [] }) {
    const { openBag } = useBagDrawer();
    const [activeIndex, setActiveIndex] = useState(0);
    const [viewMode, setViewMode] = useState('lineup'); // 'lineup' | 'single'
    const [highlightedProductId, setHighlightedProductId] = useState(null);
    const [selectedVariants, setSelectedVariants] = useState({});
    const [submittingOutfit, setSubmittingOutfit] = useState(false);
    const [submittingItemId, setSubmittingItemId] = useState(null);

    if (!looks.length) {
        return null;
    }

    const totalLooks = looks.length;
    const activeLook = looks[activeIndex] ?? looks[0];
    const items = activeLook?.items ?? [];

    const getChosenVariant = (lookItem) => {
        const product = lookItem.product;
        if (!product) {
            return null;
        }
        const variants = product.variants ?? [];
        const chosenId = selectedVariants[product.id];
        if (chosenId) {
            const found = variants.find((v) => v.id === Number(chosenId));
            if (found) {
                return found;
            }
        }
        if (lookItem.default_variant && lookItem.default_variant.stock > 0) {
            return lookItem.default_variant;
        }
        return variants.find((v) => v.is_available && v.stock > 0) ?? variants[0] ?? null;
    };

    const outfitTotalIdr = useMemo(() => {
        return items.reduce((sum, lookItem) => {
            const product = lookItem.product;
            if (!product) {
                return sum;
            }
            const variant = getChosenVariant(lookItem);
            const price = variant?.price_override_idr ?? product.price_idr;
            return sum + Number(price || 0);
        }, 0);
    }, [items, selectedVariants]);

    const goToLook = (index) => {
        const clamped = (index + totalLooks) % totalLooks;
        setActiveIndex(clamped);
        setHighlightedProductId(null);
    };

    const handleSelectLookCard = (index) => {
        if (index === activeIndex) {
            setViewMode('single');
            setHighlightedProductId(null);
        } else {
            goToLook(index);
        }
    };

    const handleAddSingleItem = (lookItem) => {
        const variant = getChosenVariant(lookItem);
        if (!variant || variant.stock <= 0 || !variant.is_available) {
            return;
        }

        setSubmittingItemId(lookItem.id);
        router.post(
            '/bag/items',
            { product_variant_id: variant.id, quantity: 1 },
            {
                preserveScroll: true,
                onSuccess: () => openBag(),
                onFinish: () => setSubmittingItemId(null),
            },
        );
    };

    const handleAddOutfit = () => {
        if (!activeLook) {
            return;
        }

        const variantMap = {};
        items.forEach((lookItem) => {
            const product = lookItem.product;
            const variant = getChosenVariant(lookItem);
            if (product && variant) {
                variantMap[product.id] = variant.id;
            }
        });

        setSubmittingOutfit(true);
        router.post(
            `/bag/look/${activeLook.id}`,
            { variants: variantMap },
            {
                preserveScroll: true,
                onSuccess: () => openBag(),
                onFinish: () => setSubmittingOutfit(false),
            },
        );
    };

    return (
        <section id="lookbook" className="overflow-x-clip border-b border-[#E5E5E5] bg-[#F5F5F4]">
            <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-[1fr_380px]">
                {/* Left Editorial Stage */}
                <div className="relative flex flex-col justify-between bg-[#F5F5F4] px-6 py-8 md:px-10 md:py-10 min-h-[640px] lg:min-h-[720px] overflow-x-clip">
                    {viewMode === 'lineup' ? (
                        <>
                            {/* Lineup Header */}
                            <div className="flex flex-wrap items-end justify-between gap-4">
                                <div>
                                    <h1 className="font-[family-name:var(--font-display)] text-4xl md:text-5xl font-semibold tracking-tight text-[#111111]">
                                        Try the Look.
                                    </h1>
                                    <p className="mt-1.5 text-xs text-[#7A7873]">
                                        Six looks, styled head to toe. Tap a look to shop the pieces.
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => goToLook(activeIndex - 1)}
                                        aria-label="Previous look"
                                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DCDAD5] bg-[#FFFFFF] text-[#111111] transition-colors hover:border-[#111111]"
                                    >
                                        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => goToLook(activeIndex + 1)}
                                        aria-label="Next look"
                                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DCDAD5] bg-[#FFFFFF] text-[#111111] transition-colors hover:border-[#111111]"
                                    >
                                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    </button>
                                </div>
                            </div>

                            {/* Orbital 6-Look Cutout Carousel Stage */}
                            <div className="relative my-4 -mx-6 md:-mx-10 h-[440px] sm:h-[480px] overflow-hidden select-none">
                                {looks.map((look, index) => {
                                    let delta = index - activeIndex;
                                    if (delta > totalLooks / 2) {
                                        delta -= totalLooks;
                                    }
                                    if (delta < -totalLooks / 2) {
                                        delta += totalLooks;
                                    }

                                    const absDelta = Math.abs(delta);
                                    const isActive = delta === 0;
                                    const stepAngleDeg = 34;
                                    const angleRad = ((delta * stepAngleDeg) * Math.PI) / 180;
                                    const rx = 470;
                                    const centerOffsetX = 28;

                                    const x = centerOffsetX + Math.sin(angleRad) * rx;
                                    const y = (1 - Math.cos(angleRad)) * -42;

                                    const scale =
                                        delta === 0
                                            ? 1.02
                                            : absDelta === 1
                                              ? 0.82
                                              : absDelta === 2
                                                ? 0.64
                                                : 0.45;
                                    const opacity =
                                        delta === 0
                                            ? 1
                                            : absDelta === 1
                                              ? 0.82
                                              : absDelta === 2
                                                ? 0.5
                                                : 0;
                                    const blurPx =
                                        delta === 0
                                            ? 0
                                            : absDelta === 1
                                              ? 0.8
                                              : absDelta === 2
                                                ? 2.0
                                                : 3.0;
                                    const zIndex =
                                        delta === 0
                                            ? 50
                                            : absDelta === 1
                                              ? 30
                                              : absDelta === 2
                                                ? 15
                                                : 5;

                                    return (
                                        <button
                                            key={look.id}
                                            type="button"
                                            disabled={absDelta > 2}
                                            onClick={() => handleSelectLookCard(index)}
                                            aria-label={`Look ${look.code} — ${look.title}`}
                                            style={{
                                                transform: `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
                                                opacity,
                                                filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
                                                zIndex,
                                                pointerEvents: absDelta > 2 ? 'none' : 'auto',
                                                transition:
                                                    'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease, filter 420ms ease',
                                            }}
                                            className="group absolute left-1/2 top-1/2 w-56 sm:w-64 md:w-72 focus:outline-none"
                                        >
                                            <div className="relative aspect-[2/3] w-full bg-transparent flex flex-col items-center justify-end">
                                                <img
                                                    src={look.hero_image}
                                                    alt={`Look ${look.code} ${look.title}`}
                                                    className="relative z-10 h-full w-full object-contain"
                                                />
                                                <div
                                                    aria-hidden="true"
                                                    className={`pointer-events-none mx-auto -mt-7 rounded-full transition-all duration-300 ${
                                                        isActive
                                                            ? 'h-4 w-[56%] bg-[#111111]/20 blur-md'
                                                            : 'h-3 w-[48%] bg-[#111111]/12 blur-[6px]'
                                                    }`}
                                                />

                                                {isActive && (
                                                    <span className="absolute right-3 top-1/2 z-20 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full border border-[#DCDAD5] bg-[#FFFFFF]/90 text-[10px] font-medium uppercase tracking-[0.14em] text-[#111111] transition-transform group-hover:scale-105">
                                                        View
                                                    </span>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Bottom Numbered Navigation */}
                            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E5E5] pt-4">
                                <div className="flex items-center gap-1.5 sm:gap-2">
                                    {looks.map((look, index) => {
                                        const isActive = index === activeIndex;
                                        return (
                                            <button
                                                key={look.id}
                                                type="button"
                                                onClick={() => goToLook(index)}
                                                className={`px-2 py-1 text-xs font-medium tracking-wider transition-colors ${
                                                    isActive
                                                        ? 'border-b border-[#111111] text-[#111111]'
                                                        : 'text-[#7A7873] hover:text-[#111111]'
                                                }`}
                                            >
                                                {look.code}
                                            </button>
                                        );
                                    })}
                                    <span className="ml-3 text-xs text-[#7A7873]">
                                        {activeLook.title}
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setViewMode('single')}
                                    className="text-xs font-medium uppercase tracking-[0.12em] text-[#111111] hover:underline"
                                >
                                    Inspect Look {activeLook.code} →
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            {/* Single Look Mode Header */}
                            <div className="flex items-start justify-between gap-4">
                                <div>
                                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#7A7873]">
                                        LOOK {activeLook.code}
                                    </p>
                                    <h2 className="mt-0.5 font-[family-name:var(--font-display)] text-3xl md:text-4xl font-semibold tracking-tight text-[#111111]">
                                        {activeLook.title}
                                    </h2>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setViewMode('lineup');
                                        setHighlightedProductId(null);
                                    }}
                                    aria-label="Close single look view"
                                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DCDAD5] bg-[#FFFFFF] text-[#111111] transition-colors hover:border-[#111111]"
                                >
                                    <X className="h-4 w-4" strokeWidth={1.5} />
                                </button>
                            </div>

                            {/* Single Look Interactive Hotspot Stage */}
                            <div className="relative my-4 flex flex-1 items-center justify-center">
                                <div className="relative aspect-[2/3] w-full max-w-[360px] bg-transparent">
                                    <img
                                        src={activeLook.hero_image}
                                        alt={`Look ${activeLook.code} ${activeLook.title}`}
                                        className="relative z-10 h-full w-full object-contain"
                                    />
                                    <div
                                        aria-hidden="true"
                                        className="pointer-events-none mx-auto -mt-8 h-4 w-[58%] rounded-full bg-[#111111]/20 blur-md"
                                    />

                                    {items.map((lookItem) => {
                                        const isHighlighted = highlightedProductId === lookItem.product_id;
                                        const chosenVariant = getChosenVariant(lookItem);
                                        const price = chosenVariant?.price_override_idr ?? lookItem.product?.price_idr ?? 0;

                                        return (
                                            <div
                                                key={lookItem.id}
                                                style={{
                                                    left: `${lookItem.pin_x}%`,
                                                    top: `${lookItem.pin_y}%`,
                                                }}
                                                className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setHighlightedProductId(
                                                            isHighlighted ? null : lookItem.product_id,
                                                        )
                                                    }
                                                    aria-label={`Highlight ${lookItem.product?.name ?? 'piece'}`}
                                                    className={`flex h-6 w-6 items-center justify-center rounded-full border transition-transform ${
                                                        isHighlighted
                                                            ? 'scale-125 border-[#111111] bg-[#111111]'
                                                            : 'border-[#111111]/40 bg-[#FFFFFF]/90 hover:scale-110'
                                                    }`}
                                                >
                                                    <span
                                                        className={`h-2 w-2 rounded-full ${
                                                            isHighlighted ? 'bg-[#FFFFFF]' : 'bg-[#111111]'
                                                        }`}
                                                    />
                                                </button>

                                                {isHighlighted && lookItem.product && (
                                                    <div className="pointer-events-none absolute left-8 top-1/2 -translate-y-1/2 whitespace-nowrap border border-[#111111] bg-[#FFFFFF] px-2.5 py-1.5 text-left">
                                                        <p className="text-[10px] font-medium uppercase tracking-wider text-[#111111]">
                                                            {lookItem.product.name}
                                                        </p>
                                                        <p className="text-[10px] text-[#7A7873]">
                                                            {formatIdr(price)}
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Single Look Footer Caption */}
                            <div className="flex items-center justify-between border-t border-[#E5E5E5] pt-4">
                                <button
                                    type="button"
                                    onClick={() => goToLook(activeIndex - 1)}
                                    className="text-xs uppercase tracking-[0.12em] text-[#7A7873] hover:text-[#111111]"
                                >
                                    ← Prev
                                </button>
                                <p className="text-[10px] uppercase tracking-[0.2em] text-[#7A7873]">
                                    TAP A DOT TO SHOP THE PIECE
                                </p>
                                <button
                                    type="button"
                                    onClick={() => goToLook(activeIndex + 1)}
                                    className="text-xs uppercase tracking-[0.12em] text-[#7A7873] hover:text-[#111111]"
                                >
                                    Next →
                                </button>
                            </div>
                        </>
                    )}
                </div>

                {/* Right Panel: In This Look */}
                <aside className="flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-[#E5E5E5] bg-[#FFFFFF]">
                    <div>
                        <div className="flex items-center justify-between border-b border-[#E5E5E5] px-6 py-5">
                            <h2 className="text-sm font-medium text-[#111111]">In this look</h2>
                            <span className="text-[10px] uppercase tracking-[0.16em] text-[#7A7873]">
                                {items.length} PIECES
                            </span>
                        </div>

                        <div className="divide-y divide-[#E5E5E5]">
                            {items.map((lookItem) => {
                                const product = lookItem.product;
                                if (!product) {
                                    return null;
                                }

                                const variants = product.variants ?? [];
                                const chosenVariant = getChosenVariant(lookItem);
                                const isHighlighted = highlightedProductId === product.id;
                                const isBusy = submittingItemId === lookItem.id;
                                const canAdd = chosenVariant && chosenVariant.is_available && chosenVariant.stock > 0;

                                return (
                                    <div
                                        key={lookItem.id}
                                        onMouseEnter={() => setHighlightedProductId(product.id)}
                                        onMouseLeave={() => setHighlightedProductId(null)}
                                        className={`flex gap-4 px-6 py-4 transition-colors ${
                                            isHighlighted ? 'bg-[#F5F5F4]' : 'bg-[#FFFFFF]'
                                        }`}
                                    >
                                        <div className="h-20 w-16 shrink-0 border border-[#E5E5E5] bg-[#EFEFED] flex items-center justify-center overflow-hidden">
                                            <ProductImage
                                                src={product.primary_image}
                                                alt={product.name}
                                                className="h-full w-full object-contain p-1"
                                            />
                                        </div>

                                        <div className="flex flex-1 flex-col justify-between min-w-0">
                                            <div>
                                                <p className="text-[10px] uppercase tracking-[0.14em] text-[#7A7873]">
                                                    {product.eyebrow}
                                                </p>
                                                <h3 className="mt-0.5 truncate text-xs font-medium uppercase tracking-wide text-[#111111]">
                                                    {product.name}
                                                </h3>
                                                <p className="mt-1 text-xs font-medium text-[#111111]">
                                                    {formatIdr(chosenVariant?.price_override_idr ?? product.price_idr)}
                                                </p>
                                            </div>

                                            <div className="mt-2.5 flex items-center justify-between gap-2">
                                                <select
                                                    aria-label={`Select size for ${product.name}`}
                                                    value={chosenVariant?.id ?? ''}
                                                    onChange={(e) =>
                                                        setSelectedVariants((prev) => ({
                                                            ...prev,
                                                            [product.id]: Number(e.target.value),
                                                        }))
                                                    }
                                                    className="border border-[#DCDAD5] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
                                                >
                                                    {variants.map((variant) => (
                                                        <option
                                                            key={variant.id}
                                                            value={variant.id}
                                                            disabled={!variant.is_available || variant.stock <= 0}
                                                        >
                                                            {variant.size_label}
                                                            {variant.stock <= 0 ? ' (Out)' : ''}
                                                        </option>
                                                    ))}
                                                </select>

                                                <button
                                                    type="button"
                                                    disabled={!canAdd || isBusy}
                                                    onClick={() => handleAddSingleItem(lookItem)}
                                                    className="inline-flex items-center gap-1 border border-[#DCDAD5] px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-[#111111] transition-colors hover:border-[#111111] hover:bg-[#111111] hover:text-[#FFFFFF] disabled:opacity-40"
                                                >
                                                    <Plus className="h-3 w-3" strokeWidth={1.5} />
                                                    <span>Add</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Complete the Look Footer */}
                    <div className="border-t border-[#E5E5E5] px-6 py-5 bg-[#FFFFFF]">
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-[#7A7873]">Complete the look</span>
                            <span className="font-semibold text-[#111111]">
                                {formatIdr(outfitTotalIdr)}
                            </span>
                        </div>

                        <button
                            type="button"
                            disabled={submittingOutfit || items.length === 0}
                            onClick={handleAddOutfit}
                            className="mt-3.5 flex w-full items-center justify-between bg-[#111111] px-5 py-3.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FFFFFF] transition-colors hover:bg-[#1C1C1C] disabled:opacity-50"
                        >
                            <span>{submittingOutfit ? 'Adding...' : 'Add outfit to bag'}</span>
                            <span>→</span>
                        </button>
                    </div>
                </aside>
            </div>
        </section>
    );
}
