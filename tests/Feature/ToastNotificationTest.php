<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ToastNotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_flash_notifications_are_shared_with_all_supported_types(): void
    {
        $this->withSession([
            'success' => 'Site settings updated.',
            'error' => 'Unable to save changes.',
            'warning' => 'Low stock remaining.',
            'info' => 'New archive release is live.',
        ])->get('/')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->where('flash.id', fn ($id) => is_string($id) && $id !== '')
                ->where('flash.success', 'Site settings updated.')
                ->where('flash.error', 'Unable to save changes.')
                ->where('flash.warning', 'Low stock remaining.')
                ->where('flash.info', 'New archive release is live.')
            );
    }

    public function test_storefront_logout_flashes_a_notification(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->post('/logout')
            ->assertRedirect('/')
            ->assertSessionHas('success');
    }

    public function test_admin_login_and_logout_flash_notifications(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'password' => 'KaldaAdmin2026!',
        ]);

        $this->post('/admin/login', [
            'email' => $admin->email,
            'password' => 'KaldaAdmin2026!',
        ])
            ->assertRedirect(route('admin.products.index'))
            ->assertSessionHas('success');

        $this->actingAs($admin)
            ->post('/admin/logout')
            ->assertRedirect(route('admin.login'))
            ->assertSessionHas('success');
    }
}
