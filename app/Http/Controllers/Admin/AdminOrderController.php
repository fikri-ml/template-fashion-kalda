<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminOrderController extends Controller
{
    public const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

    public const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

    public function index(): Response
    {
        $orders = Order::query()
            ->latest()
            ->with('items')
            ->get();

        return Inertia::render('Admin/Orders', [
            'orders' => $orders,
            'orderStatuses' => self::ORDER_STATUSES,
            'paymentStatuses' => self::PAYMENT_STATUSES,
        ]);
    }

    public function updateStatus(Request $request, Order $order): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in(self::ORDER_STATUSES)],
            'payment_status' => ['required', 'string', Rule::in(self::PAYMENT_STATUSES)],
        ]);

        $order->update($validated);

        return back()->with('success', "Order {$order->order_number} updated.");
    }
}
