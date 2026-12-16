<?php

namespace Tests\Feature;

use App\Mail\OtpMail;
use App\Models\BagItem;
use App\Models\Member;
use App\Models\ProductVariant;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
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
            'otp_channel' => 'email',
        ])->assertRedirect('/')->assertSessionHasErrors('email');

        Mail::assertNothingSent();

        // Valid new customer sends 6-digit OTP email
        $this->from('/')->post('/register/send-otp', [
            'name' => 'Nadia Kusuma',
            'email' => 'nadia@example.com',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
            'otp_channel' => 'email',
        ])->assertRedirect('/')->assertSessionHasNoErrors();

        $otp = $this->cachedOtp('nadia@example.com');

        $this->assertMatchesRegularExpression('/^\d{6}$/', (string) $otp['code']);
        $this->assertSame(0, $otp['attempts']);
        $this->assertSame('email', $otp['channel']);
        $this->assertNull($otp['phone']);
        $this->assertDatabaseMissing('users', ['email' => 'nadia@example.com']);

        Mail::assertSent(OtpMail::class, function (OtpMail $mail) use ($otp): bool {
            return $mail->hasTo('nadia@example.com')
                && $mail->code === $otp['code']
                && $mail->recipientName === 'Nadia Kusuma';
        });
    }

    public function test_whatsapp_otp_is_normalized_and_simulated_locally_when_gateway_is_missing(): void
    {
        Mail::fake();
        $this->app['env'] = 'local';
        $this->withoutMiddleware(PreventRequestForgery::class);
        $this->seed();

        $response = $this->from('/')->post('/register/send-otp', [
            'name' => 'Nadia Kusuma',
            'email' => 'nadia-wa@example.com',
            'phone' => '0812-3456-7890',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
            'otp_channel' => 'whatsapp',
        ]);

        $response->assertRedirect('/')->assertSessionHasNoErrors();

        $otp = $this->cachedOtp('nadia-wa@example.com');

        $this->assertSame('whatsapp', $otp['channel']);
        $this->assertSame('6281234567890', $otp['phone']);
        $this->assertMatchesRegularExpression('/^\d{6}$/', (string) $otp['code']);
        $this->assertDatabaseMissing('users', ['email' => 'nadia-wa@example.com']);

        $response->assertSessionHas('success', function (string $message) use ($otp): bool {
            return str_contains($message, 'simulasi lokal')
                && str_contains($message, (string) $otp['code']);
        });

        Mail::assertNothingSent();
    }

    public function test_whatsapp_channel_requires_phone_and_valid_channel(): void
    {
        $this->seed();

        $this->from('/')->post('/register/send-otp', [
            'name' => 'Nadia Kusuma',
            'email' => 'nadia-no-phone@example.com',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
            'otp_channel' => 'whatsapp',
        ])->assertRedirect('/')->assertSessionHasErrors('phone');

        $this->from('/')->post('/register/send-otp', [
            'name' => 'Nadia Kusuma',
            'email' => 'nadia-invalid-channel@example.com',
            'phone' => '081234567890',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
            'otp_channel' => 'sms',
        ])->assertRedirect('/')->assertSessionHasErrors('otp_channel');

        $this->assertDatabaseMissing('users', ['email' => 'nadia-no-phone@example.com']);
        $this->assertDatabaseMissing('users', ['email' => 'nadia-invalid-channel@example.com']);
    }

    public function test_verify_otp_handles_wrong_attempts_resend_and_creates_verified_customer_with_bag_merge(): void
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
            'otp_channel' => 'email',
        ])->assertRedirect();

        $otp = $this->cachedOtp('surya@example.com');

        // Wrong code increments attempts
        $this->from('/')->post('/register/verify-otp', [
            'email' => 'surya@example.com',
            'code' => $otp['code'] === '000000' ? '111111' : '000000',
        ])->assertRedirect('/')->assertSessionHasErrors('code');

        $this->assertSame(1, $this->cachedOtp('surya@example.com')['attempts']);
        $this->assertGuest();

        // Resend refreshes code and resets attempts
        $this->from('/')->post('/register/resend-otp', [
            'email' => 'surya@example.com',
        ])->assertRedirect('/')->assertSessionHasNoErrors();

        $refreshed = $this->cachedOtp('surya@example.com');
        $this->assertSame(0, $refreshed['attempts']);
        $this->assertMatchesRegularExpression('/^\d{6}$/', (string) $refreshed['code']);

        // Exceeding max attempts (5) blocks verification
        $refreshed['attempts'] = 5;
        $this->putCachedOtp('surya@example.com', $refreshed);

        $this->from('/')->post('/register/verify-otp', [
            'email' => 'surya@example.com',
            'code' => $refreshed['code'],
        ])->assertRedirect('/')->assertSessionHasErrors('code');

        // Reset attempts via resend, then verify with valid code
        $this->from('/')->post('/register/resend-otp', [
            'email' => 'surya@example.com',
        ])->assertRedirect();

        $validOtp = $this->cachedOtp('surya@example.com');

        $this->from('/')->post('/register/verify-otp', [
            'email' => 'surya@example.com',
            'code' => $validOtp['code'],
        ])->assertRedirect('/');

        $user = Member::where('email', 'surya@example.com')->firstOrFail();
        $this->assertNotNull($user->email_verified_at);
        $this->assertNull($user->phone);
        $this->assertAuthenticatedAs($user, 'member');

        // OTP payload is cleared after verification
        $this->assertNull(Cache::get($this->otpCacheKey('surya@example.com')));

        // Authenticated member can add item to DB bag_items
        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect();

        $this->assertDatabaseHas('bag_items', [
            'member_id' => $user->id,
            'product_variant_id' => $variant->id,
            'quantity' => 1,
        ]);

        // Verify password was not double-hashed (can log out and log back in)
        $this->post('/logout')->assertRedirect('/');
        $this->assertGuest('member');

        $this->from('/')->post('/login', [
            'email' => 'surya@example.com',
            'password' => 'KaldaUser2026!',
        ])->assertRedirect('/');

        $this->assertAuthenticatedAs($user, 'member');
        $this->assertSame(1, BagItem::where('member_id', $user->id)->count());
    }

    public function test_expired_otp_is_rejected_and_cleared(): void
    {
        Mail::fake();
        $this->seed();

        $this->post('/register/send-otp', [
            'name' => 'Expired User',
            'email' => 'expired@example.com',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
            'otp_channel' => 'email',
        ])->assertRedirect();

        $otp = $this->cachedOtp('expired@example.com');
        $otp['expires_at'] = now()->subMinute()->toIso8601String();
        $this->putCachedOtp('expired@example.com', $otp);

        $this->from('/')->post('/register/verify-otp', [
            'email' => 'expired@example.com',
            'code' => $otp['code'],
        ])->assertRedirect('/')->assertSessionHasErrors('code');

        $this->assertNull(Cache::get($this->otpCacheKey('expired@example.com')));
        $this->assertDatabaseMissing('users', ['email' => 'expired@example.com']);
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
            'otp_channel' => 'email',
        ])->assertRedirect('/')->assertSessionHasErrors('email');
    }

    /**
     * @return array<string, mixed>
     */
    private function cachedOtp(string $email): array
    {
        $payload = Cache::get($this->otpCacheKey($email));

        $this->assertIsArray($payload);

        return $payload;
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function putCachedOtp(string $email, array $payload): void
    {
        Cache::put($this->otpCacheKey($email), $payload, now()->addMinutes(10));
    }

    private function otpCacheKey(string $email): string
    {
        return 'register-otp:'.sha1(strtolower(trim($email)));
    }
}
