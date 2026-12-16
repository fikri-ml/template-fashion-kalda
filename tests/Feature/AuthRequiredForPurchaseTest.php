<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthRequiredForPurchaseTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_add_to_bag_access_checkout_or_view_orders(): void
    {
        $this->seed();
        $variant = ProductVariant::query()->where('is_available', true)->firstOrFail();

        $expectedRedirect = '/?login=1&auth_notice=purchase';

        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect($expectedRedirect);

        $this->get('/checkout')->assertRedirect($expectedRedirect);

        $this->post('/checkout', [
            'customer_name' => 'Guest',
            'customer_email' => 'guest@example.com',
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Sudirman No. 1',
            'shipping_city' => 'Jakarta',
            'shipping_postal_code' => '12190',
            'shipping_method' => 'regular',
            'payment_method' => 'cod',
        ])->assertRedirect($expectedRedirect);

        $order = Order::create([
            'order_number' => 'KLD-2026-8801',
            'customer_name' => 'Test User',
            'customer_email' => 'test@example.com',
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Sudirman No. 1',
            'shipping_city' => 'Jakarta',
            'shipping_postal_code' => '12190',
            'shipping_method' => 'regular',
            'payment_method' => 'cod',
            'payment_status' => 'unpaid',
            'status' => 'processing',
            'subtotal_idr' => 100000,
            'shipping_cost_idr' => 20000,
            'total_idr' => 120000,
        ]);

        $this->get("/orders/{$order->order_number}")->assertRedirect($expectedRedirect);

        // Admin logged into web guard without member guard is still blocked from member purchase endpoints
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $this->actingAs($admin, 'web')
            ->post('/bag/items', [
                'product_variant_id' => $variant->id,
                'quantity' => 1,
            ])->assertRedirect($expectedRedirect);

        $this->actingAs($admin, 'web')
            ->get('/checkout')
            ->assertRedirect($expectedRedirect);
    }

    public function test_guest_redirected_from_checkout_is_returned_to_checkout_after_customer_login(): void
    {
        $this->seed();

        $this->get('/checkout')->assertRedirect('/?login=1&auth_notice=purchase');

        $this->post('/login', [
            'email' => 'customer@kalda.id',
            'password' => 'KaldaCustomer2026!',
        ])->assertRedirect('/checkout');

        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->assertAuthenticatedAs($customer, 'member');
    }

    public function test_guest_redirected_from_checkout_cannot_login_as_admin_on_storefront(): void
    {
        $this->seed();

        $this->get('/checkout')->assertRedirect('/?login=1&auth_notice=purchase');

        $this->from('/')->post('/login', [
            'email' => 'admin@kalda.id',
            'password' => 'KaldaAdmin2026!',
        ])->assertRedirect('/')->assertSessionHasErrors('email');

        $this->assertGuest('member');
        $this->assertGuest('web');
    }

    public function test_authenticated_customer_can_add_to_bag_and_checkout(): void
    {
        $this->seed();
        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $variant = ProductVariant::query()->where('stock', '>=', 2)->where('is_available', true)->firstOrFail();

        $this->actingAs($customer, 'member')
            ->post('/bag/items', [
                'product_variant_id' => $variant->id,
                'quantity' => 1,
            ])->assertRedirect();

        $this->actingAs($customer, 'member')
            ->get('/checkout')
            ->assertOk();

        $this->actingAs($customer, 'member')
            ->post('/checkout', [
                'customer_name' => $customer->name,
                'customer_email' => $customer->email,
                'customer_phone' => '081234567890',
                'shipping_address' => 'Jl. Senopati No. 12',
                'shipping_city' => 'Jakarta Selatan',
                'shipping_postal_code' => '12190',
                'shipping_method' => 'regular',
                'payment_method' => 'cod',
            ])->assertRedirect();

        $this->assertDatabaseHas('orders', [
            'member_id' => $customer->id,
            'customer_email' => $customer->email,
        ]);
    }
}
