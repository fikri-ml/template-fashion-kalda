import { Head, Link } from '@inertiajs/react';
import StorefrontLayout from '../Layouts/StorefrontLayout';
import { formatIdr } from '../utils/formatIdr';

export default function OrderSuccess({ order, shippingLabel, paymentLabel }) {
    return (
        <StorefrontLayout>
            <Head title={`Order ${order.order_number}`} />

            <div className="mx-auto max-w-[820px] px-6 py-12 md:py-16">
                <div className="border border-[#E5E5E5] bg-[#FFFFFF] p-8 md:p-10">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#7A7873]">
                        Order Recorded
                    </p>
                    <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl md:text-5xl font-semibold uppercase tracking-tight text-[#111111]">
                        {order.order_number}
                    </h1>
                    <p className="mt-2 text-xs text-[#7A7873]">
                        Thank you, {order.customer_name}. Your order has been saved to our studio ledger.
                    </p>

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
                                    {paymentLabel} · <span className="uppercase">{order.payment_status}</span>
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

                    <div className="mt-8 flex items-center justify-between">
                        <Link
                            href="/"
                            className="bg-[#111111] px-6 py-3.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FFFFFF] hover:bg-[#1C1C1C]"
                        >
                            Return to Storefront
                        </Link>
                    </div>
                </div>
            </div>
        </StorefrontLayout>
    );
}
