<?php

namespace Tests\Feature;

use App\Mail\MailConfigurationTestMail;
use App\Mail\OtpMail;
use App\Models\SiteSetting;
use App\Models\User;
use App\Services\MailSettingsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use RuntimeException;
use Tests\TestCase;

class AdminEmailSettingsTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array<string, mixed>
     */
    private function validPayload(array $overrides = []): array
    {
        return array_merge([
            'mail_use_database' => true,
            'mail_preset' => 'mailtrap',
            'mail_mailer' => 'smtp',
            'mail_host' => 'sandbox.smtp.mailtrap.io',
            'mail_port' => 2525,
            'mail_encryption' => 'tls',
            'mail_username' => 'mailtrap-user',
            'mail_password' => 'mailtrap-secret',
            'mail_from_address' => 'no-reply@kalda.id',
            'mail_from_name' => 'KALDA Studio',
        ], $overrides);
    }

    public function test_email_settings_endpoints_require_admin_role(): void
    {
        $this->seed();

        $this->put('/admin/settings/email', $this->validPayload())->assertRedirect('/admin/login');
        $this->post('/admin/settings/email/test', [
            'test_email_address' => 'qa@example.com',
        ])->assertRedirect('/admin/login');

        $customer = User::where('email', 'customer@kalda.id')->firstOrFail();

        $this->actingAs($customer)
            ->put('/admin/settings/email', $this->validPayload())
            ->assertForbidden();
        $this->actingAs($customer)
            ->post('/admin/settings/email/test', ['test_email_address' => 'qa@example.com'])
            ->assertForbidden();
    }

    public function test_admin_can_save_email_settings_without_exposing_password_and_blank_keeps_stored_password(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->put('/admin/settings/email', $this->validPayload())
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $service = app(MailSettingsService::class);
        $stored = $service->getStoredSettings();

        $this->assertTrue($stored['mail_use_database']);
        $this->assertSame('mailtrap', $stored['mail_preset']);
        $this->assertSame('sandbox.smtp.mailtrap.io', $stored['mail_host']);
        $this->assertSame(2525, $stored['mail_port']);
        $this->assertSame('tls', $stored['mail_encryption']);
        $this->assertSame('mailtrap-secret', $stored['mail_password']);

        $storedSetting = SiteSetting::where('key', 'mail_password')->firstOrFail();
        $this->assertNotSame('mailtrap-secret', $storedSetting->value);
        $this->assertSame('mailtrap-secret', Crypt::decryptString($storedSetting->value));

        $this->get('/admin/settings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('mailSettings.has_mail_password', true)
                ->where('mailSettings.mail_host', 'sandbox.smtp.mailtrap.io')
                ->where('mailSettings.mail_use_database', true)
                ->missing('mailSettings.mail_password')
            );

        $this->actingAs($admin)
            ->put('/admin/settings/email', $this->validPayload(['mail_password' => '']))
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->assertSame('mailtrap-secret', app(MailSettingsService::class)->getStoredSettings()['mail_password']);
    }

    public function test_saving_settings_overrides_the_runtime_mail_configuration(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->put('/admin/settings/email', $this->validPayload([
                'mail_encryption' => 'ssl',
                'mail_port' => 465,
            ]))
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->assertSame('smtp', config('mail.default'));
        $this->assertSame('sandbox.smtp.mailtrap.io', config('mail.mailers.smtp.host'));
        $this->assertSame(465, config('mail.mailers.smtp.port'));
        $this->assertSame('mailtrap-user', config('mail.mailers.smtp.username'));
        $this->assertSame('mailtrap-secret', config('mail.mailers.smtp.password'));
        $this->assertSame('smtps', config('mail.mailers.smtp.scheme'));
        $this->assertSame('no-reply@kalda.id', config('mail.from.address'));
        $this->assertSame('KALDA Studio', config('mail.from.name'));
    }

    public function test_disabled_database_configuration_keeps_environment_mail_runtime(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $environmentHost = config('mail.mailers.smtp.host');
        $environmentPassword = config('mail.mailers.smtp.password');

        $this->actingAs($admin)
            ->put('/admin/settings/email', $this->validPayload([
                'mail_use_database' => false,
                'mail_host' => 'database-only-host.test',
            ]))
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->assertFalse(app(MailSettingsService::class)->isDatabaseEnabled());
        $this->assertSame('database-only-host.test', app(MailSettingsService::class)->getStoredSettings()['mail_host']);
        $this->assertSame($environmentHost, config('mail.mailers.smtp.host'));
        $this->assertSame($environmentPassword, config('mail.mailers.smtp.password'));
    }

    public function test_none_encryption_is_stored_as_null_and_uses_plain_smtp_scheme(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->put('/admin/settings/email', $this->validPayload(['mail_encryption' => 'none']))
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->assertNull(app(MailSettingsService::class)->getStoredSettings()['mail_encryption']);
        $this->assertSame('smtp', config('mail.mailers.smtp.scheme'));
        $this->assertNull(config('mail.mailers.smtp.encryption'));
    }

    public function test_test_email_endpoint_sends_mailable_to_requested_address(): void
    {
        $this->seed();
        Mail::fake();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->post('/admin/settings/email/test', ['test_email_address' => 'qa@example.com'])
            ->assertRedirect()
            ->assertSessionHas('success');

        Mail::assertSent(MailConfigurationTestMail::class, fn (MailConfigurationTestMail $mail): bool => $mail->hasTo('qa@example.com'));
    }

    public function test_test_email_endpoint_returns_smtp_error_details_when_delivery_fails(): void
    {
        $this->seed();

        Mail::shouldReceive('to')
            ->once()
            ->andThrow(new RuntimeException('SMTP connection refused on port 2525'));

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->post('/admin/settings/email/test', ['test_email_address' => 'qa@example.com'])
            ->assertRedirect()
            ->assertSessionHas('error', fn (string $message): bool => str_contains($message, 'SMTP connection refused on port 2525'));
    }

    public function test_registration_otp_follows_database_mail_configuration(): void
    {
        $this->seed();
        Mail::fake();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->put('/admin/settings/email', $this->validPayload())
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->post('/logout')->assertRedirect('/');

        $this->from('/')->post('/register/send-otp', [
            'name' => 'Mailtrap Recipient',
            'email' => 'otp-mailtrap@example.com',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
            'otp_channel' => 'email',
        ])->assertRedirect('/')->assertSessionHasNoErrors();

        Mail::assertSent(OtpMail::class, fn (OtpMail $mail): bool => $mail->hasTo('otp-mailtrap@example.com'));

        $this->assertSame('smtp', config('mail.default'));
        $this->assertSame('sandbox.smtp.mailtrap.io', config('mail.mailers.smtp.host'));
        $this->assertSame(2525, config('mail.mailers.smtp.port'));
        $this->assertSame('mailtrap-user', config('mail.mailers.smtp.username'));
        $this->assertSame('mailtrap-secret', config('mail.mailers.smtp.password'));

        $this->assertDatabaseMissing('users', ['email' => 'otp-mailtrap@example.com']);
    }

    public function test_email_settings_validation_rejects_invalid_connection_values(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->put('/admin/settings/email', $this->validPayload([
                'mail_host' => '',
                'mail_port' => 70000,
                'mail_encryption' => 'starttls',
                'mail_from_address' => 'not-an-email',
            ]))
            ->assertRedirect()
            ->assertSessionHasErrors(['mail_host', 'mail_port', 'mail_encryption', 'mail_from_address']);
    }
}
