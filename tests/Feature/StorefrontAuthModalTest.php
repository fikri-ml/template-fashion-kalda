<?php

namespace Tests\Feature;

use App\Models\BagItem;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class StorefrontAuthModalTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_can_login_via_modal_endpoint_and_merge_guest_bag(): void
    {
        $this->seed();

        $variant = ProductVariant::where('stock', '>=', 3)->firstOrFail();

        // Guest adds item to bag
        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ])->assertRedirect();

        // Customer logs in from storefront modal
        $this->from('/')->post('/login', [
            'role' => 'customer',
            'email' => 'customer@kalda.id',
            'password' => 'KaldaCustomer2026!',
            'remember' => true,
        ])->assertRedirect('/');

        $customer = User::where('email', 'customer@kalda.id')->firstOrFail();
        $this->assertAuthenticatedAs($customer);

        // Guest bag merged to persistent MySQL bag_items
        $this->assertDatabaseHas('bag_items', [
            'user_id' => $customer->id,
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ]);

        // Shared Inertia props carry auth.user and bag
        $this->get('/')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.email', 'customer@kalda.id')
                ->where('auth.user.role', 'customer')
                ->where('bag.count', 2)
            );
    }

    public function test_admin_login_via_storefront_modal_redirects_to_admin_panel(): void
    {
        $this->seed();

        $this->post('/login', [
            'role' => 'admin',
            'email' => 'admin@kalda.id',
            'password' => 'KaldaAdmin2026!',
        ])->assertRedirect('/admin/products');

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $this->assertAuthenticatedAs($admin);
    }

    public function test_customer_cannot_login_with_admin_role_selector_or_invalid_credentials(): void
    {
        $this->seed();

        $variant = ProductVariant::where('stock', '>=', 2)->firstOrFail();

        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect();

        // Customer trying admin role selector is rejected
        $this->from('/')->post('/login', [
            'role' => 'admin',
            'email' => 'customer@kalda.id',
            'password' => 'KaldaCustomer2026!',
        ])->assertRedirect('/')->assertSessionHasErrors('email');

        $this->assertGuest();

        // Wrong password returns validation error and keeps guest bag intact
        $this->from('/')->post('/login', [
            'role' => 'customer',
            'email' => 'customer@kalda.id',
            'password' => 'wrong-password',
        ])->assertRedirect('/')->assertSessionHasErrors('email');

        $this->assertGuest();

        $this->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user', null)
                ->where('bag.count', 1)
            );
    }

    public function test_customer_can_register_via_modal_and_role_spoofing_is_ignored(): void
    {
        $this->seed();

        $variant = ProductVariant::where('stock', '>=', 2)->firstOrFail();

        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect();

        $this->from('/')->post('/register', [
            'role' => 'admin',
            'name' => 'Rina Wijaya',
            'email' => 'rina@example.com',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
        ])->assertRedirect('/');

        $user = User::where('email', 'rina@example.com')->firstOrFail();
        $this->assertSame('customer', $user->role);
        $this->assertAuthenticatedAs($user);

        $this->assertSame(1, BagItem::where('user_id', $user->id)->count());

        // Logout clears authentication and redirects to home
        $this->post('/logout')->assertRedirect('/');
        $this->assertGuest();
    }
}
