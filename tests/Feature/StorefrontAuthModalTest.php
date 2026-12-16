<?php

namespace Tests\Feature;

use App\Models\BagItem;
use App\Models\Member;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class StorefrontAuthModalTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_can_login_via_modal_endpoint_and_persist_bag(): void
    {
        $this->seed();

        $variant = ProductVariant::where('stock', '>=', 3)->firstOrFail();

        // Guest cannot add to bag before login
        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ])->assertRedirect('/?login=1&auth_notice=purchase');

        // Customer logs in from storefront modal
        $this->from('/')->post('/login', [
            'email' => 'customer@kalda.id',
            'password' => 'KaldaCustomer2026!',
            'remember' => true,
        ])->assertRedirect('/');

        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->assertAuthenticatedAs($customer, 'member');

        // Authenticated customer adds item to persistent MySQL bag_items
        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ])->assertRedirect();

        $this->assertDatabaseHas('bag_items', [
            'member_id' => $customer->id,
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ]);

        // Shared Inertia props carry auth.member and bag
        $this->get('/')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.member.email', 'customer@kalda.id')
                ->where('bag.count', 2)
            );
    }

    public function test_admin_cannot_login_via_storefront_modal_and_must_use_admin_login(): void
    {
        $this->seed();

        $this->from('/')->post('/login', [
            'email' => 'admin@kalda.id',
            'password' => 'KaldaAdmin2026!',
        ])->assertRedirect('/')->assertSessionHasErrors('email');

        $this->assertGuest('member');
        $this->assertGuest('web');

        $this->post('/admin/login', [
            'email' => 'admin@kalda.id',
            'password' => 'KaldaAdmin2026!',
        ])->assertRedirect('/admin/products');

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $this->assertAuthenticatedAs($admin, 'web');
    }

    public function test_customer_can_login_with_normalized_phone_number(): void
    {
        $this->seed();

        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $customer->forceFill(['phone' => '6281234567890'])->save();

        foreach (['081234567890', '6281234567890', '+6281234567890'] as $phoneInput) {
            $this->from('/')->post('/login', [
                'email' => $phoneInput,
                'password' => 'KaldaCustomer2026!',
            ])->assertRedirect('/');

            $this->assertAuthenticatedAs($customer, 'member');
            $this->post('/logout');
            $this->assertGuest('member');
        }
    }

    public function test_admin_login_page_renders_dedicated_portal_for_guests(): void
    {
        $this->get('/admin/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Admin/Login'));
    }

    public function test_invalid_credentials_return_validation_error(): void
    {
        $this->seed();

        // Wrong password returns validation error
        $this->from('/')->post('/login', [
            'email' => 'customer@kalda.id',
            'password' => 'wrong-password',
        ])->assertRedirect('/')->assertSessionHasErrors('email');

        $this->assertGuest();

        // Unknown phone returns validation error
        $this->from('/')->post('/login', [
            'email' => '089999999999',
            'password' => 'KaldaCustomer2026!',
        ])->assertRedirect('/')->assertSessionHasErrors('email');

        $this->assertGuest();

        $this->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user', null)
                ->where('bag.count', 0)
            );
    }

    public function test_customer_can_register_via_modal_and_role_spoofing_is_ignored(): void
    {
        $this->seed();

        $this->from('/')->post('/register', [
            'role' => 'admin',
            'name' => 'Rina Wijaya',
            'email' => 'rina@example.com',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
        ])->assertRedirect('/');

        $member = Member::where('email', 'rina@example.com')->firstOrFail();
        $this->assertAuthenticatedAs($member, 'member');
        $this->assertGuest('web');

        // Authenticated member can now add items to bag
        $variant = ProductVariant::where('stock', '>=', 2)->firstOrFail();
        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect();

        $this->assertSame(1, BagItem::where('member_id', $member->id)->count());

        // Logout clears member authentication and redirects to home
        $this->post('/logout')->assertRedirect('/');
        $this->assertGuest('member');
    }
}
