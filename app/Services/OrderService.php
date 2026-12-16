<?php

namespace App\Services;

use App\Models\Order;
use App\Repositories\OrderRepository;
use App\Repositories\ProductRepository;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderService
{
    /**
     * @var array<int, string>
     */
    public const ORDER_STATUSES = [
        'pending',
        'confirmed',
        'processing',
        'shipped',
        'delivered',
        'cancelled',
    ];

    /**
     * @var array<int, string>
     */
    public const PAYMENT_STATUSES = [
        'unpaid',
        'pending',
        'paid',
        'expired',
        'failed',
        'refunded',
    ];

    /**
     * Allowed forward/operational order status transitions.
     *
     * @var array<string, array<int, string>>
     */
    private const ALLOWED_STATUS_TRANSITIONS = [
        'pending' => ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
        'confirmed' => ['confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
        'processing' => ['processing', 'shipped', 'delivered', 'cancelled'],
        'shipped' => ['shipped', 'delivered', 'cancelled'],
        'delivered' => ['delivered', 'cancelled'],
        'cancelled' => ['cancelled'],
    ];

    public function __construct(
        private readonly OrderRepository $orderRepository,
        private readonly ProductRepository $productRepository,
        private readonly BagService $bagService,
        private readonly CmsService $cmsService,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateForAdmin(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        return $this->orderRepository->paginateForAdmin($filters, $perPage);
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function placeOrder(Request $request, array $validated): Order
    {
        $bag = $this->bagService->getBag($request);
        if (empty($bag['items'])) {
            throw ValidationException::withMessages([
                'bag' => 'Your bag is empty. Add at least one item before checking out.',
            ]);
        }

        $isRajaOngkir = ($validated['shipping_method'] ?? '') === 'rajaongkir';
        $shippingCostIdr = 0;

        if ($isRajaOngkir) {
            $shippingCostIdr = max(0, (int) ($validated['shipping_cost'] ?? 0));
        } else {
            $shippingOptions = collect($this->cmsService->getShippingOptions(true))->keyBy('code');
            $selectedShipping = $shippingOptions->get($validated['shipping_method']);

            if ($selectedShipping === null) {
                throw ValidationException::withMessages([
                    'shipping_method' => 'Selected shipping method is unavailable.',
                ]);
            }

            $shippingCostIdr = (int) $selectedShipping['cost_idr'];
        }

        $order = DB::transaction(function () use ($request, $validated, $bag, $shippingCostIdr, $isRajaOngkir): Order {
            $subtotalIdr = 0;
            $preparedLines = [];

            foreach ($bag['items'] as $item) {
                $variant = $this->productRepository->lockVariantWithProduct((int) $item['product_variant_id']);

                if (! $variant || ! $variant->product || ! $variant->product->is_active || ! $variant->is_available) {
                    throw ValidationException::withMessages([
                        'bag' => "{$item['name']} (size {$item['size_label']}) is no longer available.",
                    ]);
                }

                $qty = (int) $item['quantity'];
                if ($variant->stock < $qty) {
                    throw ValidationException::withMessages([
                        'bag' => "Insufficient stock for {$variant->product->name} (size {$variant->size_label}). Available: {$variant->stock}.",
                    ]);
                }

                $unitPrice = $variant->effectivePriceIdr();
                $lineTotal = $unitPrice * $qty;
                $subtotalIdr += $lineTotal;

                $preparedLines[] = [
                    'variant' => $variant,
                    'product_id' => $variant->product->id,
                    'product_variant_id' => $variant->id,
                    'product_name_snapshot' => $variant->product->name,
                    'size_label_snapshot' => $variant->size_label,
                    'unit_price_idr' => $unitPrice,
                    'quantity' => $qty,
                    'line_total_idr' => $lineTotal,
                ];
            }

            $paymentMethod = (string) $validated['payment_method'];
            $isCod = $paymentMethod === 'cod';
            $isMidtrans = $paymentMethod === 'midtrans';

            $member = $request->user('member');
            $fallbackEmail = $member?->email ?: 'member-'.($member?->id ?? 0).'@kalda.local';
            $customerEmail = trim((string) ($validated['customer_email'] ?? '')) ?: $fallbackEmail;

            $order = $this->orderRepository->create([
                'order_number' => $this->uniqueOrderNumber(),
                'user_id' => null,
                'member_id' => $member?->id,
                'customer_name' => $validated['customer_name'],
                'customer_email' => $customerEmail,
                'customer_phone' => $validated['customer_phone'],
                'shipping_address' => $validated['shipping_address'],
                'shipping_city' => $validated['shipping_city'],
                'shipping_postal_code' => $validated['shipping_postal_code'],
                'shipping_method' => (string) $validated['shipping_method'],
                'shipping_courier' => $isRajaOngkir ? ($validated['shipping_courier'] ?? null) : null,
                'shipping_service' => $isRajaOngkir ? ($validated['shipping_service'] ?? null) : null,
                'shipping_etd' => $isRajaOngkir ? ($validated['shipping_etd'] ?? null) : null,
                'shipping_cost' => $isRajaOngkir ? $shippingCostIdr : 0,
                'shipping_destination' => $isRajaOngkir ? ($validated['shipping_destination'] ?? null) : null,
                'payment_method' => $paymentMethod,
                'payment_status' => ($isCod || $isMidtrans) ? 'unpaid' : 'pending',
                'status' => $isCod ? 'processing' : 'pending',
                'subtotal_idr' => $subtotalIdr,
                'shipping_cost_idr' => $shippingCostIdr,
                'total_idr' => $subtotalIdr + $shippingCostIdr,
                'notes' => $validated['notes'] ?? null,
            ]);

            foreach ($preparedLines as $line) {
                $this->orderRepository->createItem($order, [
                    'product_id' => $line['product_id'],
                    'product_variant_id' => $line['product_variant_id'],
                    'product_name_snapshot' => $line['product_name_snapshot'],
                    'size_label_snapshot' => $line['size_label_snapshot'],
                    'unit_price_idr' => $line['unit_price_idr'],
                    'quantity' => $line['quantity'],
                    'line_total_idr' => $line['line_total_idr'],
                ]);

                $line['variant']->decrement('stock', $line['quantity']);
            }

            return $order;
        });

        $this->bagService->clear($request);

        return $order;
    }

    /**
     * Update an order's operational & payment status, restoring stock once upon cancellation or refund.
     *
     * @param  array<string, mixed>  $validated
     */
    public function updateStatus(Order $order, array $validated): Order
    {
        return DB::transaction(function () use ($order, $validated): Order {
            $lockedOrder = $this->orderRepository->lockForUpdate($order);

            $newStatus = (string) $validated['status'];
            $newPaymentStatus = (string) $validated['payment_status'];

            $allowedNext = self::ALLOWED_STATUS_TRANSITIONS[$lockedOrder->status] ?? self::ORDER_STATUSES;
            if (! in_array($newStatus, $allowedNext, true)) {
                throw ValidationException::withMessages([
                    'status' => "Cannot transition order status from {$lockedOrder->status} to {$newStatus}.",
                ]);
            }

            if ($lockedOrder->payment_status === 'refunded' && $newPaymentStatus !== 'refunded') {
                throw ValidationException::withMessages([
                    'payment_status' => 'A refunded payment cannot be reverted to another payment status.',
                ]);
            }

            $attributes = [
                'status' => $newStatus,
                'payment_status' => $newPaymentStatus,
            ];

            if ($newPaymentStatus === 'paid' && $lockedOrder->paid_at === null) {
                $attributes['paid_at'] = now();

                if ($lockedOrder->payment_method === 'cod' && ($lockedOrder->payment_type === null || $lockedOrder->payment_type === '')) {
                    $attributes['payment_type'] = 'COD (Tunai)';
                }
            }

            if (array_key_exists('tracking_number', $validated)) {
                $attributes['tracking_number'] = $validated['tracking_number'];
            }

            if (array_key_exists('admin_notes', $validated)) {
                $attributes['admin_notes'] = $validated['admin_notes'];
            }

            if ($newStatus === 'shipped' && $lockedOrder->shipped_at === null) {
                $attributes['shipped_at'] = now();
            }

            if ($newStatus === 'cancelled' && $lockedOrder->cancelled_at === null) {
                $attributes['cancelled_at'] = now();
            }

            $shouldRestoreStock = ($newStatus === 'cancelled' || $newPaymentStatus === 'refunded')
                && $lockedOrder->stock_restored_at === null;

            if ($shouldRestoreStock) {
                foreach ($lockedOrder->items as $item) {
                    if ($item->product_variant_id === null) {
                        continue;
                    }

                    $variant = $this->productRepository->lockVariantWithProduct($item->product_variant_id);
                    if ($variant !== null) {
                        $variant->increment('stock', $item->quantity);
                    }
                }

                $attributes['stock_restored_at'] = now();
            }

            return $this->orderRepository->update($lockedOrder, $attributes);
        });
    }

    private function uniqueOrderNumber(): string
    {
        do {
            $candidate = Order::generateOrderNumber();
        } while ($this->orderRepository->orderNumberExists($candidate));

        return $candidate;
    }
}
