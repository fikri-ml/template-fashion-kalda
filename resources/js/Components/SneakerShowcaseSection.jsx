import { router } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { useBagDrawer } from '../Layouts/StorefrontLayout';
import { formatIdr } from '../utils/formatIdr';
import { titleCase } from '../utils/formatText';
import ProductImage from './ProductImage';

export default function SneakerShowcaseSection({ sneakers = [] }) {
    const { openBag } = useBagDrawer();
    const [activeIndex, setActiveIndex] = useState(0);
    const [viewMode, setViewMode] = useState('runway'); // 'runway' | 'detail'
    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [selectedVariantByProduct, setSelectedVariantByProduct] = useState({});
    const [submitting, setSubmitting] = useState(false);

    if (!sneakers.length) {
        return null;
    }

    const total = sneakers.length;
    const activeSneaker = sneakers[activeIndex] ?? sneakers[0];
    const gallery = activeSneaker.gallery_images?.length
        ? activeSneaker.gallery_images
        : [activeSneaker.primary_image];
    const activeImage = gallery[activeImageIndex] ?? gallery[0];
    const variants = activeSneaker.variants ?? [];
    const selectedVariantId = selectedVariantByProduct[activeSneaker.id] ?? null;
    const selectedVariant = variants.find((v) => v.id === selectedVariantId) ?? null;

    const pad = (n) => String(n).padStart(2, '0');

    const switchSneaker = (nextIndex) => {
        const clamped = (nextIndex + total) % total;
        setActiveIndex(clamped);
        setActiveImageIndex(0);
    };

    const handleSelectSize = (variant) => {
        if (!variant.is_available || variant.stock <= 0) {
            return;
        }
        setSelectedVariantByProduct((prev) => ({
            ...prev,
            [activeSneaker.id]: variant.id,
        }));
    };

    const handleAddToBag = () => {
        if (!selectedVariant || selectedVariant.stock <= 0 || !selectedVariant.is_available) {
            return;
        }

        setSubmitting(true);
        router.post(
            '/bag/items',
            { product_variant_id: selectedVariant.id, quantity: 1 },
            {
                preserveScroll: true,
                onSuccess: () => openBag(),
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const sizeGrid = (
        <div className="grid grid-cols-4 gap-2">
            {variants.map((variant) => {
                const outOfStock = !variant.is_available || variant.stock <= 0;
                const isSelected = selectedVariantId === variant.id;

                return (
                    <button
                        key={variant.id}
                        type="button"
                        disabled={outOfStock}
                        onClick={() => handleSelectSize(variant)}
                        className={`rounded-md border py-2.5 text-sm font-medium transition-colors ${
                            outOfStock
                                ? 'cursor-not-allowed border-line bg-subtle text-[#B3B0A8] line-through'
                                : isSelected
                                  ? 'border-ink bg-ink text-white'
                                  : 'border-line-strong bg-surface text-ink hover:border-ink'
                        }`}
                    >
                        {variant.size_label}
                    </button>
                );
            })}
        </div>
    );

    return (
        <section id="sneakers" className="border-b border-line bg-surface">
            <div className="mx-auto max-w-[1440px] px-6 py-10 md:px-10 md:py-14">
                <div className="flex flex-wrap items-end justify-between gap-5">
                    <div>
                        <p className="text-sm font-medium text-olive">Footwear</p>
                        <h2 className="mt-1.5 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.04em] text-ink md:text-4xl">
                            The sneaker edit.
                        </h2>
                        <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
                            Low-profile silhouettes made for long days in the city. Unisex sizing, true to size.
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex rounded-full border border-line-strong bg-surface p-1">
                            <button
                                type="button"
                                onClick={() => setViewMode('runway')}
                                className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${
                                    viewMode === 'runway'
                                        ? 'bg-ink font-medium text-white'
                                        : 'text-muted hover:text-ink'
                                }`}
                            >
                                Gallery
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('detail')}
                                className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${
                                    viewMode === 'detail'
                                        ? 'bg-ink font-medium text-white'
                                        : 'text-muted hover:text-ink'
                                }`}
                            >
                                Details
                            </button>
                        </div>
                        <span className="text-sm text-muted">
                            {pad(activeIndex + 1)} / {pad(total)}
                        </span>
                    </div>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
                    <div>
                        {viewMode === 'runway' ? (
                            <div className="overflow-hidden rounded-xl border border-line bg-surface">
                                <div className="relative flex aspect-[4/3] items-center justify-center bg-subtle/70 p-8 md:p-12">
                                    <ProductImage
                                        src={activeSneaker.primary_image}
                                        alt={activeSneaker.name}
                                        className="h-full w-full object-contain"
                                    />
                                    <span className="absolute left-4 top-4 rounded-full border border-line bg-surface/90 px-3 py-1.5 text-xs font-medium text-muted backdrop-blur-sm">
                                        {titleCase(activeSneaker.eyebrow)}
                                    </span>
                                    <span className="absolute right-4 top-4 rounded-full border border-line bg-surface/90 px-3 py-1.5 text-xs font-medium text-muted backdrop-blur-sm">
                                        {pad(activeIndex + 1)} / {pad(total)}
                                    </span>
                                </div>

                                <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
                                    <div>
                                        <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-[-0.02em] text-ink">
                                            {titleCase(activeSneaker.name)}
                                        </h3>
                                        <p className="mt-0.5 text-sm text-muted">{formatIdr(activeSneaker.price_idr)}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => switchSneaker(activeIndex - 1)}
                                            aria-label="Previous sneaker"
                                            className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink"
                                        >
                                            <ArrowLeft className="h-4 w-4" strokeWidth={1.7} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => switchSneaker(activeIndex + 1)}
                                            aria-label="Next sneaker"
                                            className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink"
                                        >
                                            <ArrowRight className="h-4 w-4" strokeWidth={1.7} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="overflow-hidden rounded-xl border border-line bg-surface">
                                <div className="flex aspect-[4/3] items-center justify-center bg-subtle/70 p-6 md:p-10">
                                    <ProductImage
                                        src={activeImage}
                                        alt={`${activeSneaker.name} angle ${activeImageIndex + 1}`}
                                        className="h-full w-full object-contain"
                                    />
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-5 py-4">
                                    <div className="flex items-center gap-2">
                                        {gallery.map((imgSrc, idx) => {
                                            const isActiveThumb = idx === activeImageIndex;
                                            return (
                                                <button
                                                    key={`${activeSneaker.id}-thumb-${idx}`}
                                                    type="button"
                                                    onClick={() => setActiveImageIndex(idx)}
                                                    aria-label={`View angle ${idx + 1}`}
                                                    className={`h-14 w-16 overflow-hidden rounded-md border bg-subtle transition-colors ${
                                                        isActiveThumb
                                                            ? 'border-olive ring-1 ring-olive/20'
                                                            : 'border-line hover:border-muted'
                                                    }`}
                                                >
                                                    <ProductImage
                                                        src={imgSrc}
                                                        alt={`${activeSneaker.name} thumbnail ${idx + 1}`}
                                                        className="h-full w-full object-contain p-1"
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
                                            className="flex h-8 w-8 items-center justify-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink"
                                        >
                                            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.7} />
                                        </button>
                                        <span className="text-sm text-muted">
                                            {pad(activeIndex + 1)} / {pad(total)}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => switchSneaker(activeIndex + 1)}
                                            aria-label="Next sneaker"
                                            className="flex h-8 w-8 items-center justify-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink"
                                        >
                                            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="mt-4 rounded-xl border border-line bg-surface p-4">
                            <div className="flex items-center justify-between gap-3">
                                <p className="text-sm font-medium text-ink">In the edit</p>
                                <span className="text-xs text-muted">{total} styles</span>
                            </div>
                            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                                {sneakers.map((sneaker, index) => {
                                    const isActive = index === activeIndex;

                                    return (
                                        <button
                                            key={sneaker.id}
                                            type="button"
                                            onClick={() => switchSneaker(index)}
                                            aria-label={`View ${sneaker.name}`}
                                            aria-current={isActive ? 'true' : undefined}
                                            className={`overflow-hidden rounded-md border bg-subtle transition-colors ${
                                                isActive
                                                    ? 'border-olive ring-1 ring-olive/20'
                                                    : 'border-line hover:border-muted'
                                            }`}
                                        >
                                            <span className="block aspect-[4/3] w-full">
                                                <ProductImage
                                                    src={sneaker.primary_image}
                                                    alt={sneaker.name}
                                                    className="h-full w-full object-contain p-1.5"
                                                />
                                            </span>
                                            <span
                                                className={`block truncate px-2 pb-2 text-left text-[11px] ${
                                                    isActive ? 'font-medium text-olive' : 'text-muted'
                                                }`}
                                            >
                                                {titleCase(sneaker.name)}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <aside className="rounded-xl border border-line bg-surface p-6 md:p-7 lg:sticky lg:top-24">
                        <p className="text-xs font-medium text-olive">{titleCase(activeSneaker.eyebrow)}</p>
                        <h3 className="mt-1.5 font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.03em] text-ink">
                            {titleCase(activeSneaker.name)}
                        </h3>
                        <p className="mt-2 text-lg font-medium text-ink">
                            {formatIdr(selectedVariant?.price_override_idr ?? activeSneaker.price_idr)}
                        </p>

                        {activeSneaker.description && (
                            <p className="mt-3 text-sm leading-relaxed text-muted">{activeSneaker.description}</p>
                        )}

                        <div className="mt-6 border-t border-line pt-5">
                            <div className="mb-3 flex items-center justify-between">
                                <span className="text-sm font-medium text-ink">Select size</span>
                                {selectedVariant && (
                                    <span className="badge bg-olive-soft text-olive">
                                        {selectedVariant.stock > 0
                                            ? `${selectedVariant.stock} in stock`
                                            : 'Sold out'}
                                    </span>
                                )}
                            </div>

                            {sizeGrid}

                            <p className="mt-2.5 text-xs text-muted">
                                Sizes shown are unisex EU. Need help? Write to hello@kalda.id.
                            </p>
                        </div>

                        <button
                            type="button"
                            disabled={!selectedVariant || submitting}
                            onClick={handleAddToBag}
                            className="btn-primary mt-5 w-full py-3.5"
                        >
                            {submitting
                                ? 'Adding to bag…'
                                : selectedVariant
                                  ? 'Add to bag'
                                  : 'Select a size'}
                        </button>

                        <button
                            type="button"
                            onClick={() => setViewMode(viewMode === 'runway' ? 'detail' : 'runway')}
                            className="btn-quiet mt-4 w-full justify-center"
                        >
                            {viewMode === 'runway' ? 'View full details' : 'Back to gallery'}
                            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </button>
                    </aside>
                </div>
            </div>
        </section>
    );
}
