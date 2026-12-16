<?php

namespace Tests\Feature;

use App\Models\Look;
use App\Models\Member;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CheckoutAndAdminTest extends TestCase
{
    use RefreshDatabase;

    public function test_checkout_fails_when_bag_is_empty(): void
    {
        $this->seed();
        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($customer, 'member');

        $this->post('/checkout', [
            'customer_name' => 'Budi Santoso',
            'customer_email' => 'budi@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Kemang Raya No. 12',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_postal_code' => '12730',
            'shipping_method' => 'regular',
            'payment_method' => 'va_bca',
        ])->assertSessionHasErrors('bag');
    }

    public function test_checkout_fails_when_variant_stock_is_insufficient(): void
    {
        $this->seed();
        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($customer, 'member');

        $variant = ProductVariant::where('stock', '>', 0)->firstOrFail();

        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ])->assertRedirect();

        // Simulate stock dropping to 0 before checkout submission
        $variant->update(['stock' => 0]);

        $this->post('/checkout', [
            'customer_name' => 'Budi Santoso',
            'customer_email' => 'budi@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Kemang Raya No. 12',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_postal_code' => '12730',
            'shipping_method' => 'regular',
            'payment_method' => 'va_bca',
        ])->assertSessionHasErrors('bag');

        $this->assertSame(0, Order::count());
    }

    public function test_checkout_creates_order_decrements_stock_and_clears_bag(): void
    {
        $this->seed();
        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($customer, 'member');

        $sneaker = Product::where('is_featured_sneaker', true)->firstOrFail();
        $variant = $sneaker->variants()->where('stock', '>=', 3)->firstOrFail();
        $initialStock = $variant->stock;

        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ])->assertRedirect();

        $response = $this->post('/checkout', [
            'customer_name' => 'Budi Santoso',
            'customer_email' => 'budi@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Kemang Raya No. 12',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_postal_code' => '12730',
            'shipping_method' => 'express',
            'payment_method' => 'qris',
            'notes' => 'Leave at lobby',
        ]);

        $order = Order::with('items')->firstOrFail();
        $response->assertRedirect(route('orders.show', $order->order_number));

        $expectedSubtotal = $variant->effectivePriceIdr() * 2;
        $this->assertSame($expectedSubtotal, $order->subtotal_idr);
        $this->assertSame(30000, $order->shipping_cost_idr);
        $this->assertSame($expectedSubtotal + 30000, $order->total_idr);
        $this->assertCount(1, $order->items);
        $this->assertSame($sneaker->name, $order->items->first()->product_name_snapshot);
        $this->assertSame($variant->size_label, $order->items->first()->size_label_snapshot);

        // Stock decremented atomically
        $this->assertSame($initialStock - 2, $variant->fresh()->stock);

        // Bag cleared & OrderSuccess renders
        $this->get(route('orders.show', $order->order_number))
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('OrderSuccess')
                ->where('order.order_number', $order->order_number)
                ->where('bag.count', 0)
            );
    }

    public function test_admin_routes_require_admin_role(): void
    {
        $this->seed();

        $this->get('/admin/products')->assertRedirect('/admin/login');
        $this->get('/admin/looks')->assertRedirect('/admin/login');
        $this->get('/admin/orders')->assertRedirect('/admin/login');

        $customer = User::factory()->create(['role' => 'customer']);
        $this->actingAs($customer)->get('/admin/products')->assertStatus(403);
        $this->post('/admin/logout');

        // Customer cannot sign in on admin login
        $this->post('/admin/login', [
            'email' => $customer->email,
            'password' => 'password',
        ])->assertSessionHasErrors('email');
        $this->assertGuest('web');

        // Admin signs in cleanly
        $this->post('/admin/login', [
            'email' => 'admin@kalda.id',
            'password' => 'KaldaAdmin2026!',
        ])->assertRedirect('/admin/products');

        $this->get('/admin/products')->assertStatus(200);
        $this->get('/admin/looks')->assertStatus(200);
        $this->get('/admin/orders')->assertStatus(200);
    }

    public function test_admin_can_crud_products_looks_and_update_order_status(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $this->actingAs($admin);

        // Create Product with variants
        $this->post('/admin/products', [
            'sku' => 'KLD-TEST-999',
            'name' => 'STUDIO LOAFER 99',
            'slug' => 'studio-loafer-99',
            'category' => 'footwear',
            'eyebrow' => "MEN'S FOOTWEAR",
            'description' => 'Test loafer',
            'price_idr' => 1950000,
            'primary_image' => '/images/kalda/products/sneaker-01-side.svg',
            'gallery_images' => ['/images/kalda/products/sneaker-01-side.svg'],
            'is_featured_sneaker' => true,
            'is_active' => true,
            'sort_order' => 99,
            'variants' => [
                ['size_label' => '41', 'stock' => 4, 'is_available' => true],
                ['size_label' => '42', 'stock' => 7, 'is_available' => true],
            ],
        ])->assertRedirect();

        $createdProduct = Product::where('sku', 'KLD-TEST-999')->with('variants')->firstOrFail();
        $this->assertCount(2, $createdProduct->variants);

        // Update Product
        $this->put("/admin/products/{$createdProduct->id}", [
            'sku' => 'KLD-TEST-999',
            'name' => 'STUDIO LOAFER 99 EDITED',
            'slug' => 'studio-loafer-99',
            'category' => 'footwear',
            'eyebrow' => "MEN'S FOOTWEAR",
            'price_idr' => 2050000,
            'primary_image' => '/images/kalda/products/sneaker-01-side.svg',
            'gallery_images' => ['/images/kalda/products/sneaker-01-side.svg'],
            'is_featured_sneaker' => true,
            'is_active' => true,
            'sort_order' => 99,
            'variants' => [
                ['size_label' => '42', 'stock' => 10, 'is_available' => true],
            ],
        ])->assertRedirect();

        $this->assertSame('STUDIO LOAFER 99 EDITED', $createdProduct->fresh()->name);
        $this->assertCount(1, $createdProduct->fresh()->variants);

        // Create Look with look_items
        $this->post('/admin/looks', [
            'code' => '07',
            'title' => 'Archive Night',
            'slug' => 'archive-night',
            'hero_image' => '/images/kalda/looks/look-01.svg',
            'is_active' => true,
            'sort_order' => 7,
            'items' => [
                [
                    'product_id' => $createdProduct->id,
                    'default_variant_id' => $createdProduct->fresh()->variants->first()->id,
                    'pin_x' => 45,
                    'pin_y' => 85,
                    'sort_order' => 1,
                ],
            ],
        ])->assertRedirect();

        $look07 = Look::where('code', '07')->with('items')->firstOrFail();
        $this->assertCount(1, $look07->items);

        // Delete Look & Product
        $this->delete("/admin/looks/{$look07->id}")->assertRedirect();
        $this->assertNull(Look::find($look07->id));

        $this->delete("/admin/products/{$createdProduct->id}")->assertRedirect();
        $this->assertNull(Product::find($createdProduct->id));

        // Update Order status
        $order = Order::create([
            'order_number' => 'KLD-20261201-TEST',
            'customer_name' => 'Test Buyer',
            'customer_email' => 'buyer@example.com',
            'customer_phone' => '0811111111',
            'shipping_address' => 'Jl. Sudirman',
            'shipping_city' => 'Jakarta',
            'shipping_postal_code' => '10210',
            'shipping_method' => 'regular',
            'payment_method' => 'va_bca',
            'payment_status' => 'pending',
            'status' => 'pending',
            'subtotal_idr' => 1490000,
            'shipping_cost_idr' => 15000,
            'total_idr' => 1505000,
        ]);

        $this->patch("/admin/orders/{$order->id}/status", [
            'status' => 'shipped',
            'payment_status' => 'paid',
        ])->assertRedirect();

        $this->assertSame('shipped', $order->fresh()->status);
        $this->assertSame('paid', $order->fresh()->payment_status);
    }
}
