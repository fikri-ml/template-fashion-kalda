import { Link, router, usePage } from '@inertiajs/react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { formatIdr } from '../utils/formatIdr';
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
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag">
            <div
                className="fixed inset-0 bg-[#111111]/25 transition-opacity"
                onClick={onClose}
            />

            <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FFFFFF] border-l border-[#E5E5E5]">
                <div className="flex items-center justify-between border-b border-[#E5E5E5] px-6 py-5">
                    <div>
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#7A7873]">
                            Selection
                        </p>
                        <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold uppercase tracking-tight text-[#111111]">
                            Bag ({count})
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close bag"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DCDAD5] text-[#111111] transition-colors hover:bg-[#F5F5F4]"
                    >
                        <X className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-[#E5E5E5]">
                    {items.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                            <p className="text-xs uppercase tracking-[0.16em] text-[#7A7873]">
                                Your bag is empty
                            </p>
                            <p className="mt-2 max-w-xs text-xs text-[#7A7873] leading-relaxed">
                                Select an individual piece or add a complete editorial look to begin.
                            </p>
                        </div>
                    ) : (
                        items.map((item) => {
                            const isBusy = pendingKey === item.key;

                            return (
                                <div
                                    key={item.key}
                                    className={`flex gap-4 py-5 transition-opacity ${isBusy ? 'opacity-50' : 'opacity-100'}`}
                                >
                                    <div className="h-24 w-20 shrink-0 bg-[#EFEFED] border border-[#E5E5E5] overflow-hidden flex items-center justify-center">
                                        <ProductImage
                                            src={item.image}
                                            alt={item.name}
                                            className="h-full w-full object-contain p-1.5"
                                        />
                                    </div>

                                    <div className="flex flex-1 flex-col justify-between min-w-0">
                                        <div>
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#7A7873]">
                                                        {item.eyebrow}
                                                    </p>
                                                    <h3 className="mt-0.5 truncate text-xs font-medium uppercase tracking-wide text-[#111111]">
                                                        {item.name}
                                                    </h3>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => removeItem(item)}
                                                    aria-label={`Remove ${item.name}`}
                                                    className="text-[#7A7873] hover:text-[#111111] transition-colors p-0.5"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                                </button>
                                            </div>
                                            <p className="mt-1 text-xs font-medium text-[#111111]">
                                                {formatIdr(item.unit_price_idr)}
                                            </p>
                                        </div>

                                        <div className="mt-3 flex items-center justify-between gap-3">
                                            <label className="flex items-center gap-1.5 text-[11px] text-[#7A7873]">
                                                <span className="uppercase tracking-wider">Size</span>
                                                <select
                                                    aria-label={`Size for ${item.name}`}
                                                    disabled={isBusy}
                                                    value={item.product_variant_id}
                                                    onChange={(e) => updateVariant(item, e.target.value)}
                                                    className="border border-[#DCDAD5] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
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

                                            <div className="flex items-center border border-[#DCDAD5]">
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => updateQuantity(item, item.quantity - 1)}
                                                    aria-label="Decrease quantity"
                                                    className="flex h-7 w-7 items-center justify-center text-[#111111] hover:bg-[#F5F5F4] transition-colors"
                                                >
                                                    <Minus className="h-3 w-3" strokeWidth={1.5} />
                                                </button>
                                                <span className="w-7 text-center text-xs font-medium text-[#111111]">
                                                    {item.quantity}
                                                </span>
                                                <button
                                                    type="button"
                                                    disabled={isBusy || item.quantity >= item.stock}
                                                    onClick={() => updateQuantity(item, item.quantity + 1)}
                                                    aria-label="Increase quantity"
                                                    className="flex h-7 w-7 items-center justify-center text-[#111111] hover:bg-[#F5F5F4] disabled:opacity-35 transition-colors"
                                                >
                                                    <Plus className="h-3 w-3" strokeWidth={1.5} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {items.length > 0 && (
                    <div className="border-t border-[#E5E5E5] bg-[#F5F5F4] px-6 py-5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="uppercase tracking-[0.14em] text-[#7A7873]">Subtotal</span>
                            <span className="text-sm font-semibold text-[#111111]">
                                {formatIdr(subtotalIdr)}
                            </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#7A7873]">
                            Shipping calculated at checkout.
                        </p>
                        <Link
                            href="/checkout"
                            onClick={onClose}
                            className="mt-4 flex w-full items-center justify-between bg-[#111111] px-5 py-3.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FFFFFF] transition-colors hover:bg-[#1C1C1C]"
                        >
                            <span>Proceed to Checkout</span>
                            <span>→</span>
                        </Link>
                    </div>
                )}
            </aside>
        </div>
    );
}
