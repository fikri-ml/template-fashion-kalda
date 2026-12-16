<?php

namespace App\Http\Controllers;

use App\Repositories\OrderRepository;
use App\Services\CmsService;
use App\Services\MidtransService;
use App\Services\OrderService;
use App\Services\RajaOngkirService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class CheckoutController extends Controller
{
    public function __construct(
        private readonly OrderService $orderService,
        private readonly OrderRepository $orderRepository,
        private readonly CmsService $cmsService,
        private readonly MidtransService $midtransService,
        private readonly RajaOngkirService $rajaOngkirService,
    ) {}

    public function create(): Response
    {
        $paymentOptions = [
            [
                'code' => 'midtrans',
                'label' => 'Pembayaran Online (Virtual Account, QRIS, e-Wallet)',
                'hint' => 'Diproses otomatis melalui Midtrans Snap.',
            ],
            [
                'code' => 'cod',
                'label' => 'COD / Bayar di Tempat',
                'hint' => 'Bayar tunai langsung saat kurir mengantarkan paket.',
            ],
        ];

        return Inertia::render('Checkout', [
            'shippingOptions' => $this->cmsService->getShippingOptions(true),
            'paymentOptions' => $paymentOptions,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $shippingCodes = array_column($this->cmsService->getShippingOptions(true), 'code');
        if ($this->rajaOngkirService->isActive()) {
            $shippingCodes[] = 'rajaongkir';
        }
        $cmsPaymentCodes = array_column($this->cmsService->getPaymentOptions(true), 'code');
        $allowedPaymentCodes = array_values(array_unique([...$cmsPaymentCodes, 'midtrans', 'cod']));

        $validated = $request->validate([
            'customer_name' => ['required', 'string', 'max:140'],
            'customer_email' => ['nullable', 'email', 'max:160'],
            'customer_phone' => ['required', 'string', 'max:32'],
            'shipping_address' => ['required', 'string', 'max:1000'],
            'shipping_city' => ['required', 'string', 'max:100'],
            'shipping_postal_code' => ['required', 'string', 'max:20'],
            'shipping_method' => ['required', 'string', Rule::in($shippingCodes)],
            'shipping_courier' => ['nullable', 'required_if:shipping_method,rajaongkir', 'string', 'max:50'],
            'shipping_service' => ['nullable', 'required_if:shipping_method,rajaongkir', 'string', 'max:100'],
            'shipping_etd' => ['nullable', 'string', 'max:50'],
            'shipping_cost' => ['nullable', 'required_if:shipping_method,rajaongkir', 'integer', 'min:0'],
            'shipping_destination' => ['nullable', 'required_if:shipping_method,rajaongkir', 'string', 'max:500'],
            'payment_method' => ['required', 'string', Rule::in($allowedPaymentCodes)],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $order = $this->orderService->placeOrder($request, $validated);
        $autoOpenSnap = false;
        $snapError = null;

        if ($order->payment_method !== 'cod' && $this->midtransService->isActive()) {
            try {
                $this->midtransService->createSnapTransaction($order);
                $autoOpenSnap = true;
            } catch (Throwable $exception) {
                $snapError = $exception->getMessage();
                Log::warning('Failed to create Midtrans Snap transaction on checkout.', [
                    'order_number' => $order->order_number,
                    'error' => $snapError,
                ]);
            }
        }

        $redirect = redirect()
            ->route('orders.show', $order->order_number)
            ->with('auto_open_snap', $autoOpenSnap);

        if ($snapError !== null) {
            $redirect->with('error', 'Gagal memulai pembayaran Midtrans: '.$snapError);
        }

        return $redirect;
    }

    public function show(Request $request, string $orderNumber): Response
    {
        $order = $this->orderRepository->findByOrderNumberWithItems($orderNumber);

        if ($order->member_id !== null || $order->user_id !== null) {
            $member = $request->user('member');
            $admin = $request->user('web');

            abort_unless(
                ($member !== null && $member->id === $order->member_id)
                || ($admin !== null && $admin->isAdmin()),
                404,
            );
        }

        $shippingOptions = collect($this->cmsService->getShippingOptions(false))->keyBy('code');
        $paymentOptions = collect($this->cmsService->getPaymentOptions(false))->keyBy('code');

        $defaultPaymentLabel = match ($order->payment_method) {
            'midtrans' => 'Pembayaran Online (Midtrans)',
            'cod' => 'COD / Bayar di Tempat',
            default => $order->payment_method,
        };

        return Inertia::render('OrderSuccess', [
            'order' => $order,
            'shippingLabel' => $shippingOptions->get($order->shipping_method)['label'] ?? $order->shipping_method,
            'paymentLabel' => $paymentOptions->get($order->payment_method)['label'] ?? $defaultPaymentLabel,
            'autoOpenSnap' => (bool) $request->session()->get('auto_open_snap', false),
        ]);
    }
}
