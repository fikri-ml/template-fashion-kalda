import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useCart } from '../Contexts/CartContext';
import { useLanguage } from '../Contexts/LanguageContext';
import { formatIdr } from '../utils/formatIdr';
import ArchiveSpecModal from './ArchiveSpecModal';
import StudioAssetImage from './StudioAssetImage';

export default function SneakerShowcaseSection({ sneakers = [] }) {
    const { addItem } = useCart();
    const { t } = useLanguage();
    const [activeIndex, setActiveIndex] = useState(0);
    const [viewMode, setViewMode] = useState('runway'); // 'runway' | 'detail'
    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [selectedVariantByProduct, setSelectedVariantByProduct] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [sizePromptActive, setSizePromptActive] = useState(false);
    const [specModalOpen, setSpecModalOpen] = useState(false);
    const sizePromptTimerRef = useRef(null);
    const dragRef = useRef({ active: false, pointerId: null, startX: 0, startY: 0, hasDragged: false });
    const detailDragRef = useRef({ active: false, pointerId: null, startX: 0, startY: 0, hasDragged: false });
    const suppressClickRef = useRef(false);
    const [dragDelta, setDragDelta] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [detailDragDelta, setDetailDragDelta] = useState(0);
    const [isDetailDragging, setIsDetailDragging] = useState(false);

    useEffect(() => {
        if (!sneakers.length) {
            return undefined;
        }

        const handleSelectSneaker = (event) => {
            const detail = event.detail ?? {};
            let nextIdx = typeof detail.index === 'number' ? detail.index : -1;
            if (detail.id != null) {
                const byId = sneakers.findIndex((s) => s.id === detail.id);
                if (byId >= 0) {
                    nextIdx = byId;
                }
            }
            if (nextIdx >= 0 && nextIdx < sneakers.length) {
                setActiveIndex(nextIdx);
                setActiveImageIndex(0);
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
    const gallery = activeSneaker.gallery_images?.length
        ? activeSneaker.gallery_images
        : [activeSneaker.primary_image];
    const variants = activeSneaker.variants ?? [];
    const selectedVariantId = selectedVariantByProduct[activeSneaker.id] ?? null;
    const selectedVariant = variants.find((v) => v.id === selectedVariantId) ?? null;

    const pad = (n) => String(n).padStart(2, '0');

    const switchSneaker = (nextIndex) => {
        const clamped = (nextIndex + total) % total;
        setActiveIndex(clamped);
        setActiveImageIndex(0);
    };

    const switchGalleryImage = (step) => {
        if (gallery.length <= 1) {
            return;
        }

        setActiveImageIndex((current) => (current + step + gallery.length) % gallery.length);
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
            className="relative overflow-hidden bg-[#FFFFFF] border-b border-[#E5E5E5] py-14 md:py-20 min-h-[760px] lg:min-h-[840px] flex flex-col justify-between scroll-mt-14"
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

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setViewMode('runway')}
                            className={`px-3 py-1 text-[11px] uppercase tracking-[0.14em] transition-colors ${
                                viewMode === 'runway'
                                    ? 'bg-[#111111] text-[#FFFFFF]'
                                    : 'border border-[#DCDAD5] text-[#7A7873] hover:text-[#111111]'
                            }`}
                        >
                            {t.sneakers.runway}
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('detail')}
                            className={`px-3 py-1 text-[11px] uppercase tracking-[0.14em] transition-colors ${
                                viewMode === 'detail'
                                    ? 'bg-[#111111] text-[#FFFFFF]'
                                    : 'border border-[#DCDAD5] text-[#7A7873] hover:text-[#111111]'
                            }`}
                        >
                            {t.sneakers.detailView}
                        </button>
                    </div>
                </div>
            </div>

                {viewMode === 'runway' ? (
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

                                <button
                                    type="button"
                                    onClick={() => setSpecModalOpen(true)}
                                    className="mt-6 inline-flex cursor-pointer items-center gap-2 border-b border-[#111111] pb-1 text-xs font-medium uppercase tracking-[0.14em] text-[#111111] transition-opacity hover:opacity-75"
                                >
                                    <span>{t.sneakers.viewDetails}</span>
                                    <span>→</span>
                                </button>
                            </div>

                            {/* Right-Anchored Quarter-Circle (1/4 Circle) Arc Sneaker Runway */}
                            <div
                                onPointerDown={handleRunwayPointerDown}
                                onPointerMove={handleRunwayPointerMove}
                                onPointerUp={handleRunwayPointerEnd}
                                onPointerCancel={handleRunwayPointerEnd}
                                className={`relative h-[500px] sm:h-[560px] lg:h-[600px] w-full overflow-hidden select-none touch-pan-y ${
                                    isDragging ? 'cursor-grabbing' : 'cursor-grab'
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
                                                    setViewMode('detail');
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
                                                    className={`pointer-events-none mx-auto -mt-3 rounded-full transition-all duration-300 ${
                                                        isActive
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
                                        className={`grid grid-cols-4 border-t border-l border-[#DCDAD5] bg-[#FFFFFF] transition-shadow ${
                                            sizePromptActive ? 'ring-1 ring-[#111111]' : ''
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
                                                    className={`h-9 w-12 text-xs font-medium border-r border-b border-[#DCDAD5] transition-colors ${
                                                        outOfStock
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
                                    className={`h-[73px] px-6 text-xs font-medium uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                                        selectedVariant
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
                ) : (
                    /* Focused Detail View (Asymmetric 2-Column) */
                    <div className="mx-auto max-w-[1440px] px-6 md:px-10 grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-10 lg:gap-14 items-start">
                        {/* Left: Hero Image + 4 Angle Thumbnails + Bottom Nav */}
                        <div>
                            <div
                                onPointerDown={handleDetailPointerDown}
                                onPointerMove={handleDetailPointerMove}
                                onPointerUp={handleDetailPointerEnd}
                                onPointerCancel={handleDetailPointerEnd}
                                onPointerLeave={handleDetailPointerEnd}
                                className={`aspect-[3/2] w-full bg-[#F5F5F4] border border-[#E5E5E5] overflow-hidden select-none touch-pan-y ${
                                    gallery.length > 1 ? 'cursor-grab active:cursor-grabbing' : ''
                                } ${isDetailDragging ? 'cursor-grabbing' : ''}`}
                            >
                                <div
                                    className="flex h-full w-full"
                                    style={{
                                        transform: `translate3d(${detailDragDelta}px, 0, 0) translateX(${-activeImageIndex * 100}%)`,
                                        transition: isDetailDragging
                                            ? 'none'
                                            : 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
                                    }}
                                >
                                    {gallery.map((imgSrc, idx) => (
                                        <div
                                            key={`${activeSneaker.id}-slide-${idx}`}
                                            className="flex h-full w-full shrink-0 items-center justify-center"
                                            aria-hidden={idx !== activeImageIndex}
                                        >
                                            <StudioAssetImage
                                                src={imgSrc}
                                                alt={`${activeSneaker.name} angle ${idx + 1}`}
                                                draggable={false}
                                                className="h-full w-full p-4 md:p-8"
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                                <div className="flex items-center gap-2.5">
                                    {gallery.map((imgSrc, idx) => {
                                        const isActiveThumb = idx === activeImageIndex;
                                        return (
                                            <button
                                                key={`${activeSneaker.id}-thumb-${idx}`}
                                                type="button"
                                                onClick={() => setActiveImageIndex(idx)}
                                                aria-label={`View angle ${idx + 1}`}
                                                className={`h-14 w-16 bg-[#F5F5F4] border overflow-hidden transition-colors ${
                                                    isActiveThumb
                                                        ? 'border-[#111111]'
                                                        : 'border-[#E5E5E5] hover:border-[#7A7873]'
                                                }`}
                                            >
                                                <StudioAssetImage
                                                    src={imgSrc}
                                                    alt=""
                                                    className="h-full w-full p-1"
                                                />
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="flex items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => switchSneaker(activeIndex - 1)}
                                        aria-label="Previous sneaker"
                                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DCDAD5] text-[#111111] hover:border-[#111111]"
                                    >
                                        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    </button>
                                    <span className="text-xs font-medium tracking-wider text-[#7A7873]">
                                        {pad(activeIndex + 1)} / {pad(total)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => switchSneaker(activeIndex + 1)}
                                        aria-label="Next sneaker"
                                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DCDAD5] text-[#111111] hover:border-[#111111]"
                                    >
                                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Right: Editorial Spec, Size Grid 40-46, Add to Bag */}
                        <div className="flex flex-col justify-between">
                            <div>
                                <p className="text-[11px] uppercase tracking-[0.16em] text-[#7A7873]">
                                    {activeSneaker.eyebrow}
                                </p>
                                <h2 className="mt-2 font-[family-name:var(--font-display)] text-4xl md:text-5xl font-bold uppercase tracking-[0.06em] leading-[1.04] text-[#111111]">
                                    {activeSneaker.name}
                                </h2>
                                <p className="mt-3 text-lg font-medium text-[#111111]">
                                    {formatIdr(selectedVariant?.price_override_idr ?? activeSneaker.price_idr)}
                                </p>

                                {activeSneaker.description && (
                                    <p className="mt-4 text-xs leading-relaxed text-[#7A7873]">
                                        {activeSneaker.description}
                                    </p>
                                )}

                                <div className="mt-8 border-t border-[#E5E5E5] pt-6">
                                    <div className="flex items-center justify-between mb-3">
                                        <span className="text-xs font-medium uppercase tracking-[0.14em] text-[#111111]">
                                            {t.sneakers.selectSize}
                                        </span>
                                        {selectedVariant ? (
                                            <span className="text-[11px] text-[#7A7873]">
                                                {selectedVariant.stock} {t.sneakers.inStock}
                                            </span>
                                        ) : sizePromptActive ? (
                                            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#111111]">
                                                {t.sneakers.selectSizeBelow}
                                            </span>
                                        ) : null}
                                    </div>

                                    <div
                                        className={`grid grid-cols-4 gap-2 transition-shadow ${
                                            sizePromptActive ? 'p-1 ring-1 ring-[#111111]' : ''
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
                                                    className={`py-2.5 text-xs font-medium border transition-colors ${
                                                        outOfStock
                                                            ? 'border-[#E5E5E5] bg-[#F5F5F4] text-[#D6D4CF] line-through cursor-not-allowed'
                                                            : isSelected
                                                              ? 'border-[#111111] bg-[#111111] text-[#FFFFFF]'
                                                              : 'border-[#DCDAD5] bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                                                    }`}
                                                >
                                                    {variant.size_label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            <div className="mt-8">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={handleAddToBag}
                                    className={`flex w-full items-center justify-center py-4 text-xs font-medium uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                                        selectedVariant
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

                                <button
                                    type="button"
                                    onClick={() => setViewMode('runway')}
                                    className="mt-4 text-xs uppercase tracking-[0.14em] text-[#7A7873] hover:text-[#111111]"
                                >
                                    {t.sneakers.backToRunway}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            <ArchiveSpecModal
                open={specModalOpen}
                onClose={() => setSpecModalOpen(false)}
                items={sneakers}
                initialIndex={activeIndex}
                contextLabel={t.specModal.footwearContext}
            />
        </section>
    );
}
