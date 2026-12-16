import { Head, router, usePage } from '@inertiajs/react';
import { ClipboardList, Printer } from 'lucide-react';
import { useState } from 'react';
import AdminFilterBar from '../../Components/AdminFilterBar';
import AdminPagination from '../../Components/AdminPagination';
import AdminLayout from '../../Layouts/AdminLayout';
import { formatIdr } from '../../utils/formatIdr';
import { labelize, titleCase } from '../../utils/formatText';

function statusTone(status) {
    const negative = ['cancelled', 'failed', 'refunded'];
    const positive = ['paid', 'delivered', 'confirmed', 'processing', 'shipped'];

    if (negative.includes(status)) {
        return 'bg-terracotta-soft text-terracotta';
    }

    if (positive.includes(status)) {
        return 'bg-olive-soft text-olive';
    }

    return 'bg-slate-soft text-slate';
}

function paymentBadgeMeta(order) {
    const paymentStatus = String(order?.payment_status ?? '').toLowerCase();
    const isCod = order?.payment_method === 'cod';

    if (paymentStatus === 'paid') {
        return {
            label: 'Sudah Dibayar',
            className: 'bg-olive-soft text-olive',
        };
    }

    if (isCod) {
        return {
            label: 'Belum Dibayar (COD)',
            className: 'bg-[#FEF3C7] text-[#92400E]',
        };
    }

    if (paymentStatus === 'failed' || paymentStatus === 'expired' || paymentStatus === 'refunded') {
        return {
            label: labelize(paymentStatus),
            className: 'bg-terracotta-soft text-terracotta',
        };
    }

    return {
        label: 'Belum Dibayar (Menunggu Midtrans)',
        className: 'bg-[#FEF9C3] text-[#854D0E]',
    };
}

function OrderRow({ order, orderStatuses, paymentStatuses }) {
    const [status, setStatus] = useState(order.status);
    const [paymentStatus, setPaymentStatus] = useState(order.payment_status);
    const [trackingNumber, setTrackingNumber] = useState(order.tracking_number ?? '');
    const [saving, setSaving] = useState(false);
    const [actionBusy, setActionBusy] = useState(false);

    const isCod = order.payment_method === 'cod';
    const isPaid = String(order.payment_status ?? '').toLowerCase() === 'paid';
    const badge = paymentBadgeMeta(order);

    const handleMarkCodPaid = () => {
        setActionBusy(true);
        router.post(
            `/admin/orders/${order.id}/mark-cod-paid`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => setPaymentStatus('paid'),
                onFinish: () => setActionBusy(false),
            },
        );
    };

    const handleSyncMidtrans = () => {
        setActionBusy(true);
        router.post(
            `/admin/orders/${order.id}/sync-payment`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setActionBusy(false),
            },
        );
    };

    const handleUpdate = (e) => {
        e.preventDefault();
        setSaving(true);
        router.patch(
            `/admin/orders/${order.id}/status`,
            {
                status,
                payment_status: paymentStatus,
                tracking_number: trackingNumber.trim() || null,
            },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            },
        );
    };

    return (
        <article className="rounded-lg border border-line bg-surface">
            <div className="flex flex-col gap-5 border-b border-line p-5 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-[-0.02em] text-ink">
                            {order.order_number}
                        </h2>
                        <span className={`badge ${statusTone(status)}`}>{labelize(status)}</span>
                        <span className={`badge ${badge.className}`}>{badge.label}</span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted">
                        {new Date(order.created_at).toLocaleString('id-ID', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                        })}
                        {isPaid && order.paid_at && (
                            <span className="ml-2 text-olive">
                                · Lunas{' '}
                                {new Date(order.paid_at).toLocaleString('id-ID', {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                })}
                            </span>
                        )}
                    </p>
                    <p className="mt-3 text-sm font-medium text-ink">{order.customer_name}</p>
                    <p className="mt-0.5 text-sm text-muted">
                        {order.customer_email} · {order.customer_phone}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted">
                        {order.shipping_address}, {order.shipping_city} {order.shipping_postal_code}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                        {labelize(order.shipping_method)} · {order.payment_type || labelize(order.payment_method)}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <a
                            href={`/admin/orders/${order.id}/receipt`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
                        >
                            <Printer className="h-3.5 w-3.5" />
                            <span>Cetak Struk</span>
                        </a>
                        {!isPaid &&
                            (isCod ? (
                                <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={handleMarkCodPaid}
                                    className="cursor-pointer rounded-md border border-olive/30 bg-olive-soft px-3 py-1.5 text-xs font-medium text-olive transition-colors hover:bg-olive hover:text-white disabled:opacity-50"
                                >
                                    {actionBusy ? 'Memproses...' : 'Tandai Lunas (COD Diterima)'}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={handleSyncMidtrans}
                                    className="cursor-pointer rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink disabled:opacity-50"
                                >
                                    {actionBusy ? 'Menyinkronkan...' : 'Sinkronisasi Midtrans'}
                                </button>
                            ))}
                    </div>
                </div>

                <form onSubmit={handleUpdate} className="flex flex-wrap items-end gap-2.5">
                    <div>
                        <label
                            htmlFor={`status-${order.id}`}
                            className="mb-1 block text-[11px] font-medium text-muted"
                        >
                            Order status
                        </label>
                        <select
                            id={`status-${order.id}`}
                            aria-label={`Order status for ${order.order_number}`}
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            className="rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                        >
                            {orderStatuses.map((s) => (
                                <option key={s} value={s}>
                                    {labelize(s)}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label
                            htmlFor={`payment-${order.id}`}
                            className="mb-1 block text-[11px] font-medium text-muted"
                        >
                            Payment
                        </label>
                        <select
                            id={`payment-${order.id}`}
                            aria-label={`Payment status for ${order.order_number}`}
                            value={paymentStatus}
                            onChange={(e) => setPaymentStatus(e.target.value)}
                            className="rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                        >
                            {paymentStatuses.map((p) => (
                                <option key={p} value={p}>
                                    {labelize(p)}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label
                            htmlFor={`tracking-${order.id}`}
                            className="mb-1 block text-[11px] font-medium text-muted"
                        >
                            Tracking no.
                        </label>
                        <input
                            id={`tracking-${order.id}`}
                            type="text"
                            value={trackingNumber}
                            onChange={(e) => setTrackingNumber(e.target.value)}
                            placeholder="Optional"
                            className="w-36 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                        />
                    </div>

                    <button type="submit" disabled={saving} className="btn-primary px-4 py-2 text-sm">
                        {saving ? 'Saving…' : 'Update'}
                    </button>
                </form>
            </div>

            <div className="divide-y divide-line px-5 sm:px-6">
                {order.items?.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-4 py-3.5 text-sm">
                        <span className="min-w-0">
                            <strong className="font-medium text-ink">
                                {titleCase(item.product_name_snapshot)}
                            </strong>{' '}
                            <span className="text-muted">
                                · Size {item.size_label_snapshot} · Qty {item.quantity}
                            </span>
                        </span>
                        <span className="shrink-0 font-medium text-ink">{formatIdr(item.line_total_idr)}</span>
                    </div>
                ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-4 text-sm sm:px-6">
                <span className="text-muted">
                    Subtotal {formatIdr(order.subtotal_idr)} · Delivery {formatIdr(order.shipping_cost_idr)}
                </span>
                <span className="font-semibold text-ink">Total {formatIdr(order.total_idr)}</span>
            </div>
        </article>
    );
}

export default function Orders({ orders = [], filters = {}, orderStatuses = [], paymentStatuses = [] }) {
    const { errors } = usePage().props;
    const orderRows = Array.isArray(orders) ? orders : (orders?.data ?? []);

    return (
        <AdminLayout title="Orders">
            <Head title="Admin Orders" />

            {(errors?.status || errors?.payment_status) && (
                <div
                    role="alert"
                    className="mb-6 rounded-md border border-terracotta/20 bg-terracotta-soft px-4 py-3 text-sm text-terracotta"
                >
                    {errors.status || errors.payment_status}
                </div>
            )}

            <AdminFilterBar
                routeUrl="/admin/orders"
                filters={filters}
                searchPlaceholder="Search order #, customer, email…"
                selects={[
                    {
                        name: 'status',
                        label: 'Order status',
                        options: [
                            { value: 'all', label: 'All order status' },
                            ...orderStatuses.map((s) => ({ value: s, label: labelize(s) })),
                        ],
                    },
                    {
                        name: 'payment_status',
                        label: 'Payment status',
                        options: [
                            { value: 'all', label: 'All payment' },
                            ...paymentStatuses.map((p) => ({ value: p, label: labelize(p) })),
                        ],
                    },
                ]}
            />

            {orderRows.length === 0 ? (
                <div className="rounded-lg border border-line bg-surface p-12 text-center">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-muted">
                        <ClipboardList className="h-5 w-5" strokeWidth={1.6} />
                    </span>
                    <h2 className="mt-4 text-base font-medium text-ink">No orders yet</h2>
                    <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
                        New orders from the storefront will appear here with their delivery and payment status.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {orderRows.map((order) => (
                        <OrderRow
                            key={order.id}
                            order={order}
                            orderStatuses={orderStatuses}
                            paymentStatuses={paymentStatuses}
                        />
                    ))}
                </div>
            )}

            {!Array.isArray(orders) && <AdminPagination paginator={orders} />}
        </AdminLayout>
    );
}
