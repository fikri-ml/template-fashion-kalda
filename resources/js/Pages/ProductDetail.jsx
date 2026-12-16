import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import StudioAssetImage from '../Components/StudioAssetImage';
import { useCart } from '../Contexts/CartContext';
import { useLanguage } from '../Contexts/LanguageContext';
import StorefrontLayout from '../Layouts/StorefrontLayout';
import { formatIdr } from '../utils/formatIdr';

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

const SWIPE_THRESHOLD = 40;
const MAX_DRAG_OFFSET = 96;
const padIndex = (n) => String(n).padStart(2, '0');

function isFootwearProduct(product) {
    if (!product) {
        return false;
    }

    if (String(product.category ?? '').toLowerCase() === 'footwear') {
        return true;
    }

    return (product.variants ?? []).some((v) => /^(3[8-9]|4[0-7])$/.test(String(v.size_label ?? '').trim()));
}

function ProductDetailContent({ product, relatedProducts = [] }) {
    const { auth } = usePage().props;
    const { addItem, requireLoginForPurchase } = useCart();
    const { t } = useLanguage();

    const gallery = useMemo(() => {
        const list = Array.isArray(product?.gallery_images) && product.gallery_images.length > 0
            ? product.gallery_images
            : [product?.primary_image].filter(Boolean);

        return Array.from(new Set(list));
    }, [product]);

    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [selectedVariantId, setSelectedVariantId] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [sizePromptActive, setSizePromptActive] = useState(false);
    const [dragOffsetX, setDragOffsetX] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const dragRef = useRef({ active: false, startX: 0, deltaX: 0 });
    const promptTimerRef = useRef(null);

    useEffect(() => {
        setActiveImageIndex(0);
        setSelectedVariantId(null);
        setSizePromptActive(false);
        setDragOffsetX(0);
        setIsDragging(false);
    }, [product?.id]);

    useEffect(() => {
        return () => {
            if (promptTimerRef.current) {
                clearTimeout(promptTimerRef.current);
            }
        };
    }, []);

    if (!product) {
        return null;
    }

    const variants = product.variants ?? [];
    const selectedVariant = variants.find((v) => v.id === selectedVariantId) ?? null;
    const activePrice = selectedVariant?.price_override_idr ?? product.price_idr;
    const isFootwear = isFootwearProduct(product);
    const canSwipe = gallery.length > 1;

    const goToImage = (index) => {
        if (!gallery.length) {
            return;
        }
        setActiveImageIndex((index + gallery.length) % gallery.length);
    };

    const startDrag = (clientX) => {
        if (!canSwipe) {
            return;
        }
        dragRef.current = { active: true, startX: clientX, deltaX: 0 };
        setIsDragging(true);
        setDragOffsetX(0);
    };

    const moveDrag = (clientX) => {
        if (!dragRef.current.active) {
            return;
        }
        const delta = clientX - dragRef.current.startX;
        const clamped = Math.max(-MAX_DRAG_OFFSET, Math.min(MAX_DRAG_OFFSET, delta));
        dragRef.current.deltaX = delta;
        setDragOffsetX(clamped);
    };

    const endDrag = () => {
        if (!dragRef.current.active) {
            return;
        }
        const delta = dragRef.current.deltaX;
        dragRef.current = { active: false, startX: 0, deltaX: 0 };
        setIsDragging(false);
        setDragOffsetX(0);

        if (delta <= -SWIPE_THRESHOLD) {
            goToImage(activeImageIndex + 1);
        } else if (delta >= SWIPE_THRESHOLD) {
            goToImage(activeImageIndex - 1);
        }
    };

    const handleTouchStart = (e) => {
        if (e.touches.length !== 1) {
            return;
        }
        startDrag(e.touches[0].clientX);
    };

    const handleTouchMove = (e) => {
        if (!dragRef.current.active || e.touches.length !== 1) {
            return;
        }
        moveDrag(e.touches[0].clientX);
    };

    const handleTouchEnd = () => {
        endDrag();
    };

    const handleMouseDown = (e) => {
        if (e.button !== 0) {
            return;
        }
        startDrag(e.clientX);
    };

    const handleMouseMove = (e) => {
        moveDrag(e.clientX);
    };

    const handleMouseUp = () => {
        endDrag();
    };

    const handleBack = () => {
        if (typeof window !== 'undefined' && window.history.length > 1) {
            window.history.back();
            return;
        }
        router.visit('/');
    };

    const handleSelectSize = (variant) => {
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
        if (!auth?.member) {
            requireLoginForPurchase(
                selectedVariant
                    ? { type: 'addItem', variantId: selectedVariant.id, quantity: 1 }
                    : { type: 'redirect', url: `/products/${product.slug}` },
            );
            return;
        }

        if (!selectedVariant || selectedVariant.stock <= 0 || !selectedVariant.is_available) {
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
            onFinish: () => setSubmitting(false),
        });
    };

    return (
        <main className="mx-auto max-w-[1440px] px-6 py-8 md:px-10 md:py-12">
                {/* Top Navigation Bar */}
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#DCD9D2] pb-4">
                    <button
                        type="button"
                        onClick={handleBack}
                        className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-[#111111] transition-opacity hover:opacity-70"
                    >
                        <span>← BACK</span>
                    </button>

                    <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] text-[#7A7873]">
                        <span>{product.eyebrow || product.category}</span>
                        {gallery.length > 0 && (
                            <span className="font-mono text-[#111111]">
                                {padIndex(activeImageIndex + 1)} / {padIndex(gallery.length)}
                            </span>
                        )}
                    </div>
                </div>

                {/* Main Split Detail */}
                <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
                    {/* Left: Swipe/Drag Gallery + Thumbnails */}
                    <div className="lg:col-span-7">
                        <div className="relative overflow-hidden border border-[#DCD9D2] bg-[#EAE8E3]">
                            <div
                                onTouchStart={handleTouchStart}
                                onTouchMove={handleTouchMove}
                                onTouchEnd={handleTouchEnd}
                                onMouseDown={handleMouseDown}
                                onMouseMove={handleMouseMove}
                                onMouseUp={handleMouseUp}
                                onMouseLeave={handleMouseUp}
                                className={`relative aspect-[4/3] w-full overflow-hidden select-none touch-pan-y ${
                                    canSwipe ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
                                }`}
                            >
                                <div
                                    style={{
                                        transform: `translate3d(${dragOffsetX}px, 0, 0)`,
                                        transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                                    }}
                                    className="flex h-full w-full items-center justify-center p-6 sm:p-10"
                                >
                                    <StudioAssetImage
                                        src={gallery[activeImageIndex] ?? product.primary_image}
                                        alt={`${product.name} — view ${activeImageIndex + 1}`}
                                        draggable={false}
                                        className="pointer-events-none h-full w-full object-contain"
                                    />
                                </div>
                            </div>

                            {canSwipe && (
                                <div className="flex items-center justify-between border-t border-[#DCD9D2] bg-[#F5F5F4] px-4 py-2.5">
                                    <button
                                        type="button"
                                        onClick={() => goToImage(activeImageIndex - 1)}
                                        aria-label="Previous image"
                                        className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#111111] hover:opacity-70"
                                    >
                                        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                                        <span>PREV</span>
                                    </button>
                                    <span className="font-mono text-[11px] text-[#7A7873]">
                                        {padIndex(activeImageIndex + 1)} / {padIndex(gallery.length)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => goToImage(activeImageIndex + 1)}
                                        aria-label="Next image"
                                        className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#111111] hover:opacity-70"
                                    >
                                        <span>NEXT</span>
                                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    </button>
                                </div>
                            )}
                        </div>

                        {gallery.length > 1 && (
                            <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-6">
                                {gallery.map((imgSrc, idx) => (
                                    <button
                                        key={`${imgSrc}-${idx}`}
                                        type="button"
                                        onClick={() => setActiveImageIndex(idx)}
                                        className={`aspect-square overflow-hidden border bg-[#EAE8E3] p-1.5 transition-colors cursor-pointer ${
                                            activeImageIndex === idx
                                                ? 'border-[#111111]'
                                                : 'border-[#DCD9D2] opacity-70 hover:opacity-100'
                                        }`}
                                    >
                                        <StudioAssetImage
                                            src={imgSrc}
                                            alt={`${product.name} thumbnail ${idx + 1}`}
                                            className="h-full w-full object-contain"
                                        />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Right: Product Info, Specs, Size Guide, Size Grid & Add to Bag */}
                    <div className="lg:col-span-5 flex flex-col justify-between">
                        <div>
                            <p className="text-[11px] uppercase tracking-[0.18em] text-[#7A7873]">
                                {product.eyebrow || product.category}
                            </p>
                            <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-bold uppercase tracking-[0.06em] text-[#111111] sm:text-4xl">
                                {product.name}
                            </h1>
                            <p className="mt-3 text-lg font-medium text-[#111111]">
                                {formatIdr(activePrice)}
                            </p>

                            {product.description && (
                                <p className="mt-5 text-sm leading-relaxed text-[#5C5A55]">
                                    {product.description}
                                </p>
                            )}

                            {/* Studio Specifications */}
                            <div className="mt-6 border-t border-[#DCD9D2] pt-5">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7A7873]">
                                    Archive Specifications
                                </p>
                                <dl className="mt-3 grid grid-cols-2 gap-y-2 text-xs">
                                    <dt className="text-[#7A7873]">SKU</dt>
                                    <dd className="font-mono text-[#111111]">{product.sku}</dd>
                                    <dt className="text-[#7A7873]">Category</dt>
                                    <dd className="uppercase text-[#111111]">{product.category}</dd>
                                    {product.weight && (
                                        <>
                                            <dt className="text-[#7A7873]">Weight</dt>
                                            <dd className="text-[#111111]">{product.weight} g</dd>
                                        </>
                                    )}
                                </dl>
                            </div>

                            {/* Size Selection */}
                            <div className="mt-7 border-t border-[#DCD9D2] pt-5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#111111]">
                                        SELECT SIZE
                                    </span>
                                    {sizePromptActive && (
                                        <span className="text-[11px] font-medium text-red-700">
                                            Pilih ukuran terlebih dahulu
                                        </span>
                                    )}
                                </div>

                                <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5">
                                    {variants.map((variant) => {
                                        const outOfStock = !variant.is_available || variant.stock <= 0;
                                        const isSelected = selectedVariantId === variant.id;

                                        return (
                                            <button
                                                key={variant.id}
                                                type="button"
                                                disabled={outOfStock}
                                                onClick={() => handleSelectSize(variant)}
                                                className={`border py-2.5 text-xs font-medium transition-colors ${
                                                    outOfStock
                                                        ? 'cursor-not-allowed border-[#E5E5E5] bg-[#F5F5F4] text-[#C8C5BD] line-through'
                                                        : isSelected
                                                          ? 'cursor-pointer border-[#111111] bg-[#111111] text-[#FFFFFF]'
                                                          : 'cursor-pointer border-[#DCD9D2] bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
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
                                className={`mt-6 flex w-full cursor-pointer items-center justify-center py-4 text-xs font-semibold uppercase tracking-[0.16em] transition-colors ${
                                    selectedVariant
                                        ? 'bg-[#111111] text-[#FFFFFF] hover:bg-[#1C1C1C]'
                                        : 'border border-[#DCD9D2] bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
                                }`}
                            >
                                {submitting
                                    ? t.sneakers.adding
                                    : selectedVariant
                                      ? 'ADD TO BAG'
                                      : 'SELECT A SIZE'}
                            </button>

                            {/* Size Guide */}
                            <div className="mt-7 border-t border-[#DCD9D2] pt-5">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7A7873]">
                                    Size Guide
                                </p>
                                {isFootwear ? (
                                    <table className="mt-3 w-full border-collapse text-left text-[11px]">
                                        <thead>
                                            <tr className="border-b border-[#DCD9D2] text-[#7A7873]">
                                                <th className="py-1.5 font-medium">EU</th>
                                                <th className="py-1.5 font-medium">US</th>
                                                <th className="py-1.5 font-medium">CM</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[#E5E5E5] text-[#111111]">
                                            {FOOTWEAR_SIZE_GUIDE.map((row) => (
                                                <tr key={row.eu}>
                                                    <td className="py-1.5 font-medium">{row.eu}</td>
                                                    <td className="py-1.5">{row.us}</td>
                                                    <td className="py-1.5">{row.cm}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                ) : (
                                    <table className="mt-3 w-full border-collapse text-left text-[11px]">
                                        <thead>
                                            <tr className="border-b border-[#DCD9D2] text-[#7A7873]">
                                                <th className="py-1.5 font-medium">Size</th>
                                                <th className="py-1.5 font-medium">Chest (cm)</th>
                                                <th className="py-1.5 font-medium">Length (cm)</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[#E5E5E5] text-[#111111]">
                                            {APPAREL_SIZE_GUIDE.map((row) => (
                                                <tr key={row.size}>
                                                    <td className="py-1.5 font-medium">{row.size}</td>
                                                    <td className="py-1.5">{row.chest}</td>
                                                    <td className="py-1.5">{row.length}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Related Products */}
                {relatedProducts.length > 0 && (
                    <section className="mt-16 border-t border-[#DCD9D2] pt-10">
                        <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#111111]">
                            Related Archive Pieces
                        </h2>
                        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                            {relatedProducts.map((item) => (
                                <Link
                                    key={item.id}
                                    href={`/products/${item.slug}`}
                                    className="group block border border-[#DCD9D2] bg-[#FFFFFF] p-4 transition-colors hover:border-[#111111]"
                                >
                                    <div className="aspect-square overflow-hidden bg-[#EFEFED] p-3">
                                        <StudioAssetImage
                                            src={item.primary_image}
                                            alt={item.name}
                                            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                                        />
                                    </div>
                                    <p className="mt-3 text-[10px] uppercase tracking-[0.14em] text-[#7A7873]">
                                        {item.eyebrow || item.category}
                                    </p>
                                    <h3 className="mt-0.5 truncate text-xs font-medium uppercase tracking-wide text-[#111111]">
                                        {item.name}
                                    </h3>
                                    <p className="mt-1 text-xs font-medium text-[#111111]">
                                        {formatIdr(item.price_idr)}
                                    </p>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}
            </main>
    );
}

export default function ProductDetail({ product, relatedProducts = [] }) {
    return (
        <StorefrontLayout>
            <Head title={product?.name || 'Product Detail'} />
            <ProductDetailContent product={product} relatedProducts={relatedProducts} />
        </StorefrontLayout>
    );
}
