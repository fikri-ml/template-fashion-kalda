import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { useToast } from '../Contexts/ToastContext';
import StorefrontLayout from '../Layouts/StorefrontLayout';
import { formatIdr } from '../utils/formatIdr';
import { loadMidtransSnapScript } from '../utils/midtransSnap';

function getXsrfToken() {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

export default function Checkout({ shippingOptions = [], paymentOptions = [] }) {
    const { bag, auth, midtrans_active, midtrans_client_key, midtrans_is_production, rajaongkir_active } = usePage().props;
    const { toast } = useToast();
    const items = bag?.items ?? [];
    const subtotalIdr = bag?.subtotal_idr ?? 0;

    const { data, setData, post, processing, errors } = useForm({
        customer_name: auth?.member?.name ?? '',
        customer_email: auth?.member?.email ?? '',
        customer_phone: auth?.member?.phone ?? '',
        shipping_address: '',
        shipping_city: 'Jakarta Selatan',
        shipping_postal_code: '',
        shipping_method: rajaongkir_active ? 'rajaongkir' : (shippingOptions[0]?.code ?? 'regular'),
        shipping_courier: '',
        shipping_service: '',
        shipping_etd: '',
        shipping_cost: 0,
        shipping_destination: '',
        payment_method: paymentOptions[0]?.code ?? 'midtrans',
        notes: '',
    });

    const [destQuery, setDestQuery] = useState('');
    const [destResults, setDestResults] = useState([]);
    const [showDestDropdown, setShowDestDropdown] = useState(false);
    const [searchingDest, setSearchingDest] = useState(false);
    const [destError, setDestError] = useState('');
    const [selectedDest, setSelectedDest] = useState(null);
    const [courierOptions, setCourierOptions] = useState([]);
    const [loadingCosts, setLoadingCosts] = useState(false);
    const [costError, setCostError] = useState('');
    const [totalWeightGrams, setTotalWeightGrams] = useState(0);

    useEffect(() => {
        if (!auth?.member) {
            return;
        }

        if (!data.customer_name && auth.member.name) {
            setData('customer_name', auth.member.name);
        }
        if (!data.customer_email && auth.member.email) {
            setData('customer_email', auth.member.email);
        }
        if (!data.customer_phone && auth.member.phone) {
            setData('customer_phone', auth.member.phone);
        }
    }, [auth?.member?.id]);

    useEffect(() => {
        if (midtrans_active && midtrans_client_key) {
            loadMidtransSnapScript(midtrans_client_key, midtrans_is_production);
        }
    }, [midtrans_active, midtrans_client_key, midtrans_is_production]);

    useEffect(() => {
        if (!rajaongkir_active) {
            return;
        }
        const trimmed = destQuery.trim();
        if (!showDestDropdown || trimmed.length < 3) {
            setDestResults([]);
            setDestError('');
            return;
        }

        const timer = setTimeout(async () => {
            setSearchingDest(true);
            setDestError('');
            try {
                const res = await fetch(`/shipping/destinations?search=${encodeURIComponent(trimmed)}`, {
                    headers: { Accept: 'application/json' },
                });
                const payload = await res.json();
                if (!res.ok) {
                    setDestError(payload.message || 'Gagal mencari wilayah tujuan.');
                    setDestResults([]);
                } else {
                    setDestResults(Array.isArray(payload.data) ? payload.data : []);
                }
            } catch {
                setDestError('Tidak dapat terhubung ke layanan pencarian wilayah.');
                setDestResults([]);
            } finally {
                setSearchingDest(false);
            }
        }, 350);

        return () => clearTimeout(timer);
    }, [destQuery, showDestDropdown, rajaongkir_active]);

    const handleSelectDestination = async (dest) => {
        setSelectedDest(dest);
        setDestQuery(dest.label);
        setShowDestDropdown(false);
        setDestResults([]);
        setCourierOptions([]);
        setCostError('');
        setLoadingCosts(true);

        setData((prev) => ({
            ...prev,
            shipping_method: 'rajaongkir',
            shipping_destination: dest.label,
            shipping_city: dest.city_name || prev.shipping_city,
            shipping_postal_code: dest.zip_code || prev.shipping_postal_code,
            shipping_courier: '',
            shipping_service: '',
            shipping_etd: '',
            shipping_cost: 0,
        }));

        try {
            const res = await fetch('/shipping/cost', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                },
                body: JSON.stringify({ destination_id: dest.id }),
            });
            const payload = await res.json();
            if (!res.ok) {
                setCostError(payload.message || 'Gagal menghitung ongkos kirim.');
            } else {
                const list = Array.isArray(payload.data) ? payload.data : [];
                setCourierOptions(list);
                setTotalWeightGrams(Number(payload.weight ?? 0));
                if (list.length > 0) {
                    const cheapest = list[0];
                    setData((prev) => ({
                        ...prev,
                        shipping_method: 'rajaongkir',
                        shipping_destination: dest.label,
                        shipping_courier: cheapest.code,
                        shipping_service: cheapest.service,
                        shipping_etd: cheapest.etd ?? '',
                        shipping_cost: Number(cheapest.cost ?? 0),
                    }));
                }
            }
        } catch {
            setCostError('Tidak dapat menghubungi layanan hitung ongkir.');
        } finally {
            setLoadingCosts(false);
        }
    };

    const selectedShipping = shippingOptions.find((o) => o.code === data.shipping_method) ?? shippingOptions[0];
    const shippingCostIdr = rajaongkir_active
        ? Number(data.shipping_cost ?? 0)
        : Number(selectedShipping?.cost_idr ?? 0);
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
                                {rajaongkir_active ? (
                                    <div className="space-y-4">
                                        <div className="relative">
                                            <label className="block text-[11px] uppercase tracking-wider text-[#7A7873] mb-1.5">
                                                Cari Kota / Kecamatan Tujuan
                                            </label>
                                            <input
                                                type="text"
                                                value={destQuery}
                                                onChange={(e) => {
                                                    setDestQuery(e.target.value);
                                                    setShowDestDropdown(true);
                                                }}
                                                onFocus={() => setShowDestDropdown(true)}
                                                placeholder="Ketik minimal 3 huruf nama kecamatan atau kota tujuan..."
                                                className="w-full border border-[#DCDAD5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                                            />
                                            {showDestDropdown && (destQuery.trim().length >= 3 || searchingDest || destError) && (
                                                <div className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto border border-[#DCDAD5] bg-[#FFFFFF] shadow-lg">
                                                    {searchingDest && (
                                                        <div className="px-3.5 py-2.5 text-xs text-[#7A7873]">
                                                            Mencari wilayah tujuan...
                                                        </div>
                                                    )}
                                                    {!searchingDest && destError && (
                                                        <div className="px-3.5 py-2.5 text-xs text-red-700">
                                                            {destError}
                                                        </div>
                                                    )}
                                                    {!searchingDest && !destError && destResults.length === 0 && (
                                                        <div className="px-3.5 py-2.5 text-xs text-[#7A7873]">
                                                            Wilayah tujuan tidak ditemukan.
                                                        </div>
                                                    )}
                                                    {!searchingDest &&
                                                        destResults.map((item) => (
                                                            <button
                                                                key={item.id}
                                                                type="button"
                                                                onClick={() => handleSelectDestination(item)}
                                                                className="flex w-full items-center justify-between border-b border-[#EFEFED] px-3.5 py-2.5 text-left text-xs text-[#111111] last:border-b-0 hover:bg-[#F5F5F4]"
                                                            >
                                                                <span>{item.label}</span>
                                                            </button>
                                                        ))}
                                                </div>
                                            )}
                                            {errors.shipping_destination && (
                                                <p className="mt-1 text-xs text-red-700">{errors.shipping_destination}</p>
                                            )}
                                        </div>

                                        {selectedDest && (
                                            <div className="space-y-2.5">
                                                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#7A7873]">
                                                    <span>Pilih Layanan Pengiriman</span>
                                                    {totalWeightGrams > 0 && <span>Berat Total: {totalWeightGrams} g</span>}
                                                </div>
                                                {loadingCosts && (
                                                    <div className="border border-[#DCDAD5] bg-[#FFFFFF] px-4 py-3 text-xs text-[#7A7873]">
                                                        Menghitung ongkos kirim...
                                                    </div>
                                                )}
                                                {!loadingCosts && costError && (
                                                    <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                                                        {costError}
                                                    </div>
                                                )}
                                                {!loadingCosts && !costError && courierOptions.length === 0 && (
                                                    <div className="border border-[#DCDAD5] bg-[#FFFFFF] px-4 py-3 text-xs text-[#7A7873]">
                                                        Tidak ada layanan pengiriman tersedia untuk tujuan ini.
                                                    </div>
                                                )}
                                                {!loadingCosts &&
                                                    courierOptions.map((opt, idx) => {
                                                        const isSelected =
                                                            data.shipping_courier === opt.code &&
                                                            data.shipping_service === opt.service;
                                                        return (
                                                            <label
                                                                key={`${opt.code}-${opt.service}-${idx}`}
                                                                className={`flex cursor-pointer items-center justify-between border px-4 py-3 transition-colors ${
                                                                    isSelected
                                                                        ? 'border-[#111111] bg-[#F5F5F4]'
                                                                        : 'border-[#DCDAD5] bg-[#FFFFFF]'
                                                                }`}
                                                            >
                                                                <span className="flex items-center gap-3 text-xs text-[#111111]">
                                                                    <input
                                                                        type="radio"
                                                                        name="rajaongkir_service"
                                                                        checked={isSelected}
                                                                        onChange={() =>
                                                                            setData((prev) => ({
                                                                                ...prev,
                                                                                shipping_method: 'rajaongkir',
                                                                                shipping_courier: opt.code,
                                                                                shipping_service: opt.service,
                                                                                shipping_etd: opt.etd ?? '',
                                                                                shipping_cost: Number(opt.cost ?? 0),
                                                                            }))
                                                                        }
                                                                        className="accent-[#111111]"
                                                                    />
                                                                    <span>
                                                                        <span className="font-medium">
                                                                            {opt.code} - {opt.service}
                                                                        </span>
                                                                        {opt.etd && (
                                                                            <span className="ml-2 text-[11px] text-[#7A7873]">
                                                                                (Estimasi {opt.etd})
                                                                            </span>
                                                                        )}
                                                                    </span>
                                                                </span>
                                                                <span className="text-xs font-medium text-[#111111]">
                                                                    {formatIdr(opt.cost)}
                                                                </span>
                                                            </label>
                                                        );
                                                    })}
                                                {errors.shipping_courier && (
                                                    <p className="mt-1 text-xs text-red-700">{errors.shipping_courier}</p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ) : (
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
                                )}
                            </section>

                            <section>
                                <h2 className="text-xs font-medium uppercase tracking-[0.16em] text-[#111111] border-b border-[#E5E5E5] pb-3 mb-5">
                                    04. Payment Method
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
