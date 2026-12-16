<?php

namespace Tests\Feature;

use App\Mail\OtpMail;
use App\Models\Member;
use App\Services\WhatsAppSettingsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class ForgotPasswordOtpTest extends TestCase
{
    use RefreshDatabase;

    public function test_send_otp_via_email_stores_cached_otp_and_dispatches_password_reset_mail(): void
    {
        Mail::fake();
        $this->seed();

        $user = Member::where('email', 'customer@kalda.id')->firstOrFail();

        $response = $this->from('/')->post('/forgot-password/send-otp', [
            'identifier' => 'customer@kalda.id',
            'otp_channel' => 'email',
        ]);

        $response->assertRedirect('/')->assertSessionHasNoErrors();
        $response->assertSessionHas('forgot_password', function (array $payload): bool {
            return ($payload['step'] ?? null) === 'otp'
                && ($payload['channel'] ?? null) === 'email'
                && ($payload['masked_target'] ?? null) === 'cus***@kalda.id';
        });

        $cached = Cache::get('forgot-password-otp:'.$user->id);
        $this->assertIsArray($cached);
        $this->assertMatchesRegularExpression('/^\d{6}$/', (string) $cached['code']);
        $this->assertSame(0, $cached['attempts']);

        Mail::assertSent(OtpMail::class, function (OtpMail $mail) use ($user, $cached): bool {
            return $mail->hasTo($user->email)
                && $mail->code === $cached['code']
                && $mail->purpose === 'password_reset'
                && $mail->envelope()->subject === 'KALDA — Kode Verifikasi Reset Password';
        });
    }

    public function test_send_otp_via_whatsapp_normalizes_phone_and_dispatches_via_fonnte(): void
    {
        Http::fake([
            'https://api.fonnte.com/send' => Http::response(['status' => true, 'detail' => 'sent'], 200),
        ]);

        $this->seed();
        $user = Member::create([
            'name' => 'Ferdi',
            'email' => 'ferdi@example.com',
            'phone' => '6283171715438',
            'password' => bcrypt('password123'),
        ]);

        app(WhatsAppSettingsService::class)->updateSettings([
            'wa_enabled' => true,
            'wa_provider' => 'fonnte',
            'wa_api_key' => 'test-fonnte-token',
            'wa_sender_number' => '6283171715438',
        ]);

        $response = $this->from('/')->post('/forgot-password/send-otp', [
            'identifier' => '0831-7171-5438',
            'otp_channel' => 'whatsapp',
        ]);

        $response->assertRedirect('/')->assertSessionHasNoErrors();
        $response->assertSessionHas('forgot_password', function (array $payload): bool {
            return ($payload['step'] ?? null) === 'otp'
                && ($payload['channel'] ?? null) === 'whatsapp'
                && ($payload['masked_target'] ?? null) === '0831****5438';
        });

        $cached = Cache::get('forgot-password-otp:'.$user->id);
        $this->assertIsArray($cached);
        $this->assertSame('whatsapp', $cached['channel']);

        Http::assertSent(fn ($request): bool => $request->url() === 'https://api.fonnte.com/send'
            && $request['target'] === '6283171715438'
            && str_contains((string) $request['message'], (string) $cached['code']));
    }

    public function test_send_otp_validates_missing_account_and_missing_phone_for_whatsapp(): void
    {
        $this->seed();

        $this->from('/')->post('/forgot-password/send-otp', [
            'identifier' => 'tidak-ada@example.com',
            'otp_channel' => 'email',
        ])->assertRedirect('/')->assertSessionHasErrors('identifier');

        $userWithoutPhone = Member::create([
            'name' => 'No Phone',
            'email' => 'nophone@example.com',
            'phone' => null,
            'password' => bcrypt('password123'),
        ]);

        $this->from('/')->post('/forgot-password/send-otp', [
            'identifier' => $userWithoutPhone->email,
            'otp_channel' => 'whatsapp',
        ])->assertRedirect('/')->assertSessionHasErrors('otp_channel');
    }

    public function test_verify_otp_burns_cache_after_five_failed_attempts(): void
    {
        Mail::fake();
        $this->seed();

        $user = Member::where('email', 'customer@kalda.id')->firstOrFail();

        $this->post('/forgot-password/send-otp', [
            'identifier' => $user->email,
            'otp_channel' => 'email',
        ])->assertSessionHasNoErrors();

        $cached = Cache::get('forgot-password-otp:'.$user->id);
        $wrongCode = $cached['code'] === '000000' ? '111111' : '000000';

        for ($attempt = 1; $attempt <= 4; $attempt++) {
            $this->from('/')->post('/forgot-password/verify-otp', [
                'identifier' => $user->email,
                'otp' => $wrongCode,
            ])->assertRedirect('/')->assertSessionHasErrors('otp');

            $this->assertNotNull(Cache::get('forgot-password-otp:'.$user->id));
        }

        // Fifth failed attempt invalidates OTP cache
        $this->from('/')->post('/forgot-password/verify-otp', [
            'identifier' => $user->email,
            'otp' => $wrongCode,
        ])->assertRedirect('/')->assertSessionHasErrors('otp');

        $this->assertNull(Cache::get('forgot-password-otp:'.$user->id));
    }

    public function test_user_can_verify_otp_once_reset_password_and_login_with_new_password(): void
    {
        Mail::fake();
        $this->seed();

        $user = Member::where('email', 'customer@kalda.id')->firstOrFail();

        $this->post('/forgot-password/send-otp', [
            'identifier' => $user->email,
            'otp_channel' => 'email',
        ])->assertSessionHasNoErrors();

        $cached = Cache::get('forgot-password-otp:'.$user->id);
        $code = (string) $cached['code'];

        $verifyResponse = $this->from('/')->post('/forgot-password/verify-otp', [
            'identifier' => $user->email,
            'otp' => $code,
        ]);

        $verifyResponse->assertRedirect('/')->assertSessionHasNoErrors();
        $this->assertNull(Cache::get('forgot-password-otp:'.$user->id));

        $forgotFlash = session('forgot_password');
        $this->assertIsArray($forgotFlash);
        $this->assertSame('reset', $forgotFlash['step']);
        $resetToken = (string) $forgotFlash['reset_token'];
        $this->assertNotEmpty($resetToken);

        // OTP cannot be reused
        $this->from('/')->post('/forgot-password/verify-otp', [
            'identifier' => $user->email,
            'otp' => $code,
        ])->assertRedirect('/')->assertSessionHasErrors('otp');

        $resetResponse = $this->from('/')->post('/forgot-password/reset', [
            'identifier' => $user->email,
            'reset_token' => $resetToken,
            'password' => 'NewArchivePass2026!',
            'password_confirmation' => 'NewArchivePass2026!',
        ]);

        $resetResponse->assertRedirect('/')->assertSessionHasNoErrors();

        $user->refresh();
        $this->assertTrue(Hash::check('NewArchivePass2026!', $user->password));

        // Reset token cannot be reused
        $this->from('/')->post('/forgot-password/reset', [
            'identifier' => $user->email,
            'reset_token' => $resetToken,
            'password' => 'AnotherPass2026!',
            'password_confirmation' => 'AnotherPass2026!',
        ])->assertRedirect('/')->assertSessionHasErrors('reset_token');

        // Login with new password succeeds
        $this->post('/login', [
            'email' => $user->email,
            'password' => 'NewArchivePass2026!',
            'role' => 'customer',
        ])->assertSessionHasNoErrors();

        $this->assertAuthenticatedAs($user, 'member');
    }
}
