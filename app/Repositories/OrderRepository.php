<?php

namespace App\Repositories;

use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;

class OrderRepository
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateForAdmin(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $query = Order::query()
            ->latest()
            ->with('items');

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $query->where(function (Builder $q) use ($search): void {
                $q->where('order_number', 'like', "%{$search}%")
                    ->orWhere('customer_name', 'like', "%{$search}%")
                    ->orWhere('customer_email', 'like', "%{$search}%")
                    ->orWhere('customer_phone', 'like', "%{$search}%");
            });
        }

        $status = trim((string) ($filters['status'] ?? ''));
        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $paymentStatus = trim((string) ($filters['payment_status'] ?? ''));
        if ($paymentStatus !== '' && $paymentStatus !== 'all') {
            $query->where('payment_status', $paymentStatus);
        }

        return $query->paginate($perPage)->withQueryString();
    }

    public function findByOrderNumberWithItems(string $orderNumber): Order
    {
        return Order::with('items')
            ->where('order_number', $orderNumber)
            ->firstOrFail();
    }

    public function lockForUpdate(Order $order): Order
    {
        return Order::with('items')
            ->lockForUpdate()
            ->findOrFail($order->id);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): Order
    {
        return Order::create($attributes);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function createItem(Order $order, array $attributes): OrderItem
    {
        return $order->items()->create($attributes);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function update(Order $order, array $attributes): Order
    {
        $order->update($attributes);

        return $order->refresh();
    }

    public function orderNumberExists(string $orderNumber): bool
    {
        return Order::query()->where('order_number', $orderNumber)->exists();
    }
}
