import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import { useToast } from '../Contexts/ToastContext';
import StorefrontLayout from '../Layouts/StorefrontLayout';
import { formatIdr } from '../utils/formatIdr';

export default function Checkout({ shippingOptions = [], paymentOptions = [] }) {
    const { bag, auth } = usePage().props;
    const { toast } = useToast();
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

    useEffect(() => {
        if (!auth?.user) {
            return;
        }

        if (!data.customer_name && auth.user.name) {
            setData('customer_name', auth.user.name);
        }
        if (!data.customer_email && auth.user.email) {
            setData('customer_email', auth.user.email);
        }
    }, [auth?.user?.id]);

    const selectedShipping = shippingOptions.find((o) => o.code === data.shipping_method) ?? shippingOptions[0];
    const shippingCostIdr = Number(selectedShipping?.cost_idr ?? 0);
    const totalIdr = Number(subtotalIdr) + shippingCostIdr;

    const handleSubmit = (e) => {
        e.preventDefault();
        post('/checkout', {
            onSuccess: () => {
                toast({
                    type: 'success',
                    title: 'BERHASIL',
                    message: 'Pesanan berhasil dibuat.',
                });
            },
        });
    };

    return (
        <StorefrontLayout>
            <Head title="Checkout" />

            <div className="mx-auto max-w-[1200px] px-6 py-10 md:px-10 md:py-14">
                <div className="mb-8 flex items-end justify-between border-b border-[#E5E5E5] pb-5">
                    <div>
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#7A7873]">
                            KALDA Order Desk
                        </p>
                        <h1 className="mt-1 font-[family-name:var(--font-display)] text-4xl font-semibold uppercase tracking-tight text-[#111111]">
                            Checkout
                        </h1>
                    </div>
                    <Link
                        href="/"
                        className="text-xs uppercase tracking-[0.14em] text-[#7A7873] hover:text-[#111111]"
                    >
                        ← Continue shopping
                    </Link>
                </div>

                {errors.bag && (
                    <div className="mb-6 border border-[#111111] bg-[#FFFFFF] px-4 py-3 text-xs text-[#111111]">
                        {errors.bag}
                    </div>
                )}

                {items.length === 0 ? (
                    <div className="border border-[#E5E5E5] bg-[#FFFFFF] p-12 text-center">
                        <p className="text-xs uppercase tracking-[0.16em] text-[#7A7873]">
                            Your bag is currently empty
                        </p>
                        <Link
                            href="/"
                            className="mt-5 inline-block bg-[#111111] px-6 py-3 text-xs font-medium uppercase tracking-[0.14em] text-[#FFFFFF]"
                        >
                            Return to Lookbook
                        </Link>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-10 items-start">
                        {/* Left Form */}
                        <div className="space-y-8 bg-[#FFFFFF] border border-[#E5E5E5] p-6 md:p-8">
                            <section>
                                <h2 className="text-xs font-medium uppercase tracking-[0.16em] text-[#111111] border-b border-[#E5E5E5] pb-3 mb-5">
                                    01. Recipient Details
                                </h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="sm:col-span-2">
                                        <label className="block text-[11px] uppercase tracking-wider text-[#7A7873] mb-1.5">
                                            Full Name
                                        </label>
                                        <input
                                            type="text"
                                            value={data.customer_name}
                                            onChange={(e) => setData('customer_name', e.target.value)}
                                            className="w-full border border-[#DCDAD5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                                            required
                                        />
                                        {errors.customer_name && <p className="mt-1 text-xs text-red-700">{errors.customer_name}</p>}
                                    </div>

                                    <div>
                                        <label className="block text-[11px] uppercase tracking-wider text-[#7A7873] mb-1.5">
                                            Email
                                        </label>
                                        <input
                                            type="email"
                                            value={data.customer_email}
                                            onChange={(e) => setData('customer_email', e.target.value)}
                                            className="w-full border border-[#DCDAD5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                                            required
                                        />
                                        {errors.customer_email && <p className="mt-1 text-xs text-red-700">{errors.customer_email}</p>}
                                    </div>

                                    <div>
                                        <label className="block text-[11px] uppercase tracking-wider text-[#7A7873] mb-1.5">
                                            Phone / WhatsApp
                                        </label>
                                        <input
                                            type="text"
                                            value={data.customer_phone}
                                            onChange={(e) => setData('customer_phone', e.target.value)}
                                            placeholder="0812..."
                                            className="w-full border border-[#DCDAD5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                                            required
                                        />
                                        {errors.customer_phone && <p className="mt-1 text-xs text-red-700">{errors.customer_phone}</p>}
                                    </div>
                                </div>
                            </section>

                            <section>
                                <h2 className="text-xs font-medium uppercase tracking-[0.16em] text-[#111111] border-b border-[#E5E5E5] pb-3 mb-5">
                                    02. Shipping Address
                                </h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="sm:col-span-2">
                                        <label className="block text-[11px] uppercase tracking-wider text-[#7A7873] mb-1.5">
                                            Street Address
                                        </label>
                                        <textarea
                                            rows={3}
                                            value={data.shipping_address}
                                            onChange={(e) => setData('shipping_address', e.target.value)}
                                            className="w-full border border-[#DCDAD5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                                            required
                                        />
                                        {errors.shipping_address && <p className="mt-1 text-xs text-red-700">{errors.shipping_address}</p>}
                                    </div>

                                    <div>
                                        <label className="block text-[11px] uppercase tracking-wider text-[#7A7873] mb-1.5">
                                            City
                                        </label>
                                        <input
                                            type="text"
                                            value={data.shipping_city}
                                            onChange={(e) => setData('shipping_city', e.target.value)}
                                            className="w-full border border-[#DCDAD5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                                            required
                                        />
                                        {errors.shipping_city && <p className="mt-1 text-xs text-red-700">{errors.shipping_city}</p>}
                                    </div>

                                    <div>
                                        <label className="block text-[11px] uppercase tracking-wider text-[#7A7873] mb-1.5">
                                            Postal Code
                                        </label>
                                        <input
                                            type="text"
                                            value={data.shipping_postal_code}
                                            onChange={(e) => setData('shipping_postal_code', e.target.value)}
                                            className="w-full border border-[#DCDAD5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                                            required
                                        />
                                        {errors.shipping_postal_code && <p className="mt-1 text-xs text-red-700">{errors.shipping_postal_code}</p>}
                                    </div>

                                    <div className="sm:col-span-2">
                                        <label className="block text-[11px] uppercase tracking-wider text-[#7A7873] mb-1.5">
                                            Delivery Notes (Optional)
                                        </label>
                                        <input
                                            type="text"
                                            value={data.notes}
                                            onChange={(e) => setData('notes', e.target.value)}
                                            className="w-full border border-[#DCDAD5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                                        />
                                    </div>
                                </div>
                            </section>

                            <section>
                                <h2 className="text-xs font-medium uppercase tracking-[0.16em] text-[#111111] border-b border-[#E5E5E5] pb-3 mb-5">
                                    03. Shipping Method
                                </h2>
                                <div className="space-y-2.5">
                                    {shippingOptions.map((opt) => (
                                        <label
                                            key={opt.code}
                                            className={`flex cursor-pointer items-center justify-between border px-4 py-3 transition-colors ${
                                                data.shipping_method === opt.code
                                                    ? 'border-[#111111] bg-[#F5F5F4]'
                                                    : 'border-[#DCDAD5] bg-[#FFFFFF]'
                                            }`}
                                        >
                                            <span className="flex items-center gap-3 text-xs font-medium text-[#111111]">
                                                <input
                                                    type="radio"
                                                    name="shipping_method"
                                                    value={opt.code}
                                                    checked={data.shipping_method === opt.code}
                                                    onChange={(e) => setData('shipping_method', e.target.value)}
                                                    className="accent-[#111111]"
                                                />
                                                {opt.label}
                                            </span>
                                            <span className="text-xs font-medium text-[#111111]">
                                                {formatIdr(opt.cost_idr)}
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </section>

                            <section>
                                <h2 className="text-xs font-medium uppercase tracking-[0.16em] text-[#111111] border-b border-[#E5E5E5] pb-3 mb-5">
                                    04. Payment Method (Simulation)
                                </h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {paymentOptions.map((opt) => (
                                        <label
                                            key={opt.code}
                                            className={`flex cursor-pointer flex-col border px-4 py-3 transition-colors ${
                                                data.payment_method === opt.code
                                                    ? 'border-[#111111] bg-[#F5F5F4]'
                                                    : 'border-[#DCDAD5] bg-[#FFFFFF]'
                                            }`}
                                        >
                                            <span className="flex items-center gap-2.5 text-xs font-medium text-[#111111]">
                                                <input
                                                    type="radio"
                                                    name="payment_method"
                                                    value={opt.code}
                                                    checked={data.payment_method === opt.code}
                                                    onChange={(e) => setData('payment_method', e.target.value)}
                                                    className="accent-[#111111]"
                                                />
                                                {opt.label}
                                            </span>
                                            <span className="mt-1 pl-5 text-[11px] text-[#7A7873]">
                                                {opt.hint}
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </section>
                        </div>

                        {/* Right Order Summary */}
                        <aside className="bg-[#FFFFFF] border border-[#E5E5E5] p-6 md:p-8">
                            <h2 className="text-xs font-medium uppercase tracking-[0.16em] text-[#111111] border-b border-[#E5E5E5] pb-3">
                                Order Summary ({bag?.count ?? 0})
                            </h2>

                            <div className="divide-y divide-[#E5E5E5]">
                                {items.map((item) => (
                                    <div key={item.key} className="flex items-center gap-3.5 py-4">
                                        <div className="h-16 w-14 shrink-0 border border-[#E5E5E5] bg-[#EFEFED] flex items-center justify-center overflow-hidden">
                                            <img
                                                src={item.image}
                                                alt={item.name}
                                                className="h-full w-full object-contain p-1"
                                            />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="truncate text-xs font-medium uppercase tracking-wide text-[#111111]">
                                                {item.name}
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-[#7A7873]">
                                                Size {item.size_label} × {item.quantity}
                                            </p>
                                        </div>
                                        <span className="text-xs font-medium text-[#111111]">
                                            {formatIdr(item.line_total_idr)}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-4 space-y-2.5 border-t border-[#E5E5E5] pt-4 text-xs">
                                <div className="flex justify-between text-[#7A7873]">
                                    <span>Subtotal</span>
                                    <span className="text-[#111111]">{formatIdr(subtotalIdr)}</span>
                                </div>
                                <div className="flex justify-between text-[#7A7873]">
                                    <span>Shipping</span>
                                    <span className="text-[#111111]">{formatIdr(shippingCostIdr)}</span>
                                </div>
                                <div className="flex justify-between border-t border-[#E5E5E5] pt-3 text-sm font-semibold text-[#111111]">
                                    <span>Total</span>
                                    <span>{formatIdr(totalIdr)}</span>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={processing}
                                className="mt-6 flex w-full items-center justify-between bg-[#111111] px-5 py-4 text-xs font-medium uppercase tracking-[0.14em] text-[#FFFFFF] transition-colors hover:bg-[#1C1C1C] disabled:opacity-50"
                            >
                                <span>{processing ? 'Placing order...' : 'Place Order'}</span>
                                <span>→</span>
                            </button>
                        </aside>
                    </form>
                )}
            </div>
        </StorefrontLayout>
    );
}
