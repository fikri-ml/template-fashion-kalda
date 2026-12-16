import { ArrowLeft, ArrowRight, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useCart } from '../Contexts/CartContext';
import { useLanguage } from '../Contexts/LanguageContext';
import { formatIdr } from '../utils/formatIdr';
import ArchiveSpecModal from './ArchiveSpecModal';
import StudioAssetImage from './StudioAssetImage';

const PANEL_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

const DEFAULT_HOTSPOT_COORDS = [
    { x: 42, y: 27 }, // Outerwear
    { x: 54, y: 36 }, // Tops
    { x: 48, y: 60 }, // Denim / Bottoms
    { x: 52, y: 88 }, // Footwear
];

function getHotspotCoords(lookItem, index) {
    const rawX = Number(lookItem?.pin_x);
    const rawY = Number(lookItem?.pin_y);
    if (Number.isFinite(rawX) && Number.isFinite(rawY) && rawX > 0 && rawY > 0) {
        return { x: rawX, y: rawY };
    }

    const meta = `${lookItem?.product?.category ?? ''} ${lookItem?.product?.eyebrow ?? ''} ${lookItem?.product?.name ?? ''}`.toLowerCase();
    if (/(outer|jacket|coat|parka|blazer|vest)/.test(meta)) {
        return DEFAULT_HOTSPOT_COORDS[0];
    }
    if (/(top|shirt|tee|knit|hoodie|sweater)/.test(meta)) {
        return DEFAULT_HOTSPOT_COORDS[1];
    }
    if (/(denim|pant|trouser|jean|bottom|cargo)/.test(meta)) {
        return DEFAULT_HOTSPOT_COORDS[2];
    }
    if (/(shoe|sneaker|footwear|runner|boot|loaf)/.test(meta)) {
        return DEFAULT_HOTSPOT_COORDS[3];
    }

    return DEFAULT_HOTSPOT_COORDS[index % DEFAULT_HOTSPOT_COORDS.length];
}

function isFootwear(product, footwearIdSet) {
    if (!product) {
        return false;
    }

    return (
        String(product.category ?? '').toLowerCase() === 'footwear' &&
        footwearIdSet?.has(Number(product.id))
    );
}

export default function LookbookSection({ looks = [], footwearIds = [] }) {
    const { addItem, addLook } = useCart();
    const { t } = useLanguage();
    const [activeIndex, setActiveIndex] = useState(0);
    const [viewMode, setViewMode] = useState('lineup'); // 'lineup' | 'single'
    const [highlightedProductId, setHighlightedProductId] = useState(null);
    const [selectedVariants, setSelectedVariants] = useState({});
    const [submittingOutfit, setSubmittingOutfit] = useState(false);
    const [submittingItemId, setSubmittingItemId] = useState(null);
    const [specModalOpen, setSpecModalOpen] = useState(false);
    const [specModalIndex, setSpecModalIndex] = useState(0);
    const dragRef = useRef({ active: false, pointerId: null, startX: 0, startY: 0, hasDragged: false });
    const suppressClickRef = useRef(false);
    const [dragOffsetPx, setDragOffsetPx] = useState(0);
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
        if (!looks.length) {
            return undefined;
        }

        const handleSelectLook = (event) => {
            const detail = event.detail ?? {};
            let nextIdx = typeof detail.lookIndex === 'number' ? detail.lookIndex : -1;
            if (detail.lookId != null) {
                const byId = looks.findIndex((l) => l.id === detail.lookId);
                if (byId >= 0) {
                    nextIdx = byId;
                }
            }
            if (nextIdx >= 0 && nextIdx < looks.length) {
                setActiveIndex(nextIdx);
                setHighlightedProductId(detail.productId ?? null);
            }
        };

        window.addEventListener('kalda:select-look', handleSelectLook);
        return () => window.removeEventListener('kalda:select-look', handleSelectLook);
    }, [looks]);

    if (!looks.length) {
        return null;
    }

    const totalLooks = looks.length;
    const activeLook = looks[activeIndex] ?? looks[0];
    const items = activeLook?.items ?? [];
    const footwearIdSet = useMemo(
        () => new Set(footwearIds.map((id) => Number(id))),
        [footwearIds],
    );
    const specProducts = useMemo(() => items.map((item) => item.product).filter(Boolean), [items]);
    const panelAnimationKey = `${activeLook?.id ?? 'look'}-${items.map((item) => item.id).join('-')}`;

    const openSpecModal = (index = 0) => {
        if (!specProducts.length) {
            return;
        }
        setSpecModalIndex(Math.max(0, Math.min(index, specProducts.length - 1)));
        setSpecModalOpen(true);
    };

    const selectFootwearInArchive = (product) => {
        if (!product) {
            return;
        }

        window.dispatchEvent(
            new CustomEvent('kalda:select-sneaker', {
                detail: {
                    id: product.id,
                    slug: product.slug,
                    name: product.name,
                    openDetail: true,
                    scroll: true,
                },
            }),
        );
    };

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
        if (suppressClickRef.current) {
            return;
        }
        if (index === activeIndex) {
            setViewMode('single');
            setHighlightedProductId(null);
        } else {
            goToLook(index);
        }
    };

    const handleStagePointerDown = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) {
            return;
        }
        dragRef.current = {
            active: true,
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            hasDragged: false,
        };
    };

    const handleStagePointerMove = (e) => {
        const drag = dragRef.current;
        if (!drag.active || drag.pointerId !== e.pointerId) {
            return;
        }

        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;

        if (!drag.hasDragged) {
            if (e.pointerType === 'touch' && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
                drag.active = false;
                setIsDragging(false);
                setDragOffsetPx(0);
                return;
            }
            if (Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy)) {
                drag.hasDragged = true;
                setIsDragging(true);
                try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                    // Ignore if pointer capture is unavailable
                }
            } else {
                return;
            }
        }

        setDragOffsetPx(Math.max(-180, Math.min(180, dx)));
    };

    const handleStagePointerEnd = (e) => {
        const drag = dragRef.current;
        if (!drag.active || drag.pointerId !== e.pointerId) {
            return;
        }

        const dx = e.clientX - drag.startX;
        const wasDragged = drag.hasDragged;
        drag.active = false;
        drag.pointerId = null;

        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            try {
                e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
                // Ignore
            }
        }

        setIsDragging(false);
        setDragOffsetPx(0);

        if (wasDragged) {
            suppressClickRef.current = true;
            setTimeout(() => {
                suppressClickRef.current = false;
            }, 80);

            if (dx <= -48) {
                goToLook(activeIndex + 1);
            } else if (dx >= 48) {
                goToLook(activeIndex - 1);
            }
        }
    };

    const handleAddSingleItem = (lookItem) => {
        const variant = getChosenVariant(lookItem);
        if (!variant || variant.stock <= 0 || !variant.is_available) {
            return;
        }

        setSubmittingItemId(lookItem.id);
        addItem(variant.id, 1, {
            onFinish: () => setSubmittingItemId(null),
        });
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
        addLook(activeLook.id, variantMap, {
            onFinish: () => setSubmittingOutfit(false),
        });
    };

    return (
        <section
            id="lookbook"
            className="scroll-mt-20 overflow-x-clip border-b border-[#E5E5E5] bg-[#F5F5F4] pt-4 md:pt-6"
        >
            <div className="grid w-full grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px]">
                {/* Left Editorial Stage */}
                <div className="relative flex flex-col justify-between bg-[#F5F5F4] py-6 md:py-8 min-h-[680px] lg:min-h-[780px] xl:min-h-[840px] overflow-x-clip">
                    {viewMode === 'lineup' ? (
                        <>
                            {/* Lineup Header */}
                            <div className="flex flex-wrap items-end justify-between gap-4 px-6 md:px-10">
                                <div>
                                    <h1 className="font-[family-name:var(--font-display)] text-4xl md:text-5xl font-semibold tracking-tight text-[#111111]">
                                        {t.lookbook.title}.
                                    </h1>
                                    <p className="mt-1.5 text-xs text-[#7A7873]">
                                        {t.lookbook.subtitle}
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
                            <div
                                onPointerDown={handleStagePointerDown}
                                onPointerMove={handleStagePointerMove}
                                onPointerUp={handleStagePointerEnd}
                                onPointerCancel={handleStagePointerEnd}
                                className={`relative mt-2 mb-0 flex-1 w-full min-h-[500px] sm:min-h-[560px] lg:min-h-[640px] xl:min-h-[680px] overflow-hidden select-none touch-pan-y ${isDragging ? 'cursor-grabbing' : 'cursor-grab'
                                    }`}
                            >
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

                                    const leftPercent =
                                        delta === 0
                                            ? 50
                                            : delta === -1
                                                ? 24
                                                : delta === 1
                                                    ? 76
                                                    : delta === -2
                                                        ? 10
                                                        : delta === 2
                                                            ? 90
                                                            : 50;
                                    const y =
                                        delta === 0
                                            ? 0
                                            : absDelta === 1
                                                ? -8
                                                : absDelta === 2
                                                    ? -18
                                                    : -28;

                                    const scale =
                                        delta === 0
                                            ? 1
                                            : absDelta === 1
                                                ? 0.82
                                                : absDelta === 2
                                                    ? 0.64
                                                    : 0.45;
                                    const opacity =
                                        delta === 0
                                            ? 1
                                            : absDelta === 1
                                                ? 0.88
                                                : absDelta === 2
                                                    ? 0.45
                                                    : 0;
                                    const blurPx =
                                        delta === 0
                                            ? 0
                                            : absDelta === 1
                                                ? 0.5
                                                : absDelta === 2
                                                    ? 1.4
                                                    : 2.8;
                                    const zIndex =
                                        delta === 0
                                            ? 50
                                            : absDelta === 1
                                                ? 30
                                                : absDelta === 2
                                                    ? 15
                                                    : 5;

                                    return (
                                        <div
                                            key={look.id}
                                            role="button"
                                            tabIndex={absDelta > 2 ? -1 : 0}
                                            aria-disabled={absDelta > 2}
                                            onClick={() => {
                                                if (absDelta <= 2) {
                                                    handleSelectLookCard(index);
                                                }
                                            }}
                                            onKeyDown={(e) => {
                                                if (absDelta <= 2 && (e.key === 'Enter' || e.key === ' ')) {
                                                    e.preventDefault();
                                                    handleSelectLookCard(index);
                                                }
                                            }}
                                            aria-label={`Look ${look.code} — ${look.title}`}
                                            style={{
                                                left: `${leftPercent}%`,
                                                transform: `translate(-50%, -50%) translate3d(${(dragOffsetPx * (isActive ? 0.85 : 0.65)).toFixed(1)}px, ${y}px, 0) scale(${scale.toFixed(3)})`,
                                                opacity,
                                                filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
                                                zIndex,
                                                pointerEvents: absDelta > 2 ? 'none' : 'auto',
                                                transition: isDragging
                                                    ? 'none'
                                                    : 'left 520ms cubic-bezier(0.22, 1, 0.36, 1), transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease, filter 420ms ease',
                                            }}
                                            className="group absolute top-1/2 h-[420px] sm:h-[480px] lg:h-[540px] xl:h-[580px] aspect-[2/3] cursor-pointer border-0 bg-transparent p-0 mix-blend-multiply focus:outline-none"
                                        >
                                            <div className="relative h-full w-full bg-transparent flex flex-col items-center justify-end">
                                                <StudioAssetImage
                                                    src={look.hero_image}
                                                    alt={`Look ${look.code} ${look.title}`}
                                                    draggable={false}
                                                    className="relative z-10 h-full w-full"
                                                />

                                                {isActive &&
                                                    items.map((lookItem, itemIndex) => {
                                                        const product = lookItem.product;
                                                        if (!product) {
                                                            return null;
                                                        }
                                                        const coords = getHotspotCoords(lookItem, itemIndex);
                                                        const isHighlighted = highlightedProductId === product.id;
                                                        const chosenVariant = getChosenVariant(lookItem);
                                                        const price = chosenVariant?.price_override_idr ?? product.price_idr ?? 0;

                                                        return (
                                                            <div
                                                                key={`lineup-hotspot-${lookItem.id}`}
                                                                style={{ left: `${coords.x}%`, top: `${coords.y}%` }}
                                                                className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
                                                                onMouseEnter={() => setHighlightedProductId(product.id)}
                                                                onMouseLeave={() => setHighlightedProductId(null)}
                                                            >
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        if (isFootwear(product, footwearIdSet)) {
                                                                            selectFootwearInArchive(product);
                                                                        } else {
                                                                            openSpecModal(itemIndex);
                                                                        }
                                                                    }}
                                                                    aria-label={`Inspect ${product.name}`}
                                                                    className="flex h-6 w-6 cursor-pointer items-center justify-center focus:outline-none"
                                                                >
                                                                    <span
                                                                        className={`w-3 h-3 rounded-full bg-black ring-4 ring-white/80 transition-transform duration-200 ${isHighlighted ? 'scale-125 ring-[#E8E6DF]' : 'hover:scale-110'
                                                                            }`}
                                                                    />
                                                                </button>

                                                                {isHighlighted && (
                                                                    <div className="pointer-events-none absolute left-7 top-1/2 z-30 -translate-y-1/2 whitespace-nowrap rounded-none border border-black bg-[#F8F8F6] px-2.5 py-1.5 text-left">
                                                                        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-black/50">
                                                                            {product.eyebrow}
                                                                        </p>
                                                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#111111]">
                                                                            {product.name}
                                                                        </p>
                                                                        <p className="font-mono text-[10px] text-[#111111]">
                                                                            {formatIdr(price)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Active Look Caption */}
                            <div
                                className="px-6 pb-4 pt-2 text-center md:px-10"
                                aria-live="polite"
                                aria-atomic="true"
                            >
                                <h2 className="font-[family-name:var(--font-display)] text-sm md:text-base font-semibold uppercase tracking-[0.22em] text-[#111111]">
                                    {activeLook.title}
                                </h2>
                                {activeLook.subtitle && (
                                    <p className="mt-1 text-xs text-[#7A7873] max-w-md mx-auto leading-relaxed">
                                        {activeLook.subtitle}
                                    </p>
                                )}
                            </div>

                            {/* Bottom Numbered Navigation */}
                            <div className="mx-6 md:mx-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E5E5] pt-3">
                                <div className="flex items-center gap-1.5 sm:gap-2">
                                    {looks.map((look, index) => {
                                        const isActive = index === activeIndex;
                                        return (
                                            <button
                                                key={look.id}
                                                type="button"
                                                onClick={() => goToLook(index)}
                                                className={`px-2 py-1 text-xs font-medium tracking-wider transition-colors ${isActive
                                                    ? 'border-b border-[#111111] text-[#111111]'
                                                    : 'text-[#7A7873] hover:text-[#111111]'
                                                    }`}
                                            >
                                                {look.code}
                                            </button>
                                        );
                                    })}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => openSpecModal(0)}
                                    className="cursor-pointer text-xs font-medium uppercase tracking-[0.12em] text-[#111111] hover:underline"
                                >
                                    {t.lookbook.inspectLook} {activeLook.code} →
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            {/* Single Look Mode Header */}
                            <div className="flex items-start justify-between gap-4 px-6 md:px-10">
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
                            <div className="relative my-4 flex flex-1 items-center justify-center px-6 md:px-10">
                                <div className="relative aspect-[2/3] w-full max-w-[360px] bg-transparent">
                                    <StudioAssetImage
                                        src={activeLook.hero_image}
                                        alt={`Look ${activeLook.code} ${activeLook.title}`}
                                        className="relative z-10 h-full w-full"
                                    />

                                    {items.map((lookItem, itemIndex) => {
                                        const coords = getHotspotCoords(lookItem, itemIndex);
                                        const isHighlighted = highlightedProductId === lookItem.product_id;
                                        const chosenVariant = getChosenVariant(lookItem);
                                        const price = chosenVariant?.price_override_idr ?? lookItem.product?.price_idr ?? 0;

                                        return (
                                            <div
                                                key={lookItem.id}
                                                style={{
                                                    left: `${coords.x}%`,
                                                    top: `${coords.y}%`,
                                                }}
                                                onMouseEnter={() => setHighlightedProductId(lookItem.product_id)}
                                                onMouseLeave={() => setHighlightedProductId(null)}
                                                className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (isFootwear(lookItem.product, footwearIdSet)) {
                                                            selectFootwearInArchive(lookItem.product);
                                                        } else {
                                                            openSpecModal(itemIndex);
                                                        }
                                                    }}
                                                    aria-label={`Inspect ${lookItem.product?.name ?? 'piece'}`}
                                                    className="flex h-6 w-6 cursor-pointer items-center justify-center focus:outline-none"
                                                >
                                                    <span
                                                        className={`w-3 h-3 rounded-full bg-black ring-4 ring-white/80 transition-transform duration-200 ${isHighlighted ? 'scale-125 ring-[#E8E6DF]' : 'hover:scale-110'
                                                            }`}
                                                    />
                                                </button>

                                                {isHighlighted && lookItem.product && (
                                                    <div className="pointer-events-none absolute left-7 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-none border border-black bg-[#F8F8F6] px-2.5 py-1.5 text-left">
                                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#111111]">
                                                            {lookItem.product.name}
                                                        </p>
                                                        <p className="font-mono text-[10px] text-black/65">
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
                            <div className="mx-6 md:mx-10 flex items-center justify-between border-t border-[#E5E5E5] pt-4">
                                <button
                                    type="button"
                                    onClick={() => goToLook(activeIndex - 1)}
                                    className="text-xs uppercase tracking-[0.12em] text-[#7A7873] hover:text-[#111111]"
                                >
                                    {t.lookbook.prev}
                                </button>
                                <p className="text-[10px] uppercase tracking-[0.2em] text-[#7A7873]">
                                    {t.lookbook.tapDotHint}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => goToLook(activeIndex + 1)}
                                    className="text-xs uppercase tracking-[0.12em] text-[#7A7873] hover:text-[#111111]"
                                >
                                    {t.lookbook.next}
                                </button>
                            </div>
                        </>
                    )}
                </div>

                {/* Right Panel: In This Look */}
                <aside className="flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-[#E5E5E5] bg-[#FFFFFF]">
                    <div>
                        <div className="flex items-center justify-between border-b border-[#E5E5E5] px-6 py-5">
                            <h2 className="text-sm font-medium text-[#111111]">{t.lookbook.inThisLook}</h2>
                            <span className="text-[10px] uppercase tracking-[0.16em] text-[#7A7873]">
                                {items.length} {t.lookbook.pieces}
                            </span>
                        </div>

                        <div className="divide-y divide-[#E5E5E5]">
                            {items.map((lookItem, itemIndex) => {
                                const product = lookItem.product;
                                if (!product) {
                                    return null;
                                }

                                const variants = product.variants ?? [];
                                const chosenVariant = getChosenVariant(lookItem);
                                const isHighlighted = highlightedProductId === product.id;
                                const isBusy = submittingItemId === lookItem.id;
                                const canAdd = chosenVariant && chosenVariant.is_available && chosenVariant.stock > 0;
                                const currentPrice = chosenVariant?.price_override_idr ?? product.price_idr;
                                const specIndex = specProducts.findIndex((specProduct) => specProduct.id === product.id);

                                return (
                                    <div
                                        key={`${panelAnimationKey}-${lookItem.id}`}
                                        onClick={() => {
                                            if (isFootwear(product, footwearIdSet)) {
                                                selectFootwearInArchive(product);
                                            } else {
                                                openSpecModal(specIndex >= 0 ? specIndex : itemIndex);
                                            }
                                        }}
                                        onMouseEnter={() => setHighlightedProductId(product.id)}
                                        onMouseLeave={() => setHighlightedProductId(null)}
                                        style={{
                                            animationDelay: `${itemIndex * 55}ms`,
                                            transitionTimingFunction: PANEL_EASE,
                                        }}
                                        className={`lookbook-panel-item group relative flex cursor-pointer gap-4 overflow-hidden px-6 py-4 transition-[background-color,transform] duration-300 motion-reduce:transform-none ${isHighlighted
                                            ? 'translate-x-px bg-[#E8E6DF]'
                                            : 'bg-[#FFFFFF] hover:translate-x-px hover:bg-[#E8E6DF]'
                                            }`}
                                    >
                                        <span
                                            aria-hidden="true"
                                            style={{ transitionTimingFunction: PANEL_EASE }}
                                            className={`absolute inset-y-2 left-0 w-px transition-opacity duration-300 motion-reduce:transition-none ${isHighlighted ? 'bg-[#111111] opacity-100' : 'opacity-0'
                                                }`}
                                        />

                                        <div
                                            style={{ transitionTimingFunction: PANEL_EASE }}
                                            className={`group/thumb h-20 w-16 shrink-0 border bg-[#EFEFED] flex items-center justify-center overflow-hidden transition-[border-color,transform] duration-300 motion-reduce:transition-none ${isHighlighted
                                                ? 'border-[#DCDAD5] scale-[1.02]'
                                                : 'border-[#E5E5E5]'
                                                }`}
                                        >
                                            <StudioAssetImage
                                                key={`${product.id}-${chosenVariant?.id ?? 'default'}`}
                                                src={product.primary_image}
                                                alt={product.name}
                                                className="lookbook-soft-in h-full w-full p-1 transition-transform duration-500 group-hover/thumb:scale-[1.05] motion-reduce:transform-none motion-reduce:transition-none"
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
                                                <p
                                                    className="mt-1 text-xs font-medium text-[#111111]"
                                                    aria-live="polite"
                                                    aria-atomic="true"
                                                >
                                                    <span
                                                        key={currentPrice}
                                                        className="lookbook-soft-in inline-block"
                                                    >
                                                        {formatIdr(currentPrice)}
                                                    </span>
                                                </p>
                                            </div>

                                            <div
                                                className="mt-2.5 flex items-center justify-between gap-2"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <select
                                                    aria-label={`Select size for ${product.name}`}
                                                    value={chosenVariant?.id ?? ''}
                                                    onClick={(e) => e.stopPropagation()}
                                                    onChange={(e) =>
                                                        setSelectedVariants((prev) => ({
                                                            ...prev,
                                                            [product.id]: Number(e.target.value),
                                                        }))
                                                    }
                                                    style={{ transitionTimingFunction: PANEL_EASE }}
                                                    className="border border-[#DCDAD5] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#111111] transition-colors duration-200 hover:border-[#111111] focus:border-[#111111] focus:outline-none disabled:opacity-40 motion-reduce:transition-none"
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
                                                    aria-busy={isBusy ? 'true' : undefined}
                                                    aria-label={
                                                        isBusy
                                                            ? `Adding ${product.name} to bag`
                                                            : `Add ${product.name} to bag`
                                                    }
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleAddSingleItem(lookItem);
                                                    }}
                                                    style={{ transitionTimingFunction: PANEL_EASE }}
                                                    className="group inline-flex items-center gap-1 border border-[#DCDAD5] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-[#111111] transition-[background-color,border-color,color,transform,opacity] duration-200 hover:border-[#111111] hover:bg-[#111111] hover:text-[#FFFFFF] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[#DCDAD5] disabled:hover:bg-[#FFFFFF] disabled:hover:text-[#111111] disabled:active:scale-100 motion-reduce:transform-none motion-reduce:transition-none"
                                                >
                                                    <Plus
                                                        style={{ transitionTimingFunction: PANEL_EASE }}
                                                        className="h-3 w-3 transition-transform duration-200 group-hover:rotate-90 group-disabled:rotate-0 motion-reduce:transform-none motion-reduce:transition-none"
                                                        strokeWidth={1.5}
                                                    />
                                                    <span className="flex min-w-[3.25rem] items-center justify-center gap-1.5">
                                                        {isBusy ? (
                                                            <>
                                                                <span
                                                                    aria-hidden="true"
                                                                    className="lookbook-busy-dot inline-block h-1 w-1 rounded-full bg-current"
                                                                />
                                                                <span>{t.lookbook.adding}</span>
                                                            </>
                                                        ) : (
                                                            <span>{t.lookbook.add}</span>
                                                        )}
                                                    </span>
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
                            <span className="text-[#7A7873]">{t.lookbook.completeLook}</span>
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
                            <span>{submittingOutfit ? t.lookbook.addingOutfit : t.lookbook.addOutfit}</span>
                            <span>→</span>
                        </button>
                    </div>
                </aside>
            </div>
            <ArchiveSpecModal
                open={specModalOpen}
                onClose={() => setSpecModalOpen(false)}
                items={specProducts}
                initialIndex={specModalIndex}
                contextLabel={`LOOK ${activeLook.code} — ${t.specModal.lookContextSuffix}`}
                closeOnBackdrop={false}
                closeOnEscape={false}
            />
        </section>
    );
}
