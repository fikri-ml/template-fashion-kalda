<?php

namespace App\Http\Controllers;

use App\Repositories\OrderRepository;
use App\Services\CmsService;
use App\Services\OrderService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CheckoutController extends Controller
{
    public function __construct(
        private readonly OrderService $orderService,
        private readonly OrderRepository $orderRepository,
        private readonly CmsService $cmsService,
    ) {}

    public function create(): Response
    {
        return Inertia::render('Checkout', [
            'shippingOptions' => $this->cmsService->getShippingOptions(true),
            'paymentOptions' => $this->cmsService->getPaymentOptions(true),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $shippingCodes = array_column($this->cmsService->getShippingOptions(true), 'code');
        $paymentCodes = array_column($this->cmsService->getPaymentOptions(true), 'code');

        $validated = $request->validate([
            'customer_name' => ['required', 'string', 'max:140'],
            'customer_email' => ['required', 'email', 'max:160'],
            'customer_phone' => ['required', 'string', 'max:32'],
            'shipping_address' => ['required', 'string', 'max:1000'],
            'shipping_city' => ['required', 'string', 'max:100'],
            'shipping_postal_code' => ['required', 'string', 'max:20'],
            'shipping_method' => ['required', 'string', Rule::in($shippingCodes)],
            'payment_method' => ['required', 'string', Rule::in($paymentCodes)],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $order = $this->orderService->placeOrder($request, $validated);

        return redirect()->route('orders.show', $order->order_number);
    }

    public function show(Request $request, string $orderNumber): Response
    {
        $order = $this->orderRepository->findByOrderNumberWithItems($orderNumber);

        if ($order->user_id !== null) {
            $user = $request->user();

            abort_unless(
                $user !== null && ($user->id === $order->user_id || $user->isAdmin()),
                404,
            );
        }

        $shippingOptions = collect($this->cmsService->getShippingOptions(false))->keyBy('code');
        $paymentOptions = collect($this->cmsService->getPaymentOptions(false))->keyBy('code');

        return Inertia::render('OrderSuccess', [
            'order' => $order,
            'shippingLabel' => $shippingOptions->get($order->shipping_method)['label'] ?? $order->shipping_method,
            'paymentLabel' => $paymentOptions->get($order->payment_method)['label'] ?? $order->payment_method,
        ]);
    }
}
