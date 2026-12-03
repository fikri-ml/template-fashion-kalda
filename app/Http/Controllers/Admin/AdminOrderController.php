<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminOrderController extends Controller
{
    public const ORDER_STATUSES = OrderService::ORDER_STATUSES;

    public const PAYMENT_STATUSES = OrderService::PAYMENT_STATUSES;

    public function __construct(private readonly OrderService $orderService) {}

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
}
