<?php

namespace Tests\Feature;

use App\Mail\RegisterOtpMail;
use App\Models\BagItem;
use App\Models\ProductVariant;
use App\Models\RegistrationOtp;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class RegisterOtpTest extends TestCase
{
    use RefreshDatabase;

    public function test_send_otp_validates_email_uniqueness_and_dispatches_six_digit_mail(): void
    {
        Mail::fake();
        $this->seed();

        // Duplicate email in users table is rejected
        $this->from('/')->post('/register/send-otp', [
            'name' => 'Duplicate',
            'email' => 'customer@kalda.id',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
        ])->assertRedirect('/')->assertSessionHasErrors('email');

        Mail::assertNothingSent();

        // Valid new customer sends 6-digit OTP email
        $this->from('/')->post('/register/send-otp', [
            'name' => 'Nadia Kusuma',
            'email' => 'nadia@example.com',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
        ])->assertRedirect('/');

        $otp = RegistrationOtp::where('email', 'nadia@example.com')->firstOrFail();
        $this->assertMatchesRegularExpression('/^\d{6}$/', $otp->code);
        $this->assertSame(0, $otp->attempts);
        $this->assertNull($otp->verified_at);

        Mail::assertSent(RegisterOtpMail::class, function (RegisterOtpMail $mail) use ($otp): bool {
            return $mail->hasTo('nadia@example.com')
                && $mail->code === $otp->code
                && $mail->recipientName === 'Nadia Kusuma';
        });
    }

    public function test_verify_otp_handles_wrong_attempts_expiry_and_creates_verified_customer_with_bag_merge(): void
    {
        Mail::fake();
        $this->seed();

        $variant = ProductVariant::where('stock', '>=', 2)->firstOrFail();

        // Guest adds item to bag before registering
        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect();

        $this->post('/register/send-otp', [
            'name' => 'Surya Pratama',
            'email' => 'surya@example.com',
            'password' => 'KaldaUser2026!',
            'password_confirmation' => 'KaldaUser2026!',
        ])->assertRedirect();

        $otp = RegistrationOtp::where('email', 'surya@example.com')->firstOrFail();

        // Wrong code increments attempts
        $this->from('/')->post('/register/verify-otp', [
            'email' => 'surya@example.com',
            'code' => $otp->code === '000000' ? '111111' : '000000',
        ])->assertRedirect('/')->assertSessionHasErrors('code');

        $this->assertSame(1, $otp->fresh()->attempts);
        $this->assertGuest();

        // Expired OTP is rejected
        $otp->update(['expires_at' => now()->subMinute()]);
        $this->from('/')->post('/register/verify-otp', [
            'email' => 'surya@example.com',
            'code' => $otp->code,
        ])->assertRedirect('/')->assertSessionHasErrors('code');

        // Resend refreshes code, resets attempts, extends expiry
        $this->from('/')->post('/register/resend-otp', [
            'email' => 'surya@example.com',
        ])->assertRedirect('/');

        $refreshed = $otp->fresh();
        $this->assertSame(0, $refreshed->attempts);
        $this->assertTrue($refreshed->expires_at->isFuture());

        // Exceeding max attempts (5) blocks verification
        $refreshed->update(['attempts' => 5]);
        $this->from('/')->post('/register/verify-otp', [
            'email' => 'surya@example.com',
            'code' => $refreshed->code,
        ])->assertRedirect('/')->assertSessionHasErrors('code');

        // Reset attempts via resend, then verify with valid code
        $this->from('/')->post('/register/resend-otp', [
            'email' => 'surya@example.com',
        ])->assertRedirect();

        $validOtp = $otp->fresh();
        $this->from('/')->post('/register/verify-otp', [
            'email' => 'surya@example.com',
            'code' => $validOtp->code,
        ])->assertRedirect('/');

        $user = User::where('email', 'surya@example.com')->firstOrFail();
        $this->assertSame('customer', $user->role);
        $this->assertNotNull($user->email_verified_at);
        $this->assertNotNull($validOtp->fresh()->verified_at);
        $this->assertAuthenticatedAs($user);

        // Guest bag merged to DB bag_items
        $this->assertDatabaseHas('bag_items', [
            'user_id' => $user->id,
            'product_variant_id' => $variant->id,
            'quantity' => 1,
        ]);

        // Verify password was not double-hashed (can log out and log back in)
        $this->post('/logout')->assertRedirect('/');
        $this->assertGuest();

        $this->from('/')->post('/login', [
            'role' => 'customer',
            'email' => 'surya@example.com',
            'password' => 'KaldaUser2026!',
        ])->assertRedirect('/');

        $this->assertAuthenticatedAs($user);
        $this->assertSame(1, BagItem::where('user_id', $user->id)->count());
    }

    public function test_send_otp_returns_clear_validation_error_when_smtp_credentials_are_missing(): void
    {
        config([
            'mail.default' => 'smtp',
            'mail.mailers.smtp.username' => 'your-gmail@gmail.com',
            'mail.mailers.smtp.password' => 'your-16-char-app-password',
        ]);

        $this->from('/')->post('/register/send-otp', [
            'name' => 'Test User',
            'email' => 'testuser@example.com',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
        ])->assertRedirect('/')->assertSessionHasErrors('email');
    }
}
