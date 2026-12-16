<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MultiGuardAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_and_member_sessions_can_be_active_simultaneously_without_overwriting(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $member = Member::where('email', 'customer@kalda.id')->firstOrFail();

        // Admin logs in via dedicated /admin/login (web guard)
        $this->post('/admin/login', [
            'email' => 'admin@kalda.id',
            'password' => 'KaldaAdmin2026!',
        ])->assertRedirect('/admin/products');

        $this->assertAuthenticatedAs($admin, 'web');

        // Member logs in via storefront /login (member guard) in the same browser session
        $this->from('/')->post('/login', [
            'email' => 'customer@kalda.id',
            'password' => 'KaldaCustomer2026!',
        ])->assertRedirect('/');

        // Both guards remain authenticated concurrently
        $this->assertAuthenticatedAs($admin, 'web');
        $this->assertAuthenticatedAs($member, 'member');

        // Inertia shares auth.admin (web) and auth.member (member) separately
        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.admin.email', 'admin@kalda.id')
                ->where('auth.admin.role', 'admin')
                ->where('auth.member.email', 'customer@kalda.id')
            );

        // Storefront logout logs out member only; admin remains active
        $this->post('/logout')->assertRedirect('/');
        $this->assertGuest('member');
        $this->assertAuthenticatedAs($admin, 'web');
        $this->get('/admin/products')->assertOk();

        // Re-login member, then admin logout logs out web only; member remains active
        $this->from('/')->post('/login', [
            'email' => 'customer@kalda.id',
            'password' => 'KaldaCustomer2026!',
        ])->assertRedirect('/');

        $this->post('/admin/logout')->assertRedirect('/admin/login');
        $this->assertGuest('web');
        $this->assertAuthenticatedAs($member, 'member');
        $this->get('/checkout')->assertOk();
    }

    public function test_storefront_login_rejects_admin_accounts_and_admin_login_rejects_members(): void
    {
        $this->seed();

        // Admin cannot log in through storefront /login
        $this->from('/')->post('/login', [
            'email' => 'admin@kalda.id',
            'password' => 'KaldaAdmin2026!',
        ])->assertRedirect('/')->assertSessionHasErrors('email');

        $this->assertGuest('member');
        $this->assertGuest('web');

        // Member cannot log in through /admin/login
        $this->from('/admin/login')->post('/admin/login', [
            'email' => 'customer@kalda.id',
            'password' => 'KaldaCustomer2026!',
        ])->assertRedirect('/admin/login')->assertSessionHasErrors('email');

        $this->assertGuest('web');
        $this->assertGuest('member');
    }

    public function test_admin_login_page_renders_dedicated_admin_login_for_guests(): void
    {
        $this->get('/admin/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Admin/Login'));
    }

    public function test_registering_customer_creates_member_record_and_authenticates_member_guard(): void
    {
        $this->seed();

        $this->from('/')->post('/register', [
            'name' => 'Siti Rahma',
            'email' => 'siti@example.com',
            'phone' => '081234509876',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
        ])->assertRedirect('/');

        $this->assertDatabaseHas('members', [
            'email' => 'siti@example.com',
            'phone' => '6281234509876',
        ]);
        $this->assertDatabaseMissing('users', [
            'email' => 'siti@example.com',
        ]);

        $member = Member::where('email', 'siti@example.com')->firstOrFail();
        $this->assertAuthenticatedAs($member, 'member');
        $this->assertGuest('web');
    }
}
