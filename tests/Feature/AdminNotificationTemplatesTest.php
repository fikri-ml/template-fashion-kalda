<?php

namespace Tests\Feature;

use App\Mail\AdminDirectMail;
use App\Mail\OtpMail;
use App\Models\Member;
use App\Models\NotificationTemplate;
use App\Models\User;
use App\Services\WhatsAppSettingsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminNotificationTemplatesTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_messages_page_starts_completely_empty_without_auto_seeding(): void
    {
        $this->seed();
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->get('/admin/messages')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Messages/Index')
                ->has('templates', 0)
                ->where('stats.total_events', 0)
                ->where('stats.wa_active', 0)
                ->where('stats.email_active', 0)
                ->where('stats.fully_disabled', 0)
            );

        $this->assertDatabaseCount('notification_templates', 0);
    }

    public function test_real_forgot_password_and_register_otp_auto_register_templates_and_record_stats(): void
    {
        Mail::fake();
        $this->seed();

        $this->assertDatabaseCount('notification_templates', 0);

        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();

        $this->post('/forgot-password/send-otp', [
            'identifier' => $customer->email,
            'otp_channel' => 'email',
        ])->assertSessionHasNoErrors();

        $forgotTemplate = NotificationTemplate::where('key', 'forgot_password_otp')->firstOrFail();
        $this->assertSame(1, $forgotTemplate->sent_count);
        $this->assertNotNull($forgotTemplate->last_sent_at);

        // Only the triggered event is created
        $this->assertDatabaseCount('notification_templates', 1);

        $this->post('/register/send-otp', [
            'name' => 'Nadia Kusuma',
            'email' => 'nadia@example.com',
            'password' => 'SecretPass2026!',
            'password_confirmation' => 'SecretPass2026!',
            'otp_channel' => 'email',
        ])->assertSessionHasNoErrors();

        $registerTemplate = NotificationTemplate::where('key', 'register_otp')->firstOrFail();
        $this->assertSame(1, $registerTemplate->sent_count);
        $this->assertNotNull($registerTemplate->last_sent_at);

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->get('/admin/messages')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Messages/Index')
                ->has('templates', 2)
                ->where('templates.0.sent_count', 1)
                ->where('templates.1.sent_count', 1)
            );
    }

    public function test_admin_can_create_toggle_update_and_delete_template_and_otp_uses_it(): void
    {
        Mail::fake();
        $this->seed();
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        // Create template manually
        $this->actingAs($admin)
            ->post('/admin/messages', [
                'name' => 'Lupa Password OTP',
                'key' => 'forgot_password_otp',
                'description' => 'Dikirim saat user lupa password.',
                'wa_enabled' => true,
                'wa_template' => 'Halo *{name}*, OTP Anda *{otp}* ({expired_at}).',
                'email_enabled' => true,
                'email_subject' => 'KALDA — Reset Password',
                'email_template' => 'Halo {name}, kode reset Anda adalah {otp}.',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $template = NotificationTemplate::where('key', 'forgot_password_otp')->firstOrFail();

        // Quick toggle WhatsApp off
        $this->actingAs($admin)
            ->patch("/admin/messages/{$template->id}/toggle", [
                'channel' => 'whatsapp',
                'enabled' => false,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertFalse($template->fresh()->wa_enabled);

        // Update template content & subject
        $this->actingAs($admin)
            ->put("/admin/messages/{$template->id}", [
                'wa_enabled' => true,
                'wa_template' => 'Kode Reset Khusus {name}: *{otp}* ({expired_at})',
                'email_enabled' => true,
                'email_subject' => 'Subject Kustom Reset — {name}',
                'email_template' => 'Halo {name}, kode reset kustom Anda adalah {otp}.',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        // Trigger forgot password OTP via email -> uses updated template
        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();

        $this->post('/forgot-password/send-otp', [
            'identifier' => $customer->email,
            'otp_channel' => 'email',
        ])->assertSessionHasNoErrors();

        Mail::assertSent(OtpMail::class, function (OtpMail $mail) use ($customer): bool {
            return $mail->hasTo($customer->email)
                && $mail->envelope()->subject === 'Subject Kustom Reset — Arief Pratama'
                && str_contains((string) $mail->customBody, 'kode reset kustom Anda');
        });

        // Delete template
        $this->actingAs($admin)
            ->delete("/admin/messages/{$template->id}")
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('notification_templates', ['id' => $template->id]);
    }

    public function test_admin_can_send_test_whatsapp_and_email_with_extracted_sample_variables(): void
    {
        Mail::fake();
        $this->seed();
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->post('/admin/messages', [
                'name' => 'Pesanan Dibuat',
                'key' => 'order_created',
                'description' => 'Notifikasi saat checkout selesai.',
                'wa_enabled' => true,
                'wa_template' => 'Pesanan *{order_number}* diterima.',
                'email_enabled' => true,
                'email_subject' => 'Konfirmasi {order_number}',
                'email_template' => 'Detail pesanan {order_number} untuk {name}.',
            ])
            ->assertRedirect();

        $template = NotificationTemplate::where('key', 'order_created')->firstOrFail();

        app(WhatsAppSettingsService::class)->updateSettings([
            'wa_enabled' => true,
            'wa_provider' => 'fonnte',
            'wa_api_key' => 'token-123',
            'wa_sender_number' => '6283171715438',
        ]);

        Http::fake([
            'https://api.fonnte.com/send' => Http::response(['status' => true, 'id' => 'test-1'], 200),
        ]);

        $this->actingAs($admin)
            ->post("/admin/messages/{$template->id}/test", [
                'channel' => 'whatsapp',
                'target' => '081234567890',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        Http::assertSent(fn ($request): bool => $request->url() === 'https://api.fonnte.com/send'
            && str_contains((string) $request['message'], 'KLD-20261211-AB12'));

        $this->actingAs($admin)
            ->post("/admin/messages/{$template->id}/test", [
                'channel' => 'email',
                'target' => 'tester@kalda.id',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        Mail::assertSent(AdminDirectMail::class, fn (AdminDirectMail $mail): bool => $mail->hasTo('tester@kalda.id')
            && str_contains($mail->mailSubject, '[TEST]')
            && str_contains($mail->bodyText, 'KLD-20261211-AB12'));
    }
}
