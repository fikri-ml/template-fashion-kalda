import { Head, Link } from '@inertiajs/react';
import { CheckCircle2 } from 'lucide-react';
import StorefrontLayout from '../Layouts/StorefrontLayout';
import { formatIdr } from '../utils/formatIdr';
import { labelize, titleCase } from '../utils/formatText';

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

export default function OrderSuccess({ order, shippingLabel, paymentLabel }) {
    return (
        <StorefrontLayout>
            <Head title={`Order ${order.order_number}`} />

            <div className="mx-auto max-w-[920px] px-6 py-12 md:py-16">
                <div className="rounded-xl border border-line bg-surface p-7 shadow-[0_1px_2px_rgba(24,24,27,0.04)] md:p-10">
                    <div className="flex items-start gap-4">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-olive-soft text-olive">
                            <CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />
                        </span>
                        <div>
                            <p className="text-sm font-medium text-olive">Order confirmed</p>
                            <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.04em] text-ink md:text-4xl">
                                {order.order_number}
                            </h1>
                            <p className="mt-2 text-sm leading-relaxed text-muted">
                                Thank you, {order.customer_name}. We have received your order and saved it to the
                                studio ledger.
                            </p>
                        </div>
                    </div>

                    <div className="mt-8 grid grid-cols-1 gap-8 border-y border-line py-6 sm:grid-cols-2">
                        <div>
                            <p className="text-xs font-medium text-muted">Delivering to</p>
                            <p className="mt-2 text-sm font-medium text-ink">{order.customer_name}</p>
                            <p className="mt-1 text-sm text-muted">
                                {order.customer_phone} · {order.customer_email}
                            </p>
                            <p className="mt-1 text-sm leading-relaxed text-muted">
                                {order.shipping_address}, {order.shipping_city} {order.shipping_postal_code}
                            </p>
                        </div>

                        <div className="space-y-4 text-sm">
                            <div>
                                <p className="text-xs font-medium text-muted">Delivery method</p>
                                <p className="mt-1 text-ink">{shippingLabel}</p>
                            </div>
                            <div>
                                <p className="text-xs font-medium text-muted">Payment</p>
                                <p className="mt-1 text-ink">{paymentLabel}</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className={`badge ${statusTone(order.status)}`}>
                                    {labelize(order.status)}
                                </span>
                                <span className={`badge ${statusTone(order.payment_status)}`}>
                                    Payment {labelize(order.payment_status)}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="mt-6">
                        <h2 className="text-sm font-medium text-ink">Items ordered</h2>
                        <div className="mt-3 divide-y divide-line border-t border-line">
                            {order.items?.map((item) => (
                                <div key={item.id} className="flex items-center justify-between gap-4 py-4 text-sm">
                                    <div className="min-w-0">
                                        <p className="truncate font-medium text-ink">
                                            {titleCase(item.product_name_snapshot)}
                                        </p>
                                        <p className="mt-0.5 text-xs text-muted">
                                            Size {item.size_label_snapshot} · Qty {item.quantity} ×{' '}
                                            {formatIdr(item.unit_price_idr)}
                                        </p>
                                    </div>
                                    <span className="shrink-0 font-medium text-ink">
                                        {formatIdr(item.line_total_idr)}
                                    </span>
                                </div>
                            ))}
                        </div>

                        <div className="mt-5 space-y-2 border-t border-line pt-5 text-sm">
                            <div className="flex justify-between text-muted">
                                <span>Subtotal</span>
                                <span className="text-ink">{formatIdr(order.subtotal_idr)}</span>
                            </div>
                            <div className="flex justify-between text-muted">
                                <span>Shipping</span>
                                <span className="text-ink">{formatIdr(order.shipping_cost_idr)}</span>
                            </div>
                            <div className="flex justify-between border-t border-line pt-3 text-base font-semibold text-ink">
                                <span>Total</span>
                                <span>{formatIdr(order.total_idr)}</span>
                            </div>
                        </div>
                    </div>

                    <div className="mt-8 flex flex-wrap items-center gap-3">
                        <Link href="/" className="btn-primary">
                            Continue shopping
                        </Link>
                        <a href="mailto:hello@kalda.id" className="btn-secondary">
                            Contact the studio
                        </a>
                    </div>
                </div>
            </div>
        </StorefrontLayout>
    );
}
