import { Link, usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import { useCart } from '../Contexts/CartContext';
import { useLanguage } from '../Contexts/LanguageContext';
import { formatIdr } from '../utils/formatIdr';
import StudioAssetImage from './StudioAssetImage';

const getSizeOptions = (item) => {
    const variants = Array.isArray(item.available_variants) ? item.available_variants : [];
    const options = variants.filter(
        (variant) => variant.is_available !== false && Number(variant.stock) > 0,
    );

    if (!options.some((variant) => variant.size_label === item.size_label)) {
        options.unshift({
            id: item.product_variant_id ?? item.key,
            size_label: item.size_label,
            stock: item.stock ?? 1,
            is_available: true,
        });
    }

    return options;
};

export default function CartDrawer() {
    const { auth } = usePage().props;
    const { t } = useLanguage();
    const {
        items,
        count,
        subtotalIdr,
        isOpen,
        pendingKey,
        closeCart,
        requireLoginForPurchase,
        updateQuantity,
        updateItemSize,
        removeItem,
        buildWhatsAppCheckoutUrl,
    } = useCart();

    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                closeCart();
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, closeCart]);

    return (
        <div
            className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-300 ${
                isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
            }`}
            role="dialog"
            aria-modal="true"
            aria-label="Shopping Bag"
            aria-hidden={!isOpen}
        >
            <div
                className="fixed inset-0 bg-black/40 transition-opacity duration-300"
                onClick={closeCart}
            />

            <aside
                className={`relative z-10 flex h-full w-full max-w-md flex-col rounded-none border-l border-black/15 bg-[#F8F8F6] text-[#111111] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isOpen ? 'translate-x-0' : 'translate-x-full'
                }`}
            >
                <div className="flex items-center justify-between border-b border-black/15 bg-[#F8F8F6] px-6 py-5">
                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold uppercase tracking-[0.12em] text-[#111111]">
                        {t.cart.yourBag} ({count})
                    </h2>
                    <button
                        type="button"
                        onClick={closeCart}
                        aria-label="Close bag"
                        className="cursor-pointer rounded-none font-mono text-[11px] uppercase tracking-[0.18em] text-[#111111] transition-opacity hover:opacity-60"
                    >
                        {t.cart.close}
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-black/15 bg-[#F8F8F6]">
                    {items.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
                            <p className="font-mono text-xs uppercase tracking-[0.2em] text-black/60">
                                {t.cart.emptyTitle}
                            </p>
                            <p className="mt-2 max-w-xs text-xs leading-relaxed text-black/55">
                                {t.cart.emptyDesc}
                            </p>
                            <button
                                type="button"
                                onClick={closeCart}
                                className="mt-6 cursor-pointer rounded-none border border-black/25 bg-[#E8E6DF] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-[#111111] transition-colors hover:border-black hover:bg-[#111111] hover:text-[#F8F8F6]"
                            >
                                {t.cart.continueBrowsing}
                            </button>
                        </div>
                    ) : (
                        items.map((item) => {
                            const isBusy = pendingKey === item.key;
                            const sizeOptions = getSizeOptions(item);

                            return (
                                <div
                                    key={item.key}
                                    className={`flex gap-4 px-6 py-5 transition-opacity ${
                                        isBusy ? 'opacity-50' : 'opacity-100'
                                    }`}
                                >
                                    <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-none border border-black/15 bg-[#E8E6DF]">
                                        <StudioAssetImage
                                            src={item.image}
                                            alt={item.name}
                                            className="h-full w-full p-1.5"
                                        />
                                    </div>

                                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                                        <div>
                                            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-black/45">
                                                {item.eyebrow}
                                            </p>
                                            <h3 className="mt-0.5 truncate text-xs font-semibold uppercase tracking-[0.08em] text-[#111111]">
                                                {item.name}
                                            </h3>
                                            <label className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-black/65">
                                                <span>{t.cart.sizeLabel}:</span>
                                                <select
                                                    value={item.size_label}
                                                    onChange={(event) =>
                                                        updateItemSize(
                                                            item.key,
                                                            item.size_label,
                                                            event.target.value,
                                                        )
                                                    }
                                                    disabled={isBusy}
                                                    aria-label={`${t.cart.sizeLabel} ${item.name}`}
                                                    className="border border-black/20 bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111111] focus:border-[#111111] focus:outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                                                >
                                                    {sizeOptions.map((variant) => (
                                                        <option
                                                            key={`${item.key}-${variant.id ?? variant.size_label}`}
                                                            value={variant.size_label}
                                                        >
                                                            {variant.size_label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                            <p className="mt-1.5 text-xs font-semibold tracking-tight text-[#111111]">
                                                {formatIdr(item.unit_price_idr)}
                                            </p>
                                        </div>

                                        <div className="mt-3 flex items-center justify-between gap-3">
                                            <div className="inline-flex items-center divide-x divide-black/20 rounded-none border border-black/25 bg-[#F8F8F6]">
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => updateQuantity(item.key, item.quantity - 1)}
                                                    aria-label="Decrease quantity"
                                                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-none font-mono text-xs text-[#111111] transition-colors hover:bg-[#E8E6DF] disabled:opacity-35"
                                                >
                                                    -
                                                </button>
                                                <span className="w-8 text-center font-mono text-xs font-medium text-[#111111]">
                                                    {item.quantity}
                                                </span>
                                                <button
                                                    type="button"
                                                    disabled={isBusy || item.quantity >= item.stock}
                                                    onClick={() => updateQuantity(item.key, item.quantity + 1)}
                                                    aria-label="Increase quantity"
                                                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-none font-mono text-xs text-[#111111] transition-colors hover:bg-[#E8E6DF] disabled:opacity-35"
                                                >
                                                    +
                                                </button>
                                            </div>

                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                onClick={() => removeItem(item.key)}
                                                aria-label={`Remove ${item.name}`}
                                                className="cursor-pointer rounded-none font-mono text-[10px] uppercase tracking-[0.18em] text-black/55 underline underline-offset-4 transition-colors hover:text-[#111111] disabled:opacity-40"
                                            >
                                                {t.cart.remove}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {items.length > 0 && (
                    <div className="border-t border-black/15 bg-[#E8E6DF] px-6 py-5">
                        <div className="flex items-center justify-between">
                            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-black/60">
                                {t.cart.subtotal}
                            </span>
                            <span className="text-base font-semibold tracking-tight text-[#111111]">
                                {formatIdr(subtotalIdr)}
                            </span>
                        </div>
                        <p className="mt-1 text-[11px] text-black/55">
                            {t.cart.shippingNote}
                        </p>
                        <Link
                            href="/checkout"
                            onClick={(e) => {
                                if (!auth?.member) {
                                    e.preventDefault();
                                    closeCart();
                                    requireLoginForPurchase({ type: 'checkout', url: '/checkout' });
                                    return;
                                }
                                closeCart();
                            }}
                            className="mt-4 flex w-full items-center justify-between rounded-none bg-[#111111] px-5 py-4 text-xs font-medium uppercase tracking-[0.18em] text-[#F8F8F6] transition-opacity hover:opacity-85"
                        >
                            <span>{t.cart.proceedCheckout}</span>
                            <span>→</span>
                        </Link>
                        <a
                            href={buildWhatsAppCheckoutUrl()}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                                if (!auth?.member) {
                                    e.preventDefault();
                                    closeCart();
                                    requireLoginForPurchase({ type: 'checkout', url: '/checkout' });
                                }
                            }}
                            className="mt-2.5 flex w-full items-center justify-between rounded-none border border-black/30 bg-transparent px-5 py-3 font-mono text-[11px] uppercase tracking-[0.16em] text-[#111111] transition-colors hover:border-black hover:bg-black/5"
                        >
                            <span>{t.cart.checkoutWa}</span>
                            <span>↗</span>
                        </a>
                    </div>
                )}
            </aside>
        </div>
    );
}
