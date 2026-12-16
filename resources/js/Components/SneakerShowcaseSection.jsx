import { Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useCart } from '../Contexts/CartContext';
import { useLanguage } from '../Contexts/LanguageContext';
import { formatIdr } from '../utils/formatIdr';
import StudioAssetImage from './StudioAssetImage';

export default function SneakerShowcaseSection({ sneakers = [] }) {
    const { auth } = usePage().props;
    const { addItem, requireLoginForPurchase } = useCart();
    const { t } = useLanguage();
    const [activeIndex, setActiveIndex] = useState(0);
    const [selectedVariantByProduct, setSelectedVariantByProduct] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [sizePromptActive, setSizePromptActive] = useState(false);
    const sectionRef = useRef(null);
    const sizePromptTimerRef = useRef(null);
    const dragRef = useRef({ active: false, pointerId: null, startX: 0, startY: 0, hasDragged: false });
    const suppressClickRef = useRef(false);
    const [dragDelta, setDragDelta] = useState(0);
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
        if (!sneakers.length) {
            return undefined;
        }

        const handleSelectSneaker = (event) => {
            const detail = event.detail ?? {};
            let nextIdx = -1;

            if (detail.id != null) {
                nextIdx = sneakers.findIndex((s) => Number(s.id) === Number(detail.id));
            }
            if (nextIdx < 0 && detail.slug) {
                nextIdx = sneakers.findIndex((s) => s.slug && s.slug === detail.slug);
            }
            if (nextIdx < 0 && detail.name) {
                const targetName = String(detail.name).toLowerCase();
                nextIdx = sneakers.findIndex((s) => String(s.name ?? '').toLowerCase() === targetName);
            }
            if (nextIdx < 0 && typeof detail.index === 'number') {
                nextIdx = detail.index;
            }

            if (nextIdx >= 0 && nextIdx < sneakers.length) {
                setActiveIndex(nextIdx);
            }

            if (detail.scroll === true) {
                requestAnimationFrame(() => {
                    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                });
            }
        };

        window.addEventListener('kalda:select-sneaker', handleSelectSneaker);
        return () => window.removeEventListener('kalda:select-sneaker', handleSelectSneaker);
    }, [sneakers]);

    if (!sneakers.length) {
        return null;
    }

    const total = sneakers.length;
    const activeSneaker = sneakers[activeIndex] ?? sneakers[0];
    const variants = activeSneaker.variants ?? [];
    const selectedVariantId = selectedVariantByProduct[activeSneaker.id] ?? null;
    const selectedVariant = variants.find((v) => v.id === selectedVariantId) ?? null;

    const pad = (n) => String(n).padStart(2, '0');

    const switchSneaker = (nextIndex) => {
        const clamped = (nextIndex + total) % total;
        setActiveIndex(clamped);
    };

    const handleDetailPointerDown = (e) => {
        if (gallery.length <= 1) {
            return;
        }
        if (e.pointerType === 'mouse' && e.button !== 0) {
            return;
        }

        detailDragRef.current = {
            active: true,
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            hasDragged: false,
        };
        setDetailDragDelta(0);
    };

    const handleDetailPointerMove = (e) => {
        const drag = detailDragRef.current;
        if (!drag.active || drag.pointerId !== e.pointerId) {
            return;
        }

        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;

        if (!drag.hasDragged) {
            if (Math.abs(dx) <= 6 || Math.abs(dx) < Math.abs(dy)) {
                return;
            }

            drag.hasDragged = true;
            setIsDetailDragging(true);
            try {
                e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
                // Ignore if pointer capture is unavailable
            }
        }

        setDetailDragDelta(dx);
    };

    const handleDetailPointerEnd = (e) => {
        const drag = detailDragRef.current;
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

        setIsDetailDragging(false);
        setDetailDragDelta(0);

        if (!wasDragged || e.type === 'pointercancel') {
            return;
        }

        if (dx <= -40) {
            switchGalleryImage(1);
        } else if (dx >= 40) {
            switchGalleryImage(-1);
        }
    };

    const handleRunwayPointerDown = (e) => {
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

    const handleRunwayPointerMove = (e) => {
        const drag = dragRef.current;
        if (!drag.active || drag.pointerId !== e.pointerId) {
            return;
        }

        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        const primaryDelta = dx - dy * 0.55;

        if (!drag.hasDragged) {
            if (e.pointerType === 'touch') {
                if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
                    drag.active = false;
                    setIsDragging(false);
                    setDragDelta(0);
                    return;
                }
                if (Math.abs(dx) <= 6 || Math.abs(dx) < Math.abs(dy)) {
                    return;
                }
            } else if (Math.hypot(dx, dy) <= 6) {
                return;
            }

            drag.hasDragged = true;
            setIsDragging(true);
            try {
                e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
                // Ignore if pointer capture is unavailable
            }
        }

        setDragDelta(Math.max(-180, Math.min(180, primaryDelta)));
    };

    const handleRunwayPointerEnd = (e) => {
        const drag = dragRef.current;
        if (!drag.active || drag.pointerId !== e.pointerId) {
            return;
        }

        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        const primaryDelta = dx - dy * 0.55;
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
        setDragDelta(0);

        if (wasDragged) {
            suppressClickRef.current = true;
            setTimeout(() => {
                suppressClickRef.current = false;
            }, 80);

            if (primaryDelta <= -48) {
                switchSneaker(activeIndex + 1);
            } else if (primaryDelta >= 48) {
                switchSneaker(activeIndex - 1);
            }
        }
    };

    useEffect(() => {
        return () => {
            if (sizePromptTimerRef.current) {
                clearTimeout(sizePromptTimerRef.current);
            }
        };
    }, []);

    const handleSelectSize = (variant) => {
        if (!variant.is_available || variant.stock <= 0) {
            return;
        }
        if (sizePromptTimerRef.current) {
            clearTimeout(sizePromptTimerRef.current);
        }
        setSizePromptActive(false);
        setSelectedVariantByProduct((prev) => ({
            ...prev,
            [activeSneaker.id]: variant.id,
        }));
    };

    const handleAddToBag = () => {
        if (!auth?.member) {
            requireLoginForPurchase(
                selectedVariant
                    ? { type: 'addItem', variantId: selectedVariant.id, quantity: 1 }
                    : { type: 'redirect', url: `/products/${activeSneaker.slug}` },
            );
            return;
        }

        if (!selectedVariant || selectedVariant.stock <= 0 || !selectedVariant.is_available) {
            setSizePromptActive(true);
            if (sizePromptTimerRef.current) {
                clearTimeout(sizePromptTimerRef.current);
            }
            sizePromptTimerRef.current = setTimeout(() => {
                setSizePromptActive(false);
            }, 2000);
            return;
        }

        setSubmitting(true);
        addItem(selectedVariant.id, 1, {
            onFinish: () => setSubmitting(false),
        });
    };

    return (
        <section
            id="sneakers"
            ref={sectionRef}
            className="relative overflow-hidden bg-[#FFFFFF] border-b border-[#E5E5E5] py-14 md:py-20 min-h-[760px] lg:min-h-[840px] flex flex-col justify-between scroll-mt-24 md:scroll-mt-28"
        >
            {/* Top Bar */}
            <div className="mx-auto w-full max-w-[1440px] px-6 md:px-10">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E5] pb-4 mb-8">
                    <div className="flex items-center gap-4">
                        <span className="text-[10px] uppercase tracking-[0.18em] text-[#7A7873]">
                            {t.sneakers.archiveLabel}
                        </span>
                        <span className="text-[10px] uppercase tracking-[0.18em] text-[#111111]">
                            {pad(activeIndex + 1)} / {pad(total)}
                        </span>
                    </div>
                </div>
            </div>

            <div className="flex flex-1 flex-col justify-between gap-10">
                    <div className="grid w-full max-w-none grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] items-center gap-4 pl-6 md:pl-10 lg:pl-[max(2.5rem,calc((100vw-1440px)/2+2.5rem))] pr-0">
                        {/* Left Title & Quick Details */}
                        <div>
                            <p className="text-[11px] uppercase tracking-[0.16em] text-[#7A7873]">
                                {pad(activeIndex + 1)} / {pad(total)}
                            </p>
                            <h2 className="mt-2.5 font-[family-name:var(--font-display)] text-5xl md:text-6xl font-bold uppercase tracking-[0.06em] leading-[1.04] text-[#111111]">
                                {activeSneaker.name}
                            </h2>
                            <p className="mt-4 text-base font-medium text-[#111111]">
                                {formatIdr(selectedVariant?.price_override_idr ?? activeSneaker.price_idr)}
                            </p>
                            {activeSneaker.description && (
                                <p className="mt-3 text-xs leading-relaxed text-[#7A7873] max-w-xs">
                                    {activeSneaker.description}
                                </p>
                            )}

                            <Link
                                href={`/products/${activeSneaker.slug}`}
                                className="mt-6 inline-flex cursor-pointer items-center gap-2 border-b border-[#111111] pb-1 text-xs font-medium uppercase tracking-[0.14em] text-[#111111] transition-opacity hover:opacity-75"
                            >
                                <span>{t.sneakers.viewDetails}</span>
                                <span>→</span>
                            </Link>
                        </div>

                        {/* Right-Anchored Quarter-Circle (1/4 Circle) Arc Sneaker Runway */}
                        <div
                            onPointerDown={handleRunwayPointerDown}
                            onPointerMove={handleRunwayPointerMove}
                            onPointerUp={handleRunwayPointerEnd}
                            onPointerCancel={handleRunwayPointerEnd}
                            className={`relative h-[500px] sm:h-[560px] lg:h-[600px] w-full overflow-hidden select-none touch-pan-y ${isDragging ? 'cursor-grabbing' : 'cursor-grab'
                                }`}
                        >
                            {sneakers.map((sneaker, index) => {
                                let delta = index - activeIndex;
                                if (delta > total / 2) {
                                    delta -= total;
                                }
                                if (delta < -total / 2) {
                                    delta += total;
                                }

                                const isActive = delta === 0;
                                const absDelta = Math.abs(delta);

                                const leftPercent =
                                    delta === 0
                                        ? 46
                                        : delta === -1
                                            ? 25
                                            : delta === 1
                                                ? 72
                                                : delta === -2
                                                    ? 12
                                                    : delta === 2
                                                        ? 93
                                                        : delta > 0
                                                            ? 112
                                                            : -12;
                                const y =
                                    delta === 0
                                        ? -95
                                        : delta === -1
                                            ? 45
                                            : delta === 1
                                                ? -165
                                                : delta === -2
                                                    ? 210
                                                    : delta === 2
                                                        ? -175
                                                        : delta > 0
                                                            ? -180
                                                            : 250;

                                const scale =
                                    delta === 0
                                        ? 1.12
                                        : delta === -1
                                            ? 0.78
                                            : delta === 1
                                                ? 0.68
                                                : delta === -2
                                                    ? 0.48
                                                    : delta === 2
                                                        ? 0.44
                                                        : 0.28;
                                const opacity =
                                    delta === 0
                                        ? 1
                                        : delta === -1
                                            ? 0.94
                                            : delta === 1
                                                ? 0.92
                                                : delta === -2
                                                    ? 0.8
                                                    : delta === 2
                                                        ? 0.78
                                                        : 0;
                                const rotateDeg =
                                    delta === 0
                                        ? 0
                                        : delta === -1
                                            ? -7
                                            : delta === 1
                                                ? 5
                                                : delta === 2
                                                    ? 10
                                                    : -12;
                                const zIndex =
                                    delta === 0
                                        ? 50
                                        : delta === -1
                                            ? 38
                                            : delta === 1
                                                ? 34
                                                : delta === 2
                                                    ? 24
                                                    : delta === -2
                                                        ? 20
                                                        : 5;

                                const liveX = dragDelta * (isActive ? 0.7 : 0.5);
                                const liveY = -dragDelta * (isActive ? 0.35 : 0.25);

                                return (
                                    <button
                                        key={sneaker.id}
                                        type="button"
                                        disabled={absDelta > 2}
                                        onClick={() => {
                                            if (suppressClickRef.current) {
                                                return;
                                            }
                                            if (isActive) {
                                                if (sneaker.slug) {
                                                    router.visit(`/products/${sneaker.slug}`);
                                                } else {
                                                    setViewMode('detail');
                                                }
                                            } else {
                                                switchSneaker(index);
                                            }
                                        }}
                                        aria-label={sneaker.name}
                                        style={{
                                            left: `${leftPercent}%`,
                                            transform: `translate(-50%, -50%) translate3d(${liveX.toFixed(1)}px, ${(y + liveY).toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rotateDeg}deg)`,
                                            opacity,
                                            zIndex,
                                            pointerEvents: absDelta > 2 ? 'none' : 'auto',
                                            transition: isDragging
                                                ? 'none'
                                                : 'left 540ms cubic-bezier(0.22, 1, 0.36, 1), transform 540ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease',
                                        }}
                                        className="group absolute top-1/2 w-72 sm:w-[340px] md:w-[390px] lg:w-[430px] bg-transparent focus:outline-none"
                                    >
                                        <div className="relative aspect-[2/1] w-full bg-transparent flex flex-col items-center justify-center">
                                            <StudioAssetImage
                                                src={sneaker.primary_image}
                                                alt={sneaker.name}
                                                draggable={false}
                                                className="relative z-10 h-full w-full transition-transform duration-300 group-hover:scale-[1.04]"
                                            />
                                            <div
                                                aria-hidden="true"
                                                className={`pointer-events-none mx-auto -mt-3 rounded-full transition-all duration-300 ${isActive
                                                    ? 'h-4 w-[70%] bg-[#111111]/20 blur-md'
                                                    : 'h-3 w-[62%] bg-[#111111]/12 blur-[6px]'
                                                    }`}
                                            />
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Bottom Scrubber + Quick Size Selector */}
                    <div className="mx-auto w-full max-w-[1440px] px-6 md:px-10">
                        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-6 border-t border-[#E5E5E5] pt-6">
                            <div className="flex items-center gap-4 flex-1 max-w-md">
                                <button
                                    type="button"
                                    onClick={() => switchSneaker(activeIndex - 1)}
                                    aria-label="Previous sneaker"
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DCDAD5] text-[#111111] hover:border-[#111111]"
                                >
                                    <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                                </button>
                                <input
                                    type="range"
                                    min={0}
                                    max={total - 1}
                                    value={activeIndex}
                                    onChange={(e) => switchSneaker(Number(e.target.value))}
                                    aria-label="Scrub sneaker catalog"
                                    className="kalda-scrubber w-full"
                                />
                                <button
                                    type="button"
                                    onClick={() => switchSneaker(activeIndex + 1)}
                                    aria-label="Next sneaker"
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DCDAD5] text-[#111111] hover:border-[#111111]"
                                >
                                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                                </button>
                            </div>

                            <div className="flex flex-wrap items-end gap-4">
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[10px] uppercase tracking-[0.16em] text-[#7A7873]">
                                            {t.sneakers.sizeEu}
                                        </span>
                                        {selectedVariant ? (
                                            <span className="text-[10px] text-[#7A7873]">
                                                {selectedVariant.stock} {t.sneakers.left}
                                            </span>
                                        ) : sizePromptActive ? (
                                            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#111111]">
                                                {t.sneakers.selectSizeBelow}
                                            </span>
                                        ) : null}
                                    </div>
                                    <div
                                        className={`grid grid-cols-4 border-t border-l border-[#DCDAD5] bg-[#FFFFFF] transition-shadow ${sizePromptActive ? 'ring-1 ring-[#111111]' : ''
                                            }`}
                                    >
                                        {variants.map((variant) => {
                                            const outOfStock = !variant.is_available || variant.stock <= 0;
                                            const isSelected = selectedVariantId === variant.id;

                                            return (
                                                <button
                                                    key={variant.id}
                                                    type="button"
                                                    disabled={outOfStock}
                                                    onClick={() => handleSelectSize(variant)}
                                                    className={`h-9 w-12 text-xs font-medium border-r border-b border-[#DCDAD5] transition-colors ${outOfStock
                                                        ? 'bg-[#F5F5F4] text-[#D6D4CF] line-through cursor-not-allowed'
                                                        : isSelected
                                                            ? 'bg-[#111111] text-[#FFFFFF]'
                                                            : 'bg-[#FFFFFF] text-[#111111] hover:bg-[#F5F5F4]'
                                                        }`}
                                                >
                                                    {variant.size_label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={handleAddToBag}
                                    className={`h-[73px] px-6 text-xs font-medium uppercase tracking-[0.12em] transition-colors cursor-pointer ${selectedVariant
                                        ? 'bg-[#111111] text-[#FFFFFF] hover:bg-[#1C1C1C]'
                                        : 'border border-[#DCDAD5] bg-[#F5F5F4] text-[#111111] hover:border-[#111111]'
                                        }`}
                                >
                                    {submitting
                                        ? t.sneakers.adding
                                        : selectedVariant
                                            ? t.sneakers.addToBag
                                            : t.sneakers.selectASize}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
        </section>
    );
}
