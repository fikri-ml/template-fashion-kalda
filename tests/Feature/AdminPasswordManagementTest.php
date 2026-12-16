<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminPasswordManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_change_their_password(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->put('/admin/password', [
                'current_password' => 'KaldaAdmin2026!',
                'password' => 'NewAdminPassword2026!',
                'password_confirmation' => 'NewAdminPassword2026!',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertTrue(Hash::check('NewAdminPassword2026!', $admin->fresh()->password));
    }

    public function test_admin_password_change_requires_the_current_password(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->put('/admin/password', [
                'current_password' => 'WrongPassword2026!',
                'password' => 'NewAdminPassword2026!',
                'password_confirmation' => 'NewAdminPassword2026!',
            ])
            ->assertSessionHasErrors('current_password');

        $this->assertTrue(Hash::check('KaldaAdmin2026!', $admin->fresh()->password));
    }

    public function test_admin_can_request_a_password_reset_link(): void
    {
        $this->seed();
        Notification::fake();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->from('/admin/forgot-password')
            ->post('/admin/forgot-password', ['email' => $admin->email])
            ->assertRedirect('/admin/forgot-password')
            ->assertSessionHas('success');

        Notification::assertSentTo($admin, ResetPassword::class);
    }

    public function test_non_admin_cannot_request_an_admin_password_reset_link(): void
    {
        $this->seed();
        Notification::fake();

        $customer = User::factory()->create([
            'role' => 'customer',
            'password' => Hash::make('KaldaCustomer2026!'),
        ]);

        $this->from('/admin/forgot-password')
            ->post('/admin/forgot-password', ['email' => $customer->email])
            ->assertSessionHasErrors('email');

        Notification::assertNotSentTo($customer, ResetPassword::class);
    }

    public function test_admin_can_reset_their_password_with_a_valid_token(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $token = Password::broker()->createToken($admin);

        $this->post('/admin/reset-password', [
            'token' => $token,
            'email' => $admin->email,
            'password' => 'ResetAdminPassword2026!',
            'password_confirmation' => 'ResetAdminPassword2026!',
        ])
            ->assertRedirect(route('admin.login'))
            ->assertSessionHas('success');

        $this->assertTrue(Hash::check('ResetAdminPassword2026!', $admin->fresh()->password));
    }

    public function test_non_admin_cannot_reset_an_admin_password(): void
    {
        $this->seed();

        $customer = User::factory()->create([
            'role' => 'customer',
            'password' => Hash::make('KaldaCustomer2026!'),
        ]);
        $token = Password::broker()->createToken($customer);

        $this->post('/admin/reset-password', [
            'token' => $token,
            'email' => $customer->email,
            'password' => 'ResetCustomerPassword2026!',
            'password_confirmation' => 'ResetCustomerPassword2026!',
        ])->assertSessionHasErrors('email');

        $this->assertTrue(Hash::check('KaldaCustomer2026!', $customer->fresh()->password));
    }

    public function test_admin_password_pages_render(): void
    {
        $this->get('/admin/forgot-password')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page->component('Admin/ForgotPassword'));

        $this->get('/admin/reset-password/test-token?email=admin@kalda.id')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/ResetPassword')
                ->where('token', 'test-token')
                ->where('email', 'admin@kalda.id')
            );
    }
}
