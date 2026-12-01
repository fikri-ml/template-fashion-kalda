<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Services\BagService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CheckoutController extends Controller
{
    public const SHIPPING_OPTIONS = [
        'regular' => ['label' => 'Regular Delivery (2–4 days)', 'cost_idr' => 15000],
        'express' => ['label' => 'Express Courier (1–2 days)', 'cost_idr' => 30000],
        'same_day' => ['label' => 'Same Day Jakarta Studio', 'cost_idr' => 45000],
    ];

    public const PAYMENT_OPTIONS = [
        'va_bca' => ['label' => 'BCA Virtual Account', 'hint' => 'Simulated VA transfer'],
        'va_mandiri' => ['label' => 'Mandiri Virtual Account', 'hint' => 'Simulated VA transfer'],
        'qris' => ['label' => 'QRIS Instant', 'hint' => 'Simulated QRIS payment'],
        'cod_sim' => ['label' => 'Cash on Delivery (Simulation)', 'hint' => 'Pay upon courier arrival'],
    ];

    public function __construct(private readonly BagService $bagService)
    {
    }

    public function create(Request $request): Response
    {
        return Inertia::render('Checkout', [
            'shippingOptions' => collect(self::SHIPPING_OPTIONS)->map(fn ($opt, $key) => [
                'code' => $key,
                'label' => $opt['label'],
                'cost_idr' => $opt['cost_idr'],
            ])->values()->all(),
            'paymentOptions' => collect(self::PAYMENT_OPTIONS)->map(fn ($opt, $key) => [
                'code' => $key,
                'label' => $opt['label'],
                'hint' => $opt['hint'],
            ])->values()->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'customer_name' => ['required', 'string', 'max:140'],
            'customer_email' => ['required', 'email', 'max:160'],
            'customer_phone' => ['required', 'string', 'max:32'],
            'shipping_address' => ['required', 'string', 'max:1000'],
            'shipping_city' => ['required', 'string', 'max:100'],
            'shipping_postal_code' => ['required', 'string', 'max:20'],
            'shipping_method' => ['required', 'string', Rule::in(array_keys(self::SHIPPING_OPTIONS))],
            'payment_method' => ['required', 'string', Rule::in(array_keys(self::PAYMENT_OPTIONS))],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $bag = $this->bagService->getBag($request);
        if (empty($bag['items'])) {
            throw ValidationException::withMessages([
                'bag' => 'Your bag is empty. Add at least one item before checking out.',
            ]);
        }

        $shippingCostIdr = self::SHIPPING_OPTIONS[$validated['shipping_method']]['cost_idr'];

        $order = DB::transaction(function () use ($request, $validated, $bag, $shippingCostIdr): Order {
            $subtotalIdr = 0;
            $preparedLines = [];

            foreach ($bag['items'] as $item) {
                $variant = ProductVariant::with('product')
                    ->lockForUpdate()
                    ->find($item['product_variant_id']);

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

            $order = Order::create([
                'order_number' => $this->uniqueOrderNumber(),
                'user_id' => $request->user()?->id,
                'customer_name' => $validated['customer_name'],
                'customer_email' => $validated['customer_email'],
                'customer_phone' => $validated['customer_phone'],
                'shipping_address' => $validated['shipping_address'],
                'shipping_city' => $validated['shipping_city'],
                'shipping_postal_code' => $validated['shipping_postal_code'],
                'shipping_method' => $validated['shipping_method'],
                'payment_method' => $validated['payment_method'],
                'payment_status' => 'pending',
                'status' => 'pending',
                'subtotal_idr' => $subtotalIdr,
                'shipping_cost_idr' => $shippingCostIdr,
                'total_idr' => $subtotalIdr + $shippingCostIdr,
                'notes' => $validated['notes'] ?? null,
            ]);

            foreach ($preparedLines as $line) {
                OrderItem::create([
                    'order_id' => $order->id,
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

        return redirect()->route('orders.show', $order->order_number);
    }

    public function show(string $orderNumber): Response
    {
        $order = Order::with('items')
            ->where('order_number', $orderNumber)
            ->firstOrFail();

        return Inertia::render('OrderSuccess', [
            'order' => $order,
            'shippingLabel' => self::SHIPPING_OPTIONS[$order->shipping_method]['label'] ?? $order->shipping_method,
            'paymentLabel' => self::PAYMENT_OPTIONS[$order->payment_method]['label'] ?? $order->payment_method,
        ]);
    }

    private function uniqueOrderNumber(): string
    {
        do {
            $candidate = Order::generateOrderNumber();
        } while (Order::where('order_number', $candidate)->exists());

        return $candidate;
    }
}
