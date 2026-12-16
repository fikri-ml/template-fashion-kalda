<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\CmsService;
use App\Services\MidtransService;
use App\Services\OrderService;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminOrderController extends Controller
{
    public const ORDER_STATUSES = OrderService::ORDER_STATUSES;

    public const PAYMENT_STATUSES = OrderService::PAYMENT_STATUSES;

    public function __construct(
        private readonly OrderService $orderService,
        private readonly MidtransService $midtransService,
        private readonly CmsService $cmsService,
    ) {}

    public function index(Request $request): Response
    {
        $filters = [
            'search' => (string) $request->query('search', ''),
            'status' => (string) $request->query('status', 'all'),
            'payment_status' => (string) $request->query('payment_status', 'all'),
        ];

        return Inertia::render('Admin/Orders', [
            'orders' => $this->orderService->paginateForAdmin($filters, 15),
            'filters' => $filters,
            'orderStatuses' => self::ORDER_STATUSES,
            'paymentStatuses' => self::PAYMENT_STATUSES,
        ]);
    }

    public function updateStatus(Request $request, Order $order): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in(self::ORDER_STATUSES)],
            'payment_status' => ['required', 'string', Rule::in(self::PAYMENT_STATUSES)],
            'tracking_number' => ['nullable', 'string', 'max:100'],
            'admin_notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $updated = $this->orderService->updateStatus($order, $validated);

        return back()->with('success', "Order {$updated->order_number} updated.");
    }

    public function markCodPaid(Order $order): RedirectResponse
    {
        if ($order->payment_method !== 'cod') {
            return back()->with('error', 'Hanya pesanan COD yang dapat ditandai lunas melalui aksi ini.');
        }

        $order->forceFill([
            'payment_status' => 'paid',
            'payment_type' => $order->payment_type ?: 'COD (Tunai)',
            'paid_at' => $order->paid_at ?? now(),
        ])->save();

        return back()->with('success', "Pesanan COD {$order->order_number} ditandai Sudah Dibayar.");
    }

    public function syncMidtrans(Order $order): RedirectResponse
    {
        $result = $this->midtransService->syncOrderStatus($order);

        return back()->with($result['success'] ? 'success' : 'error', $result['message']);
    }

    public function receipt(Order $order): View
    {
        $order->load('items');
        $settings = $this->cmsService->getAllSettings();

        $storeName = trim((string) ($settings['brand.name'] ?? '')) ?: 'KALDA Studio';
        $storeLocation = trim((string) ($settings['brand.location_label'] ?? ''));
        $storeContact = trim((string) ($settings['contact.whatsapp_display'] ?? ($settings['contact.whatsapp_number'] ?? '')));

        return view('admin.orders.receipt', [
            'order' => $order,
            'storeName' => $storeName,
            'storeLocation' => $storeLocation,
            'storeContact' => $storeContact,
            'printedAt' => now(),
        ]);
    }
}
