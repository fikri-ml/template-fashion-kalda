<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class OrderHistoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_only_receives_their_own_orders_and_accurate_count(): void
    {
        $this->seed();

        $alice = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $bob = Member::create([
            'name' => 'Bob Test',
            'email' => 'bob@example.com',
            'password' => bcrypt('password123'),
        ]);

        $aliceOrders = collect(range(1, 12))
            ->map(fn (int $index): Order => $this->createOrder(
                $alice,
                'KLD-20261211-A'.str_pad((string) $index, 2, '0', STR_PAD_LEFT),
            ));

        $bobOrder = $this->createOrder($bob, 'KLD-20261211-B01');

        $this->actingAs($alice, 'member')
            ->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.member.id', $alice->id)
                ->where('auth.member.orders_count', 12)
                ->has('auth.member.orders', 10)
                ->where('auth.member.orders.0.order_number', $aliceOrders->last()->order_number)
                ->where('auth.member.orders.0.member_id', $alice->id)
                ->where('auth.member.orders', fn ($orders): bool => collect($orders)
                    ->doesntContain('order_number', $bobOrder->order_number))
            );
    }

    public function test_newly_registered_user_has_zero_orders_and_empty_history(): void
    {
        $this->seed();

        $newCustomer = Member::create([
            'name' => 'New Customer',
            'email' => 'newcustomer@example.com',
            'password' => bcrypt('password123'),
        ]);

        $this->actingAs($newCustomer, 'member')
            ->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.member.orders_count', 0)
                ->has('auth.member.orders', 0)
            );
    }

    public function test_order_detail_is_private_to_the_owner_and_admins(): void
    {
        $this->seed();

        $alice = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $bob = Member::create([
            'name' => 'Bob Private',
            'email' => 'bobprivate@example.com',
            'password' => bcrypt('password123'),
        ]);
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $order = $this->createOrder($alice, 'KLD-20261211-PRIVATE');

        $this->actingAs($bob, 'member')
            ->get(route('orders.show', $order->order_number))
            ->assertNotFound();

        $this->actingAs($alice, 'member')
            ->get(route('orders.show', $order->order_number))
            ->assertOk();

        $this->actingAs($admin, 'web')
            ->get(route('orders.show', $order->order_number))
            ->assertOk();
    }

    public function test_guest_order_can_still_be_tracked_by_order_number(): void
    {
        $this->seed();

        $order = $this->createOrder(null, 'KLD-20261211-GUEST');
        $member = Member::where('email', 'customer@kalda.id')->firstOrFail();

        $this->actingAs($member, 'member')
            ->get(route('orders.show', $order->order_number))
            ->assertOk();
    }

    private function createOrder(?Member $member, string $orderNumber): Order
    {
        return Order::create([
            'order_number' => $orderNumber,
            'member_id' => $member?->id,
            'customer_name' => $member?->name ?? 'Guest Buyer',
            'customer_email' => $member?->email ?? 'guest@example.com',
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Kemang Raya No. 12',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_postal_code' => '12730',
            'shipping_method' => 'regular',
            'payment_method' => 'va_bca',
            'payment_status' => 'pending',
            'status' => 'pending',
            'subtotal_idr' => 1000000,
            'shipping_cost_idr' => 15000,
            'total_idr' => 1015000,
        ]);
    }
}
