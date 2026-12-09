import { useEffect, useRef, useState } from 'react';
import { useCart } from '../Contexts/CartContext';
import { useLanguage } from '../Contexts/LanguageContext';
import { formatIdr } from '../utils/formatIdr';
import StudioAssetImage from './StudioAssetImage';

const FOOTWEAR_SIZE_GUIDE = [
    { eu: '40', us: '7', cm: '25.0' },
    { eu: '41', us: '8', cm: '26.0' },
    { eu: '42', us: '8.5', cm: '26.5' },
    { eu: '43', us: '9.5', cm: '27.5' },
    { eu: '44', us: '10.5', cm: '28.0' },
    { eu: '45', us: '11', cm: '29.0' },
];

const APPAREL_SIZE_GUIDE = [
    { size: 'S', chest: '54', length: '68' },
    { size: 'M', chest: '57', length: '71' },
    { size: 'L', chest: '60', length: '74' },
    { size: 'XL', chest: '63', length: '77' },
];

function isFootwearProduct(product) {
    if (!product) {
        return false;
    }

    const meta = `${product.category ?? ''} ${product.eyebrow ?? ''} ${product.name ?? ''}`.toLowerCase();
    if (/(sneaker|footwear|shoe|runner|boot|loaf)/.test(meta)) {
        return true;
    }

    return (product.variants ?? []).some((v) => /^(3[8-9]|4[0-7])$/.test(String(v.size_label ?? '').trim()));
}

const padIndex = (num) => String(num).padStart(2, '0');
const SWIPE_THRESHOLD = 40;
const MAX_DRAG_OFFSET = 96;

export default function ArchiveSpecModal({
    open,
    onClose,
    items = [],
    initialIndex = 0,
    contextLabel = 'ARCHIVE SPEC SHEET',
    closeOnBackdrop = true,
    closeOnEscape = true,
}) {
    const { addItem } = useCart();
    const { t } = useLanguage();
    const [currentIndex, setCurrentIndex] = useState(initialIndex);
    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [selectedVariantId, setSelectedVariantId] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [sizePromptActive, setSizePromptActive] = useState(false);
    const [dragOffsetX, setDragOffsetX] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const promptTimerRef = useRef(null);
    const dragStateRef = useRef({
        active: false,
        pointerId: null,
        startX: 0,
        deltaX: 0,
    });

    useEffect(() => {
        if (open) {
            const safeIndex = Math.max(0, Math.min(initialIndex, Math.max(0, items.length - 1)));
            setCurrentIndex(safeIndex);
            setActiveImageIndex(0);
            setSelectedVariantId(null);
            setSizePromptActive(false);
            setDragOffsetX(0);
            setIsDragging(false);
            dragStateRef.current = { active: false, pointerId: null, startX: 0, deltaX: 0 };
        }
    }, [open, initialIndex, items.length]);

    useEffect(() => {
        setActiveImageIndex(0);
        setSelectedVariantId(null);
        setSizePromptActive(false);
        setDragOffsetX(0);
        setIsDragging(false);
        dragStateRef.current = { active: false, pointerId: null, startX: 0, deltaX: 0 };
    }, [currentIndex]);

    useEffect(() => {
        return () => {
            if (promptTimerRef.current) {
                clearTimeout(promptTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        if (!closeOnEscape) {
            return () => {
                document.body.style.overflow = prevOverflow;
            };
        }

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, onClose, closeOnEscape]);

    if (!open || !items.length) {
        return null;
    }

    const product = items[currentIndex] ?? items[0];
    const gallery = product.gallery_images?.length ? product.gallery_images : [product.primary_image];
    const activeImage = gallery[activeImageIndex] ?? gallery[0];
    const variants = product.variants ?? [];
    const selectedVariant = variants.find((v) => v.id === selectedVariantId) ?? null;
    const effectivePrice = selectedVariant?.price_override_idr ?? product.price_idr;
    const isFootwear = isFootwearProduct(product);
    const materialSpec = isFootwear
        ? t.specModal.footwearMaterial
        : t.specModal.apparelMaterial;

    const switchProduct = (nextIndex) => {
        if (items.length <= 1) {
            return;
        }
        const clamped = (nextIndex + items.length) % items.length;
        setCurrentIndex(clamped);
    };

    const handleSlidePointerDown = (event) => {
        if (items.length <= 1) {
            return;
        }
        if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
        }

        dragStateRef.current = {
            active: true,
            pointerId: event.pointerId,
            startX: event.clientX,
            deltaX: 0,
        };
        event.currentTarget.setPointerCapture?.(event.pointerId);
        setIsDragging(true);
        setDragOffsetX(0);
    };

    const handleSlidePointerMove = (event) => {
        if (!dragStateRef.current.active || dragStateRef.current.pointerId !== event.pointerId) {
            return;
        }

        const dx = event.clientX - dragStateRef.current.startX;
        dragStateRef.current.deltaX = dx;
        const damped = Math.max(-MAX_DRAG_OFFSET, Math.min(MAX_DRAG_OFFSET, dx * 0.55));
        setDragOffsetX(damped);
    };

    const finishSlideDrag = (event, shouldSwitch) => {
        if (!dragStateRef.current.active || dragStateRef.current.pointerId !== event.pointerId) {
            return;
        }

        const deltaX = dragStateRef.current.deltaX;
        dragStateRef.current = { active: false, pointerId: null, startX: 0, deltaX: 0 };

        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }

        setIsDragging(false);
        setDragOffsetX(0);

        if (shouldSwitch && Math.abs(deltaX) > SWIPE_THRESHOLD) {
            if (deltaX < 0) {
                switchProduct(currentIndex + 1);
            } else {
                switchProduct(currentIndex - 1);
            }
        }
    };

    const handleSelectVariant = (variant) => {
        if (!variant.is_available || variant.stock <= 0) {
            return;
        }
        if (promptTimerRef.current) {
            clearTimeout(promptTimerRef.current);
        }
        setSizePromptActive(false);
        setSelectedVariantId(variant.id);
    };

    const handleAddToBag = () => {
        if (!selectedVariant || !selectedVariant.is_available || selectedVariant.stock <= 0) {
            setSizePromptActive(true);
            if (promptTimerRef.current) {
                clearTimeout(promptTimerRef.current);
            }
            promptTimerRef.current = setTimeout(() => {
                setSizePromptActive(false);
            }, 2000);
            return;
        }

        setSubmitting(true);
        addItem(selectedVariant.id, 1, {
            onSuccess: () => onClose(),
            onFinish: () => setSubmitting(false),
        });
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={`${product.name} specification`}
            onClick={closeOnBackdrop ? onClose : undefined}
        >
            <div
                className="relative z-10 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-none border border-black/20 bg-[#F8F8F6] text-[#111111]"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between border-b border-black/15 bg-[#E8E6DF] px-5 py-3.5 sm:px-6">
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-black/65">
                        {contextLabel}
                        {product.sku ? ` • ${product.sku}` : ''}
                    </span>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close specification modal"
                        className="cursor-pointer rounded-none font-mono text-[11px] uppercase tracking-[0.18em] text-[#111111] transition-opacity hover:opacity-60"
                    >
                        {t.specModal.close}
                    </button>
                </div>

                <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden">
                    <div className="flex flex-col justify-between gap-5 border-b border-black/15 bg-[#EAE8E3]/70 p-6 sm:p-7 lg:col-span-6 lg:border-b-0 lg:border-r">
                        <div className="flex items-center justify-between gap-4">
                            <div className="flex items-baseline gap-1.5 font-mono text-xs uppercase tracking-[0.2em]">
                                <span className="font-semibold text-[#111111]">
                                    {padIndex(currentIndex + 1)}
                                </span>
                                <span className="text-[#111111]/45">
                                    / {padIndex(items.length)}
                                </span>
                            </div>
                            {items.length > 1 && (
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => switchProduct(currentIndex - 1)}
                                        className="cursor-pointer rounded-none border border-[#DCD9D2] bg-[#F5F5F4] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#111111] transition-colors duration-200 hover:border-[#111111] hover:bg-[#111111] hover:text-[#F5F5F4] active:scale-[0.98]"
                                    >
                                        {t.specModal.prev}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => switchProduct(currentIndex + 1)}
                                        className="cursor-pointer rounded-none border border-[#DCD9D2] bg-[#F5F5F4] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#111111] transition-colors duration-200 hover:border-[#111111] hover:bg-[#111111] hover:text-[#F5F5F4] active:scale-[0.98]"
                                    >
                                        {t.specModal.next}
                                    </button>
                                </div>
                            )}
                        </div>

                        <div
                            onPointerDown={handleSlidePointerDown}
                            onPointerMove={handleSlidePointerMove}
                            onPointerUp={(e) => finishSlideDrag(e, true)}
                            onPointerCancel={(e) => finishSlideDrag(e, false)}
                            className={`relative flex min-h-[280px] flex-1 select-none touch-pan-y items-center justify-center overflow-hidden border border-[#DCD9D2] bg-gradient-to-b from-[#F8F8F6] to-[#F1EFEA] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_28px_rgba(17,17,17,0.04)] sm:min-h-[340px] sm:p-8 lg:min-h-[380px] ${
                                items.length > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab active:cursor-grabbing') : ''
                            }`}
                        >
                            <div
                                key={`${product.id}-${activeImageIndex}`}
                                style={{
                                    transform: dragOffsetX !== 0 ? `translate3d(${dragOffsetX}px, 0, 0)` : undefined,
                                    transition: isDragging ? 'none' : 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
                                }}
                                className="lookbook-soft-in flex h-full w-full items-center justify-center"
                            >
                                <StudioAssetImage
                                    src={activeImage}
                                    alt={product.name}
                                    draggable={false}
                                    className="pointer-events-none max-h-[300px] w-full drop-shadow-[0_14px_24px_rgba(17,17,17,0.08)] sm:max-h-[350px] lg:max-h-[400px]"
                                />
                            </div>
                        </div>

                        <div className="space-y-3">
                            {gallery.length > 1 && (
                                <div className="flex flex-wrap items-center gap-2">
                                    {gallery.map((src, idx) => (
                                        <button
                                            key={`${product.id}-spec-thumb-${idx}`}
                                            type="button"
                                            onClick={() => setActiveImageIndex(idx)}
                                            aria-label={`View angle ${idx + 1}`}
                                            className={`h-12 w-12 cursor-pointer overflow-hidden rounded-none border bg-[#F5F5F4] transition-colors ${
                                                idx === activeImageIndex
                                                    ? 'border-[#111111]'
                                                    : 'border-[#DCD9D2] hover:border-[#111111]/55'
                                            }`}
                                        >
                                            <StudioAssetImage src={src} alt="" className="h-full w-full p-1" />
                                        </button>
                                    ))}
                                </div>
                            )}

                            {items.length > 1 && (
                                <div className="space-y-2.5 border-t border-[#DCD9D2] pt-3">
                                    <div className="flex items-center gap-1.5" role="tablist" aria-label="Slide progress">
                                        {items.map((item, idx) => {
                                            const isActive = idx === currentIndex;
                                            return (
                                                <button
                                                    key={`${item.id ?? idx}-bar`}
                                                    type="button"
                                                    onClick={() => switchProduct(idx)}
                                                    aria-label={`Go to item ${padIndex(idx + 1)}: ${item.name}`}
                                                    aria-current={isActive ? 'true' : undefined}
                                                    className={`h-1 flex-1 cursor-pointer transition-all duration-200 ${
                                                        isActive
                                                            ? 'bg-[#111111]'
                                                            : 'bg-[#DCD9D2] hover:bg-[#111111]/40'
                                                    }`}
                                                />
                                            );
                                        })}
                                    </div>

                                    <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                                        {items.map((item, idx) => {
                                            const isActive = idx === currentIndex;
                                            const thumbSrc = item.primary_image || item.gallery_images?.[0];
                                            return (
                                                <button
                                                    key={`${item.id ?? idx}-item-thumb`}
                                                    type="button"
                                                    onClick={() => switchProduct(idx)}
                                                    aria-label={`Select ${item.name} (${padIndex(idx + 1)})`}
                                                    className={`group flex shrink-0 cursor-pointer items-center gap-2 border px-2 py-1.5 transition-all duration-200 ${
                                                        isActive
                                                            ? 'border-[#111111] bg-[#F5F5F4] shadow-[0_2px_8px_rgba(17,17,17,0.06)]'
                                                            : 'border-[#DCD9D2] bg-[#F5F5F4]/60 opacity-75 hover:border-[#111111]/50 hover:bg-[#F5F5F4] hover:opacity-100'
                                                    }`}
                                                >
                                                    <div className="h-8 w-8 shrink-0 overflow-hidden bg-[#EAE8E3]/70">
                                                        {thumbSrc && (
                                                            <StudioAssetImage
                                                                src={thumbSrc}
                                                                alt=""
                                                                className="h-full w-full p-0.5 transition-transform duration-300 group-hover:scale-105"
                                                            />
                                                        )}
                                                    </div>
                                                    <span
                                                        className={`font-mono text-[10px] tracking-[0.16em] ${
                                                            isActive ? 'font-semibold text-[#111111]' : 'text-[#111111]/60'
                                                        }`}
                                                    >
                                                        {padIndex(idx + 1)}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col justify-between overflow-y-auto bg-[#F8F8F6] p-6 sm:p-8 lg:col-span-6">
                        <div className="space-y-6">
                            <div className="border-b border-black/15 pb-5">
                                {product.eyebrow && (
                                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-black/50">
                                        {product.eyebrow}
                                    </p>
                                )}
                                <h2 className="mt-1.5 font-[family-name:var(--font-display)] text-3xl font-bold uppercase tracking-[0.06em] leading-none text-[#111111] sm:text-4xl">
                                    {product.name}
                                </h2>
                                <p className="mt-3 text-base font-semibold tracking-tight text-[#111111]">
                                    {formatIdr(effectivePrice)}
                                </p>
                            </div>

                            <div>
                                <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-black/50">
                                    {t.specModal.materialTitle}
                                </h3>
                                <p className="mt-2 text-xs font-medium text-[#111111]">
                                    {materialSpec}
                                </p>
                                {product.description && (
                                    <p className="mt-2 text-xs leading-relaxed text-black/70">
                                        {product.description}
                                    </p>
                                )}
                            </div>

                            <div>
                                <h3 className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-black/50">
                                    {t.specModal.sizeGuideTitle} ({isFootwear ? 'EU / US / CM' : t.specModal.studioFit})
                                </h3>
                                <div className="overflow-x-auto rounded-none border border-black/15">
                                    {isFootwear ? (
                                        <table className="w-full border-collapse text-left font-mono text-[11px]">
                                            <thead>
                                                <tr className="border-b border-black/15 bg-[#E8E6DF]/70 text-black/65">
                                                    <th className="px-3 py-1.5 font-medium">EU</th>
                                                    <th className="px-3 py-1.5 font-medium">US</th>
                                                    <th className="px-3 py-1.5 font-medium">CM</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-black/10">
                                                {FOOTWEAR_SIZE_GUIDE.map((row) => (
                                                    <tr key={row.eu}>
                                                        <td className="px-3 py-1.5 font-medium text-[#111111]">{row.eu}</td>
                                                        <td className="px-3 py-1.5 text-black/75">{row.us}</td>
                                                        <td className="px-3 py-1.5 text-black/75">{row.cm}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    ) : (
                                        <table className="w-full border-collapse text-left font-mono text-[11px]">
                                            <thead>
                                                <tr className="border-b border-black/15 bg-[#E8E6DF]/70 text-black/65">
                                                    <th className="px-3 py-1.5 font-medium">SIZE</th>
                                                    <th className="px-3 py-1.5 font-medium">CHEST (CM)</th>
                                                    <th className="px-3 py-1.5 font-medium">LENGTH (CM)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-black/10">
                                                {APPAREL_SIZE_GUIDE.map((row) => (
                                                    <tr key={row.size}>
                                                        <td className="px-3 py-1.5 font-medium text-[#111111]">{row.size}</td>
                                                        <td className="px-3 py-1.5 text-black/75">{row.chest}</td>
                                                        <td className="px-3 py-1.5 text-black/75">{row.length}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            </div>

                            <div className="rounded-none border border-black/15 bg-[#E8E6DF]/70 px-4 py-3">
                                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#111111]">
                                    {t.specModal.authTitle}
                                </p>
                                <p className="mt-1 text-[11px] leading-relaxed text-black/70">
                                    {t.specModal.authDesc}
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 border-t border-black/15 pt-5">
                            <div className="mb-2.5 flex items-center justify-between">
                                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#111111]">
                                    {t.specModal.selectSize}
                                </span>
                                {selectedVariant ? (
                                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-black/60">
                                        {selectedVariant.stock} {t.specModal.inStock}
                                    </span>
                                ) : sizePromptActive ? (
                                    <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#111111]">
                                        {t.specModal.selectSizeFirst}
                                    </span>
                                ) : null}
                            </div>

                            <div
                                className={`grid grid-cols-4 gap-1.5 transition-shadow ${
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
                                            onClick={() => handleSelectVariant(variant)}
                                            className={`rounded-none border py-2.5 font-mono text-xs transition-colors ${
                                                outOfStock
                                                    ? 'cursor-not-allowed border-black/10 bg-[#E8E6DF]/50 text-black/30 line-through'
                                                    : isSelected
                                                      ? 'cursor-pointer border-[#111111] bg-[#111111] text-[#F8F8F6]'
                                                      : 'cursor-pointer border-black/25 bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                                            }`}
                                        >
                                            {variant.size_label}
                                        </button>
                                    );
                                })}
                            </div>

                            <button
                                type="button"
                                disabled={submitting}
                                onClick={handleAddToBag}
                                className={`mt-4 flex w-full cursor-pointer items-center justify-between rounded-none px-5 py-4 text-xs font-medium uppercase tracking-[0.18em] transition-opacity ${
                                    selectedVariant
                                        ? 'bg-[#111111] text-[#F8F8F6] hover:opacity-85'
                                        : 'border border-black/30 bg-[#E8E6DF] text-[#111111] hover:border-[#111111]'
                                }`}
                            >
                                <span>
                                    {submitting
                                        ? t.specModal.adding
                                        : selectedVariant
                                          ? t.specModal.addToBag
                                          : t.specModal.selectASize}
                                </span>
                                <span>→</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
