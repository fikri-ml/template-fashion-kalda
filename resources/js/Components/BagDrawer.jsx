import { Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { formatIdr } from '../utils/formatIdr';
import { titleCase } from '../utils/formatText';
import ProductImage from './ProductImage';

export default function BagDrawer({ open, onClose }) {
    const { bag } = usePage().props;
    const items = bag?.items ?? [];
    const count = bag?.count ?? 0;
    const subtotalIdr = bag?.subtotal_idr ?? 0;
    const [pendingKey, setPendingKey] = useState(null);

    if (!open) {
        return null;
    }

    const updateQuantity = (item, nextQty) => {
        setPendingKey(item.key);
        router.patch(
            `/bag/items/${item.key}`,
            { quantity: nextQty },
            {
                preserveScroll: true,
                preserveState: true,
                onFinish: () => setPendingKey(null),
            },
        );
    };

    const updateVariant = (item, newVariantId) => {
        setPendingKey(item.key);
        router.patch(
            `/bag/items/${item.key}`,
            { product_variant_id: Number(newVariantId) },
            {
                preserveScroll: true,
                preserveState: true,
                onFinish: () => setPendingKey(null),
            },
        );
    };

    const removeItem = (item) => {
        setPendingKey(item.key);
        router.delete(`/bag/items/${item.key}`, {
            preserveScroll: true,
            preserveState: true,
            onFinish: () => setPendingKey(null),
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping bag">
            <div className="fixed inset-0 bg-ink/25 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />

            <aside className="relative z-10 flex h-full w-full max-w-[420px] flex-col border-l border-line bg-canvas">
                <div className="flex items-center justify-between border-b border-line bg-surface px-6 py-5">
                    <div className="flex items-center gap-2.5">
                        <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-[-0.02em] text-ink">
                            Your bag
                        </h2>
                        <span className="badge bg-subtle text-muted">{count}</span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close bag"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink hover:bg-subtle"
                    >
                        <X className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-5">
                    {items.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-subtle text-muted">
                                <ShoppingBag className="h-6 w-6" strokeWidth={1.5} />
                            </span>
                            <p className="mt-4 text-base font-medium text-ink">Your bag is empty</p>
                            <p className="mt-1.5 max-w-[260px] text-sm leading-relaxed text-muted">
                                Add a single piece or a complete editorial look to get started.
                            </p>
                            <Link href="/#lookbook" onClick={onClose} className="btn-secondary mt-6">
                                Browse the lookbook
                            </Link>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {items.map((item) => {
                                const isBusy = pendingKey === item.key;

                                return (
                                    <div
                                        key={item.key}
                                        className={`rounded-lg border border-line bg-surface p-3.5 transition-opacity ${
                                            isBusy ? 'opacity-50' : 'opacity-100'
                                        }`}
                                    >
                                        <div className="flex gap-3.5">
                                            <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-subtle">
                                                <ProductImage
                                                    src={item.image}
                                                    alt={item.name}
                                                    className="h-full w-full object-contain p-1.5"
                                                />
                                            </div>

                                            <div className="flex min-w-0 flex-1 flex-col">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="text-[11px] text-muted">{titleCase(item.eyebrow)}</p>
                                                        <h3 className="mt-0.5 truncate text-sm font-medium text-ink">
                                                            {titleCase(item.name)}
                                                        </h3>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => removeItem(item)}
                                                        aria-label={`Remove ${item.name}`}
                                                        className="rounded-md p-1 text-muted transition-colors hover:bg-terracotta-soft hover:text-terracotta"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                                                    </button>
                                                </div>
                                                <p className="mt-1 text-sm font-medium text-ink">
                                                    {formatIdr(item.unit_price_idr)}
                                                </p>

                                                <div className="mt-auto flex items-end justify-between gap-3 pt-3">
                                                    <label className="flex items-center gap-1.5 text-xs text-muted">
                                                        <span>Size</span>
                                                        <select
                                                            aria-label={`Size for ${item.name}`}
                                                            disabled={isBusy}
                                                            value={item.product_variant_id}
                                                            onChange={(e) => updateVariant(item, e.target.value)}
                                                            className="rounded-md border border-line-strong bg-surface px-2 py-1 text-xs font-medium text-ink focus:border-ink focus:outline-none"
                                                        >
                                                            {item.available_variants?.map((variant) => (
                                                                <option
                                                                    key={variant.id}
                                                                    value={variant.id}
                                                                    disabled={!variant.is_available}
                                                                >
                                                                    {variant.size_label}
                                                                    {!variant.is_available ? ' (Out)' : ''}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </label>

                                                    <div className="flex items-center rounded-md border border-line-strong bg-surface">
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() => updateQuantity(item, item.quantity - 1)}
                                                            aria-label="Decrease quantity"
                                                            className="flex h-7 w-7 items-center justify-center text-ink transition-colors hover:bg-subtle disabled:opacity-40"
                                                        >
                                                            <Minus className="h-3 w-3" strokeWidth={1.8} />
                                                        </button>
                                                        <span className="w-7 text-center text-xs font-medium text-ink">
                                                            {item.quantity}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            disabled={isBusy || item.quantity >= item.stock}
                                                            onClick={() => updateQuantity(item, item.quantity + 1)}
                                                            aria-label="Increase quantity"
                                                            className="flex h-7 w-7 items-center justify-center text-ink transition-colors hover:bg-subtle disabled:opacity-35"
                                                        >
                                                            <Plus className="h-3 w-3" strokeWidth={1.8} />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {items.length > 0 && (
                    <div className="border-t border-line bg-surface px-6 py-5">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-muted">Subtotal</span>
                            <span className="font-semibold text-ink">{formatIdr(subtotalIdr)}</span>
                        </div>
                        <p className="mt-1 text-xs text-muted">Shipping and taxes are calculated at checkout.</p>
                        <Link
                            href="/checkout"
                            onClick={onClose}
                            className="btn-primary mt-4 w-full justify-between"
                        >
                            <span>Continue to checkout</span>
                            <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                        </Link>
                    </div>
                )}
            </aside>
        </div>
    );
}
