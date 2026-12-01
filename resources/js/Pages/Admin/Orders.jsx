import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import AdminLayout from '../../Layouts/AdminLayout';
import { formatIdr } from '../../utils/formatIdr';

function OrderRow({ order, orderStatuses, paymentStatuses }) {
    const [status, setStatus] = useState(order.status);
    const [paymentStatus, setPaymentStatus] = useState(order.payment_status);
    const [saving, setSaving] = useState(false);

    const handleUpdate = (e) => {
        e.preventDefault();
        setSaving(true);
        router.patch(
            `/admin/orders/${order.id}/status`,
            { status, payment_status: paymentStatus },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            },
        );
    };

    return (
        <div className="border border-[#E5E5E5] bg-[#FFFFFF] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E5E5] pb-4">
                <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#7A7873]">
                        {new Date(order.created_at).toLocaleString('id-ID')}
                    </p>
                    <h2 className="mt-0.5 font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-[#111111]">
                        {order.order_number}
                    </h2>
                    <p className="mt-1 text-xs text-[#7A7873]">
                        {order.customer_name} · {order.customer_email} · {order.customer_phone}
                    </p>
                    <p className="mt-0.5 text-xs text-[#7A7873]">
                        {order.shipping_address}, {order.shipping_city} {order.shipping_postal_code} ({order.shipping_method} · {order.payment_method})
                    </p>
                </div>

                <form onSubmit={handleUpdate} className="flex flex-wrap items-center gap-2 text-xs">
                    <select
                        aria-label={`Order status for ${order.order_number}`}
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="border border-[#DCDAD5] bg-[#FFFFFF] px-2.5 py-1.5 uppercase"
                    >
                        {orderStatuses.map((s) => (
                            <option key={s} value={s}>
                                {s}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label={`Payment status for ${order.order_number}`}
                        value={paymentStatus}
                        onChange={(e) => setPaymentStatus(e.target.value)}
                        className="border border-[#DCDAD5] bg-[#FFFFFF] px-2.5 py-1.5 uppercase"
                    >
                        {paymentStatuses.map((p) => (
                            <option key={p} value={p}>
                                {p}
                            </option>
                        ))}
                    </select>

                    <button
                        type="submit"
                        disabled={saving}
                        className="bg-[#111111] px-4 py-1.5 text-[11px] font-medium uppercase tracking-wider text-[#FFFFFF] hover:bg-[#1C1C1C] disabled:opacity-50"
                    >
                        {saving ? 'Saving...' : 'Update'}
                    </button>
                </form>
            </div>

            <div className="mt-4 divide-y divide-[#E5E5E5]">
                {order.items?.map((item) => (
                    <div key={item.id} className="flex items-center justify-between py-2 text-xs">
                        <span>
                            <strong className="font-medium uppercase">{item.product_name_snapshot}</strong>{' '}
                            <span className="text-[#7A7873]">
                                · Size {item.size_label_snapshot} · Qty {item.quantity}
                            </span>
                        </span>
                        <span className="font-medium">{formatIdr(item.line_total_idr)}</span>
                    </div>
                ))}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[#E5E5E5] pt-3 text-xs">
                <span className="text-[#7A7873]">
                    Subtotal {formatIdr(order.subtotal_idr)} + Shipping {formatIdr(order.shipping_cost_idr)}
                </span>
                <span className="text-sm font-semibold text-[#111111]">
                    Total {formatIdr(order.total_idr)}
                </span>
            </div>
        </div>
    );
}

export default function Orders({ orders = [], orderStatuses = [], paymentStatuses = [] }) {
    return (
        <AdminLayout title="Orders Ledger">
            <Head title="Admin Orders" />

            {orders.length === 0 ? (
                <div className="border border-[#E5E5E5] bg-[#FFFFFF] p-12 text-center text-xs uppercase tracking-[0.14em] text-[#7A7873]">
                    No orders placed yet.
                </div>
            ) : (
                <div className="space-y-4">
                    {orders.map((order) => (
                        <OrderRow
                            key={order.id}
                            order={order}
                            orderStatuses={orderStatuses}
                            paymentStatuses={paymentStatuses}
                        />
                    ))}
                </div>
            )}
        </AdminLayout>
    );
}
