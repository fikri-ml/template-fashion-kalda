import { Head, Link, router, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../Contexts/ToastContext';
import StorefrontLayout from '../Layouts/StorefrontLayout';
import { formatIdr } from '../utils/formatIdr';
import { loadMidtransSnapScript } from '../utils/midtransSnap';

function getXsrfToken() {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

function paymentBadge(order) {
    const status = String(order?.payment_status ?? '').toLowerCase();
    const isCod = order?.payment_method === 'cod';

    if (status === 'paid') {
        return {
            label: 'Sudah Dibayar',
            className: 'bg-[#EEF0EA] text-[#5C6B52] border border-[#5C6B52]/25',
        };
    }

    if (isCod) {
        return {
            label: 'Belum Dibayar (COD)',
            className: 'bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/30',
        };
    }

    if (status === 'failed' || status === 'expired') {
        return {
            label: status === 'expired' ? 'Kedaluwarsa' : 'Gagal',
            className: 'bg-[#F7EDE8] text-[#A85C3F] border border-[#A85C3F]/25',
        };
    }

    return {
        label: 'Belum Dibayar',
        className: 'bg-[#FEF9C3] text-[#854D0E] border border-[#EAB308]/30',
    };
}

export default function OrderSuccess({ order, shippingLabel, paymentLabel, autoOpenSnap = false }) {
    const { midtrans_active, midtrans_client_key, midtrans_is_production } = usePage().props;
    const { toast } = useToast();
    const [openingSnap, setOpeningSnap] = useState(false);
    const [checkingStatus, setCheckingStatus] = useState(false);
    const hasAutoOpenedRef = useRef(false);

    const isPaid = String(order?.payment_status ?? '').toLowerCase() === 'paid';
    const isCod = order?.payment_method === 'cod';
    const isUnpaid = ['unpaid', 'pending'].includes(String(order?.payment_status ?? '').toLowerCase());
    const badge = paymentBadge(order);

    const canPayWithMidtrans = Boolean(
        !isCod && midtrans_active && midtrans_client_key && isUnpaid,
    );

    const verifyPaymentStatus = useCallback(() => {
        if (!order?.order_number || checkingStatus) {
            return;
        }

        setCheckingStatus(true);
        router.post(
            `/orders/${order.order_number}/verify-payment`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setCheckingStatus(false),
            },
        );
    }, [order?.order_number, checkingStatus]);

    const openSnapPopup = useCallback(async () => {
        if (!midtrans_client_key || openingSnap) {
            return;
        }

        setOpeningSnap(true);
        let token = order?.snap_token || '';

        if (!token && order?.order_number) {
            try {
                const res = await fetch(`/orders/${order.order_number}/snap-token`, {
                    method: 'POST',
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        'X-XSRF-TOKEN': getXsrfToken(),
                    },
                });
                const payload = await res.json().catch(() => ({}));
                if (!res.ok || !payload.snap_token) {
                    setOpeningSnap(false);
                    toast({
                        type: 'error',
                        title: 'MIDTRANS',
                        message: payload.message || 'Gagal membuat Snap Token Midtrans.',
                    });
                    return;
                }
                token = payload.snap_token;
            } catch {
                setOpeningSnap(false);
                toast({
                    type: 'error',
                    title: 'MIDTRANS',
                    message: 'Tidak dapat terhubung ke server pembayaran.',
                });
                return;
            }
        }

        const snap = await loadMidtransSnapScript(midtrans_client_key, midtrans_is_production);
        setOpeningSnap(false);

        if (!snap || typeof snap.pay !== 'function') {
            toast({
                type: 'error',
                title: 'MIDTRANS',
                message: 'Gagal memuat popup pembayaran Midtrans. Silakan coba lagi.',
            });
            return;
        }

        snap.pay(token, {
            onSuccess: () => {
                toast({
                    type: 'success',
                    title: 'PEMBAYARAN BERHASIL',
                    message: 'Memverifikasi status pembayaran Anda...',
                });
                verifyPaymentStatus();
            },
            onPending: () => {
                toast({
                    type: 'info',
                    title: 'MENUNGGU PEMBAYARAN',
                    message: 'Silakan selesaikan pembayaran sesuai instruksi Midtrans.',
                });
                router.reload({ only: ['order'] });
            },
            onError: () => {
                toast({
                    type: 'error',
                    title: 'PEMBAYARAN GAGAL',
                    message: 'Terjadi kendala saat memproses pembayaran.',
                });
            },
        });
    }, [order?.snap_token, midtrans_client_key, midtrans_is_production, openingSnap, toast, verifyPaymentStatus]);

    useEffect(() => {
        if (autoOpenSnap && canPayWithMidtrans && !hasAutoOpenedRef.current) {
            hasAutoOpenedRef.current = true;
            openSnapPopup();
        }
    }, [autoOpenSnap, canPayWithMidtrans, openSnapPopup]);

    return (
        <StorefrontLayout>
            <Head title={`Order ${order.order_number}`} />

            <div className="mx-auto max-w-[820px] px-6 py-12 md:py-16">
                <div className="border border-[#E5E5E5] bg-[#FFFFFF] p-8 md:p-10">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#7A7873]">
                            Order Recorded
                        </p>
                        <span className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${badge.className}`}>
                            {badge.label}
                        </span>
                    </div>

                    <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl md:text-5xl font-semibold uppercase tracking-tight text-[#111111]">
                        {order.order_number}
                    </h1>
                    <p className="mt-2 text-xs text-[#7A7873]">
                        Thank you, {order.customer_name}. Your order has been saved to our studio ledger.
                    </p>

                    {/* Banner Pengingat COD */}
                    {isCod && isUnpaid && (
                        <div className="mt-6 border border-[#F59E0B]/40 bg-[#FFFBEB] px-5 py-4 text-xs leading-relaxed text-[#92400E]">
                            <p className="font-semibold">
                                Pesanan COD — Mohon siapkan dana tunai sebesar {formatIdr(order.total_idr)} saat kurir mengantarkan paket Anda.
                            </p>
                        </div>
                    )}

                    {/* Keterangan Pelunasan */}
                    {isPaid && (
                        <div className="mt-6 border border-[#5C6B52]/30 bg-[#EEF0EA] px-5 py-4 text-xs leading-relaxed text-[#3F4D37]">
                            <p className="font-semibold">
                                Sudah Dibayar · {order.payment_type || paymentLabel}
                            </p>
                            {order.paid_at && (
                                <p className="mt-0.5 text-[11px]">
                                    Tanggal pelunasan:{' '}
                                    {new Date(order.paid_at).toLocaleString('id-ID', {
                                        dateStyle: 'medium',
                                        timeStyle: 'short',
                                    })}
                                </p>
                            )}
                        </div>
                    )}

                    <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6 border-y border-[#E5E5E5] py-6 text-xs">
                        <div>
                            <p className="text-[10px] uppercase tracking-[0.16em] text-[#7A7873] mb-1.5">
                                Shipping To
                            </p>
                            <p className="font-medium text-[#111111]">{order.customer_name}</p>
                            <p className="text-[#7A7873] mt-0.5">{order.customer_phone} · {order.customer_email}</p>
                            <p className="text-[#7A7873] mt-1">
                                {order.shipping_address}, {order.shipping_city} {order.shipping_postal_code}
                            </p>
                        </div>

                        <div className="space-y-2">
                            <div>
                                <p className="text-[10px] uppercase tracking-[0.16em] text-[#7A7873]">
                                    Shipping Method
                                </p>
                                <p className="font-medium text-[#111111]">{shippingLabel}</p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-[0.16em] text-[#7A7873]">
                                    Payment Method
                                </p>
                                <p className="font-medium text-[#111111]">
                                    {order.payment_type || paymentLabel}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-[0.16em] text-[#7A7873]">
                                    Order Status
                                </p>
                                <p className="font-medium uppercase text-[#111111]">{order.status}</p>
                            </div>
                        </div>
                    </div>

                    <div className="mt-6">
                        <h2 className="text-[10px] uppercase tracking-[0.16em] text-[#7A7873] mb-3">
                            Items Ordered
                        </h2>
                        <div className="divide-y divide-[#E5E5E5] border-b border-[#E5E5E5]">
                            {order.items?.map((item) => (
                                <div key={item.id} className="flex items-center justify-between py-3 text-xs">
                                    <div>
                                        <p className="font-medium uppercase text-[#111111]">
                                            {item.product_name_snapshot}
                                        </p>
                                        <p className="text-[#7A7873]">
                                            Size {item.size_label_snapshot} · Qty {item.quantity} × {formatIdr(item.unit_price_idr)}
                                        </p>
                                    </div>
                                    <span className="font-medium text-[#111111]">
                                        {formatIdr(item.line_total_idr)}
                                    </span>
                                </div>
                            ))}
                        </div>

                        <div className="mt-4 space-y-1.5 text-xs">
                            <div className="flex justify-between text-[#7A7873]">
                                <span>Subtotal</span>
                                <span className="text-[#111111]">{formatIdr(order.subtotal_idr)}</span>
                            </div>
                            <div className="flex justify-between text-[#7A7873]">
                                <span>Shipping</span>
                                <span className="text-[#111111]">{formatIdr(order.shipping_cost_idr)}</span>
                            </div>
                            <div className="flex justify-between pt-2 text-sm font-semibold text-[#111111]">
                                <span>Total</span>
                                <span>{formatIdr(order.total_idr)}</span>
                            </div>
                        </div>
                    </div>

                    <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
                        <Link
                            href="/"
                            className="bg-[#111111] px-6 py-3.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FFFFFF] hover:bg-[#1C1C1C]"
                        >
                            Return to Storefront
                        </Link>
                        {!isCod && isUnpaid && (
                            <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={verifyPaymentStatus}
                                    disabled={checkingStatus}
                                    className="cursor-pointer border border-[#DCDAD5] bg-[#FFFFFF] px-5 py-3.5 text-xs font-medium uppercase tracking-[0.14em] text-[#111111] transition-colors hover:border-[#111111] disabled:opacity-50"
                                >
                                    {checkingStatus ? 'Memeriksa...' : 'Cek Status Pembayaran'}
                                </button>
                                {canPayWithMidtrans && (
                                    <button
                                        type="button"
                                        onClick={openSnapPopup}
                                        disabled={openingSnap}
                                        className="cursor-pointer border border-[#111111] bg-[#111111] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#FFFFFF] transition-colors hover:bg-[#1C1C1C] disabled:opacity-50"
                                    >
                                        {openingSnap ? 'Memuat Pembayaran...' : 'Bayar Sekarang'}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </StorefrontLayout>
    );
}
