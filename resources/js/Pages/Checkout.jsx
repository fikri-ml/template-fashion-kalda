import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, ShieldCheck, ShoppingBag } from 'lucide-react';
import ProductImage from '../Components/ProductImage';
import StorefrontLayout from '../Layouts/StorefrontLayout';
import { formatIdr } from '../utils/formatIdr';
import { titleCase } from '../utils/formatText';

export default function Checkout({ shippingOptions = [], paymentOptions = [] }) {
    const { bag, auth } = usePage().props;
    const items = bag?.items ?? [];
    const subtotalIdr = bag?.subtotal_idr ?? 0;

    const { data, setData, post, processing, errors } = useForm({
        customer_name: auth?.user?.name ?? '',
        customer_email: auth?.user?.email ?? '',
        customer_phone: '',
        shipping_address: '',
        shipping_city: 'Jakarta Selatan',
        shipping_postal_code: '',
        shipping_method: shippingOptions[0]?.code ?? 'regular',
        payment_method: paymentOptions[0]?.code ?? 'va_bca',
        notes: '',
    });

    const selectedShipping = shippingOptions.find((o) => o.code === data.shipping_method) ?? shippingOptions[0];
    const shippingCostIdr = Number(selectedShipping?.cost_idr ?? 0);
    const totalIdr = Number(subtotalIdr) + shippingCostIdr;

    const handleSubmit = (e) => {
        e.preventDefault();
        post('/checkout');
    };

    return (
        <StorefrontLayout>
            <Head title="Checkout" />

            <div className="mx-auto max-w-[1200px] px-6 py-10 md:px-10 md:py-14">
                <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
                    <div>
                        <p className="text-sm font-medium text-olive">Order desk</p>
                        <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.04em] text-ink md:text-4xl">
                            Checkout
                        </h1>
                        <p className="mt-2 text-sm text-muted">
                            Complete your details and we will prepare your order from the Jakarta studio.
                        </p>
                    </div>
                    <Link href="/" className="btn-quiet">
                        ← Continue shopping
                    </Link>
                </div>

                {errors.bag && (
                    <div className="mb-6 rounded-md border border-terracotta/20 bg-terracotta-soft px-4 py-3 text-sm text-terracotta">
                        {errors.bag}
                    </div>
                )}

                {items.length === 0 ? (
                    <div className="rounded-xl border border-line bg-surface p-12 text-center">
                        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-subtle text-muted">
                            <ShoppingBag className="h-6 w-6" strokeWidth={1.5} />
                        </span>
                        <h2 className="mt-4 text-lg font-medium text-ink">Your bag is empty</h2>
                        <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
                            Add a piece from the lookbook before heading to checkout.
                        </p>
                        <Link href="/" className="btn-primary mt-6">
                            Return to the lookbook
                        </Link>
                    </div>
                ) : (
                    <form
                        onSubmit={handleSubmit}
                        className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.15fr_0.85fr]"
                    >
                        <div className="space-y-5">
                            <section className="rounded-lg border border-line bg-surface p-6 md:p-7">
                                <h2 className="text-base font-semibold text-ink">Contact details</h2>
                                <p className="mt-1 text-sm text-muted">
                                    We will use these details for order updates and delivery.
                                </p>
                                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="sm:col-span-2">
                                        <label htmlFor="customer_name" className="field-label">
                                            Full name
                                        </label>
                                        <input
                                            id="customer_name"
                                            type="text"
                                            value={data.customer_name}
                                            onChange={(e) => setData('customer_name', e.target.value)}
                                            className="field-input"
                                            required
                                        />
                                        {errors.customer_name && (
                                            <p className="field-error">{errors.customer_name}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label htmlFor="customer_email" className="field-label">
                                            Email
                                        </label>
                                        <input
                                            id="customer_email"
                                            type="email"
                                            value={data.customer_email}
                                            onChange={(e) => setData('customer_email', e.target.value)}
                                            className="field-input"
                                            required
                                        />
                                        {errors.customer_email && (
                                            <p className="field-error">{errors.customer_email}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label htmlFor="customer_phone" className="field-label">
                                            Phone / WhatsApp
                                        </label>
                                        <input
                                            id="customer_phone"
                                            type="text"
                                            value={data.customer_phone}
                                            onChange={(e) => setData('customer_phone', e.target.value)}
                                            placeholder="0812…"
                                            className="field-input"
                                            required
                                        />
                                        {errors.customer_phone && (
                                            <p className="field-error">{errors.customer_phone}</p>
                                        )}
                                    </div>
                                </div>
                            </section>

                            <section className="rounded-lg border border-line bg-surface p-6 md:p-7">
                                <h2 className="text-base font-semibold text-ink">Delivery address</h2>
                                <p className="mt-1 text-sm text-muted">
                                    Please use the address where someone can receive the parcel.
                                </p>
                                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="sm:col-span-2">
                                        <label htmlFor="shipping_address" className="field-label">
                                            Street address
                                        </label>
                                        <textarea
                                            id="shipping_address"
                                            rows={3}
                                            value={data.shipping_address}
                                            onChange={(e) => setData('shipping_address', e.target.value)}
                                            className="field-input resize-none"
                                            required
                                        />
                                        {errors.shipping_address && (
                                            <p className="field-error">{errors.shipping_address}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label htmlFor="shipping_city" className="field-label">
                                            City
                                        </label>
                                        <input
                                            id="shipping_city"
                                            type="text"
                                            value={data.shipping_city}
                                            onChange={(e) => setData('shipping_city', e.target.value)}
                                            className="field-input"
                                            required
                                        />
                                        {errors.shipping_city && (
                                            <p className="field-error">{errors.shipping_city}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label htmlFor="shipping_postal_code" className="field-label">
                                            Postal code
                                        </label>
                                        <input
                                            id="shipping_postal_code"
                                            type="text"
                                            value={data.shipping_postal_code}
                                            onChange={(e) => setData('shipping_postal_code', e.target.value)}
                                            className="field-input"
                                            required
                                        />
                                        {errors.shipping_postal_code && (
                                            <p className="field-error">{errors.shipping_postal_code}</p>
                                        )}
                                    </div>

                                    <div className="sm:col-span-2">
                                        <label htmlFor="notes" className="field-label">
                                            Delivery notes <span className="font-normal text-muted">(optional)</span>
                                        </label>
                                        <input
                                            id="notes"
                                            type="text"
                                            value={data.notes}
                                            onChange={(e) => setData('notes', e.target.value)}
                                            className="field-input"
                                            placeholder="Gate code, preferred delivery time, or a note for the courier"
                                        />
                                    </div>
                                </div>
                            </section>

                            <section className="rounded-lg border border-line bg-surface p-6 md:p-7">
                                <h2 className="text-base font-semibold text-ink">Delivery method</h2>
                                <p className="mt-1 text-sm text-muted">Choose the pace that suits you.</p>
                                <div className="mt-4 space-y-2.5">
                                    {shippingOptions.map((opt) => (
                                        <label
                                            key={opt.code}
                                            className={`flex cursor-pointer items-center justify-between gap-4 rounded-md border px-4 py-3.5 transition-colors ${
                                                data.shipping_method === opt.code
                                                    ? 'border-olive bg-olive-soft/50'
                                                    : 'border-line-strong bg-surface hover:border-muted'
                                            }`}
                                        >
                                            <span className="flex items-center gap-3 text-sm font-medium text-ink">
                                                <input
                                                    type="radio"
                                                    name="shipping_method"
                                                    value={opt.code}
                                                    checked={data.shipping_method === opt.code}
                                                    onChange={(e) => setData('shipping_method', e.target.value)}
                                                    className="h-4 w-4 accent-olive"
                                                />
                                                {opt.label}
                                            </span>
                                            <span className="shrink-0 text-sm font-medium text-ink">
                                                {formatIdr(opt.cost_idr)}
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </section>

                            <section className="rounded-lg border border-line bg-surface p-6 md:p-7">
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <h2 className="text-base font-semibold text-ink">Payment</h2>
                                        <p className="mt-1 text-sm text-muted">
                                            This is a demo checkout. No real payment will be taken.
                                        </p>
                                    </div>
                                    <ShieldCheck className="h-5 w-5 shrink-0 text-olive" strokeWidth={1.7} />
                                </div>
                                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                    {paymentOptions.map((opt) => (
                                        <label
                                            key={opt.code}
                                            className={`flex cursor-pointer flex-col rounded-md border px-4 py-3.5 transition-colors ${
                                                data.payment_method === opt.code
                                                    ? 'border-olive bg-olive-soft/50'
                                                    : 'border-line-strong bg-surface hover:border-muted'
                                            }`}
                                        >
                                            <span className="flex items-center gap-2.5 text-sm font-medium text-ink">
                                                <input
                                                    type="radio"
                                                    name="payment_method"
                                                    value={opt.code}
                                                    checked={data.payment_method === opt.code}
                                                    onChange={(e) => setData('payment_method', e.target.value)}
                                                    className="h-4 w-4 accent-olive"
                                                />
                                                {opt.label}
                                            </span>
                                            <span className="mt-1 pl-6 text-xs text-muted">{opt.hint}</span>
                                        </label>
                                    ))}
                                </div>
                            </section>
                        </div>

                        <aside className="rounded-lg border border-line bg-surface p-6 md:p-7 lg:sticky lg:top-24">
                            <div className="flex items-center justify-between border-b border-line pb-4">
                                <h2 className="text-base font-semibold text-ink">Order summary</h2>
                                <span className="badge bg-subtle text-muted">{bag?.count ?? 0} items</span>
                            </div>

                            <div className="divide-y divide-line">
                                {items.map((item) => (
                                    <div key={item.key} className="flex items-center gap-3.5 py-4">
                                        <div className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-subtle">
                                            <ProductImage
                                                src={item.image}
                                                alt={item.name}
                                                className="h-full w-full object-contain p-1"
                                            />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium text-ink">
                                                {titleCase(item.name)}
                                            </p>
                                            <p className="mt-0.5 text-xs text-muted">
                                                Size {item.size_label} × {item.quantity}
                                            </p>
                                        </div>
                                        <span className="shrink-0 text-sm font-medium text-ink">
                                            {formatIdr(item.line_total_idr)}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-4 space-y-2.5 border-t border-line pt-4 text-sm">
                                <div className="flex justify-between text-muted">
                                    <span>Subtotal</span>
                                    <span className="text-ink">{formatIdr(subtotalIdr)}</span>
                                </div>
                                <div className="flex justify-between text-muted">
                                    <span>Delivery</span>
                                    <span className="text-ink">{formatIdr(shippingCostIdr)}</span>
                                </div>
                                <div className="flex justify-between border-t border-line pt-3 text-base font-semibold text-ink">
                                    <span>Total</span>
                                    <span>{formatIdr(totalIdr)}</span>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={processing}
                                className="btn-primary mt-6 w-full justify-between py-3.5"
                            >
                                <span>{processing ? 'Placing order…' : 'Place order'}</span>
                                <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                            </button>

                            <p className="mt-3 text-center text-xs text-muted">
                                By placing this order you agree to the studio’s demo checkout terms.
                            </p>
                        </aside>
                    </form>
                )}
            </div>
        </StorefrontLayout>
    );
}
