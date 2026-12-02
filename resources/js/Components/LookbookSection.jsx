import { router } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Maximize2, Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useBagDrawer } from '../Layouts/StorefrontLayout';
import { formatIdr } from '../utils/formatIdr';
import { titleCase } from '../utils/formatText';
import ProductImage from './ProductImage';

export default function LookbookSection({ looks = [] }) {
    const { openBag } = useBagDrawer();
    const [activeIndex, setActiveIndex] = useState(0);
    const [viewMode, setViewMode] = useState('lineup'); // 'lineup' | 'single'
    const [highlightedProductId, setHighlightedProductId] = useState(null);
    const [selectedVariants, setSelectedVariants] = useState({});
    const [submittingOutfit, setSubmittingOutfit] = useState(false);
    const [submittingItemId, setSubmittingItemId] = useState(null);

    const totalLooks = looks.length;
    const activeLook = looks[activeIndex] ?? looks[0] ?? null;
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

    if (!activeLook) {
        return null;
    }

    const pad = (n) => String(n).padStart(2, '0');

    const goToLook = (index) => {
        const clamped = (index + totalLooks) % totalLooks;
        setActiveIndex(clamped);
        setHighlightedProductId(null);
    };

    const handleSelectLookCard = (index) => {
        goToLook(index);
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

    const stepButtons = (
        <div className="flex items-center gap-2">
            <button
                type="button"
                onClick={() => goToLook(activeIndex - 1)}
                aria-label="Previous look"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface text-ink transition-colors hover:border-ink"
            >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.7} />
            </button>
            <button
                type="button"
                onClick={() => goToLook(activeIndex + 1)}
                aria-label="Next look"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface text-ink transition-colors hover:border-ink"
            >
                <ArrowRight className="h-4 w-4" strokeWidth={1.7} />
            </button>
        </div>
    );

    return (
        <section id="lookbook" className="border-b border-line bg-canvas">
            <div className="mx-auto max-w-[1440px] px-6 py-10 md:px-10 md:py-14">
                <div className="flex flex-wrap items-end justify-between gap-5">
                    <div>
                        <p className="text-sm font-medium text-olive">The edit</p>
                        <h1 className="mt-1.5 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-[-0.04em] text-ink md:text-5xl">
                            Try the look.
                        </h1>
                        <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
                            Styling notes from the studio, head to toe. Choose a piece or take the whole outfit.
                        </p>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="text-sm text-muted">
                            {pad(activeIndex + 1)} / {pad(totalLooks)}
                        </span>
                        {stepButtons}
                    </div>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_390px] lg:items-start">
                    <div>
                        {viewMode === 'lineup' ? (
                            <div className="overflow-hidden rounded-xl border border-line bg-surface">
                                <div className="relative flex min-h-[420px] items-center justify-center bg-subtle/70 p-6 sm:min-h-[500px] md:p-10">
                                    <ProductImage
                                        src={activeLook.hero_image}
                                        alt={activeLook.title}
                                        className="max-h-[520px] w-full object-contain"
                                    />

                                    <span className="absolute left-4 top-4 rounded-full border border-line bg-surface/90 px-3 py-1.5 text-xs font-medium text-muted backdrop-blur-sm">
                                        Look {activeLook.code}
                                    </span>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setViewMode('single');
                                            setHighlightedProductId(null);
                                        }}
                                        className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface/95 px-4 py-2 text-sm font-medium text-ink shadow-sm backdrop-blur-sm transition-colors hover:border-ink"
                                    >
                                        <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                                        Inspect look
                                    </button>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-5 py-4 md:px-6">
                                    <div>
                                        <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-[-0.02em] text-ink">
                                            {titleCase(activeLook.title)}
                                        </h2>
                                        {activeLook.subtitle && (
                                            <p className="mt-0.5 text-sm text-muted">{titleCase(activeLook.subtitle)}</p>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setViewMode('single');
                                            setHighlightedProductId(null);
                                        }}
                                        className="btn-quiet"
                                    >
                                        Shop this look
                                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} />
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="overflow-hidden rounded-xl border border-line bg-surface">
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 md:px-6">
                                    <div>
                                        <p className="text-xs font-medium text-olive">Look {activeLook.code}</p>
                                        <h2 className="mt-0.5 font-[family-name:var(--font-display)] text-xl font-semibold tracking-[-0.02em] text-ink">
                                            {titleCase(activeLook.title)}
                                        </h2>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {stepButtons}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setViewMode('lineup');
                                                setHighlightedProductId(null);
                                            }}
                                            aria-label="Close single look view"
                                            className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface text-ink transition-colors hover:border-ink"
                                        >
                                            <X className="h-4 w-4" strokeWidth={1.7} />
                                        </button>
                                    </div>
                                </div>

                                <div className="relative flex min-h-[440px] items-center justify-center bg-subtle/70 p-6 sm:min-h-[540px] md:p-10">
                                    <div className="relative w-full max-w-[400px]">
                                        <ProductImage
                                            src={activeLook.hero_image}
                                            alt={activeLook.title}
                                            className="h-full w-full object-contain"
                                        />

                                        {items.map((lookItem) => {
                                            const isHighlighted = highlightedProductId === lookItem.product_id;
                                            const chosenVariant = getChosenVariant(lookItem);
                                            const price =
                                                chosenVariant?.price_override_idr ??
                                                lookItem.product?.price_idr ??
                                                0;

                                            return (
                                                <div
                                                    key={lookItem.id}
                                                    style={{
                                                        left: `${lookItem.pin_x}%`,
                                                        top: `${lookItem.pin_y}%`,
                                                    }}
                                                    className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setHighlightedProductId(
                                                                isHighlighted ? null : lookItem.product_id,
                                                            )
                                                        }
                                                        aria-label={`Highlight ${lookItem.product?.name ?? 'piece'}`}
                                                        className={`flex h-7 w-7 items-center justify-center rounded-full border-2 shadow-sm transition-transform ${
                                                            isHighlighted
                                                                ? 'scale-110 border-olive bg-olive'
                                                                : 'border-white bg-ink/70 hover:scale-110 hover:bg-ink'
                                                        }`}
                                                    >
                                                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                                                    </button>

                                                    {isHighlighted && lookItem.product && (
                                                        <div className="absolute left-9 top-1/2 z-30 w-max max-w-[220px] -translate-y-1/2 rounded-md border border-line bg-surface px-3 py-2 shadow-[0_8px_24px_rgba(24,24,27,0.12)]">
                                                            <p className="text-xs font-medium text-ink">
                                                                {titleCase(lookItem.product.name)}
                                                            </p>
                                                            <p className="mt-0.5 text-[11px] text-muted">
                                                                {formatIdr(price)}
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="flex items-center justify-between border-t border-line px-5 py-4 text-sm text-muted md:px-6">
                                    <button
                                        type="button"
                                        onClick={() => goToLook(activeIndex - 1)}
                                        className="transition-colors hover:text-ink"
                                    >
                                        ← Previous
                                    </button>
                                    <span className="text-xs">Tap a pin to view the piece</span>
                                    <button
                                        type="button"
                                        onClick={() => goToLook(activeIndex + 1)}
                                        className="transition-colors hover:text-ink"
                                    >
                                        Next →
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="mt-4 rounded-xl border border-line bg-surface p-4">
                            <div className="flex items-center justify-between gap-3">
                                <p className="text-sm font-medium text-ink">The lineup</p>
                                <span className="text-xs text-muted">{totalLooks} looks</span>
                            </div>
                            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                                {looks.map((look, index) => {
                                    const isActive = index === activeIndex;

                                    return (
                                        <button
                                            key={look.id}
                                            type="button"
                                            onClick={() => handleSelectLookCard(index)}
                                            aria-label={`View look ${look.code} — ${look.title}`}
                                            aria-current={isActive ? 'true' : undefined}
                                            className={`group overflow-hidden rounded-md border bg-subtle transition-colors ${
                                                isActive
                                                    ? 'border-olive ring-1 ring-olive/20'
                                                    : 'border-line hover:border-muted'
                                            }`}
                                        >
                                            <span className="block aspect-[3/4] w-full">
                                                <ProductImage
                                                    src={look.hero_image}
                                                    alt={look.title}
                                                    className="h-full w-full object-contain p-1.5"
                                                />
                                            </span>
                                            <span
                                                className={`block px-1.5 pb-1.5 text-left text-[11px] ${
                                                    isActive ? 'font-medium text-olive' : 'text-muted'
                                                }`}
                                            >
                                                {look.code}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <aside className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface lg:sticky lg:top-24">
                        <div className="flex items-center justify-between border-b border-line px-5 py-4">
                            <h2 className="text-base font-semibold text-ink">In this look</h2>
                            <span className="badge bg-subtle text-muted">
                                {items.length} {items.length === 1 ? 'piece' : 'pieces'}
                            </span>
                        </div>

                        <div className="divide-y divide-line">
                            {items.length === 0 && (
                                <p className="px-5 py-8 text-sm text-muted">This look has no pieces yet.</p>
                            )}

                            {items.map((lookItem) => {
                                const product = lookItem.product;
                                if (!product) {
                                    return null;
                                }

                                const variants = product.variants ?? [];
                                const chosenVariant = getChosenVariant(lookItem);
                                const isHighlighted = highlightedProductId === product.id;
                                const isBusy = submittingItemId === lookItem.id;
                                const canAdd =
                                    chosenVariant && chosenVariant.is_available && chosenVariant.stock > 0;

                                return (
                                    <div
                                        key={lookItem.id}
                                        onMouseEnter={() => setHighlightedProductId(product.id)}
                                        onMouseLeave={() => setHighlightedProductId(null)}
                                        className={`flex gap-3.5 px-5 py-4 transition-colors ${
                                            isHighlighted ? 'bg-subtle/70' : 'bg-surface'
                                        }`}
                                    >
                                        <div className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-subtle">
                                            <ProductImage
                                                src={product.primary_image}
                                                alt={product.name}
                                                className="h-full w-full object-contain p-1"
                                            />
                                        </div>

                                        <div className="flex min-w-0 flex-1 flex-col">
                                            <div>
                                                <p className="text-[11px] text-muted">{titleCase(product.eyebrow)}</p>
                                                <h3 className="mt-0.5 truncate text-sm font-medium text-ink">
                                                    {titleCase(product.name)}
                                                </h3>
                                                <p className="mt-1 text-sm font-medium text-ink">
                                                    {formatIdr(chosenVariant?.price_override_idr ?? product.price_idr)}
                                                </p>
                                            </div>

                                            <div className="mt-3 flex items-center justify-between gap-2">
                                                <select
                                                    aria-label={`Select size for ${product.name}`}
                                                    value={chosenVariant?.id ?? ''}
                                                    onChange={(e) =>
                                                        setSelectedVariants((prev) => ({
                                                            ...prev,
                                                            [product.id]: Number(e.target.value),
                                                        }))
                                                    }
                                                    className="rounded-md border border-line-strong bg-surface px-2 py-1.5 text-xs font-medium text-ink focus:border-ink focus:outline-none"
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
                                                    className="inline-flex items-center gap-1.5 rounded-md border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    <Plus className="h-3 w-3" strokeWidth={2} />
                                                    <span>{isBusy ? 'Adding…' : 'Add'}</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="border-t border-line bg-surface px-5 py-5">
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-muted">Complete the look</span>
                                <span className="font-semibold text-ink">{formatIdr(outfitTotalIdr)}</span>
                            </div>

                            <button
                                type="button"
                                disabled={submittingOutfit || items.length === 0}
                                onClick={handleAddOutfit}
                                className="btn-primary mt-3.5 w-full justify-between"
                            >
                                <span>{submittingOutfit ? 'Adding outfit…' : 'Add outfit to bag'}</span>
                                <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                            </button>
                        </div>
                    </aside>
                </div>
            </div>
        </section>
    );
}
