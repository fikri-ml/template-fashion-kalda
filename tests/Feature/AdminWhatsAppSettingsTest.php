<?php

namespace Tests\Feature;

use App\Models\SiteSetting;
use App\Models\User;
use App\Services\WhatsAppSettingsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminWhatsAppSettingsTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array<string, mixed>
     */
    private function validPayload(array $overrides = []): array
    {
        return array_merge([
            'wa_enabled' => true,
            'wa_sender_number' => '081234567890',
            'wa_api_key' => 'fonnte-device-token',
        ], $overrides);
    }

    public function test_whatsapp_settings_endpoints_require_admin_role(): void
    {
        $this->seed();

        $this->post('/admin/settings/whatsapp', $this->validPayload())->assertRedirect('/admin/login');
        $this->post('/admin/settings/whatsapp/check-status')->assertRedirect('/admin/login');
        $this->post('/admin/settings/whatsapp/qr')->assertRedirect('/admin/login');
        $this->post('/admin/settings/whatsapp/test', ['target' => '081234567890'])->assertRedirect('/admin/login');

        $customer = User::where('email', 'customer@kalda.id')->firstOrFail();

        $this->actingAs($customer)
            ->post('/admin/settings/whatsapp', $this->validPayload())
            ->assertForbidden();
        $this->actingAs($customer)
            ->post('/admin/settings/whatsapp/check-status')
            ->assertForbidden();
        $this->actingAs($customer)
            ->post('/admin/settings/whatsapp/qr')
            ->assertForbidden();
        $this->actingAs($customer)
            ->post('/admin/settings/whatsapp/test', ['target' => '081234567890'])
            ->assertForbidden();
    }

    public function test_admin_can_save_whatsapp_settings_without_exposing_the_token(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->post('/admin/settings/whatsapp', $this->validPayload())
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $service = app(WhatsAppSettingsService::class);
        $stored = $service->getStoredSettings();

        $this->assertTrue($stored['wa_enabled']);
        $this->assertSame('081234567890', $stored['wa_sender_number']);
        $this->assertSame('fonnte-device-token', $stored['wa_api_key']);
        $this->assertSame('unchecked', $stored['wa_device_status']);

        $storedSetting = SiteSetting::where('key', 'wa_api_key')->firstOrFail();
        $this->assertNotSame('fonnte-device-token', $storedSetting->value);
        $this->assertSame('fonnte-device-token', Crypt::decryptString($storedSetting->value));

        $this->get('/admin/settings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('whatsAppSettings.wa_enabled', true)
                ->where('whatsAppSettings.wa_sender_number', '081234567890')
                ->where('whatsAppSettings.has_wa_api_key', true)
                ->missing('whatsAppSettings.wa_api_key')
                ->missing('settings.wa_api_key')
            );
    }

    public function test_blank_api_key_keeps_the_stored_token(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->post('/admin/settings/whatsapp', $this->validPayload())
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->actingAs($admin)
            ->post('/admin/settings/whatsapp', $this->validPayload([
                'wa_enabled' => false,
                'wa_api_key' => '',
            ]))
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $stored = app(WhatsAppSettingsService::class)->getStoredSettings();

        $this->assertFalse($stored['wa_enabled']);
        $this->assertSame('fonnte-device-token', $stored['wa_api_key']);
    }

    public function test_whatsapp_settings_validation_rejects_missing_required_values(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->post('/admin/settings/whatsapp', [
                'wa_enabled' => false,
                'wa_sender_number' => '',
                'wa_api_key' => '',
            ])
            ->assertRedirect()
            ->assertSessionHasErrors(['wa_sender_number', 'wa_api_key']);
    }

    public function test_settings_page_supports_the_three_tab_query_strings(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->get('/admin/settings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('tab', 'site'));

        $this->actingAs($admin)
            ->get('/admin/settings?tab=whatsapp')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('tab', 'whatsapp'));

        $this->actingAs($admin)
            ->get('/admin/settings?tab=email')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('tab', 'email'));

        $this->actingAs($admin)
            ->get('/admin/settings?tab=unknown')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('tab', 'site'));
    }

    public function test_check_status_reads_the_device_and_persists_it(): void
    {
        $this->seed();
        Http::fake([
            'https://api.fonnte.com/device' => Http::response([
                'device' => '6281234567890',
                'device_status' => 'connect',
                'status' => true,
            ]),
        ]);

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->post('/admin/settings/whatsapp', $this->validPayload())
            ->assertRedirect();

        $this->actingAs($admin)
            ->postJson('/admin/settings/whatsapp/check-status')
            ->assertOk()
            ->assertJson([
                'success' => true,
                'status' => 'connected',
            ]);

        $this->assertSame('connected', app(WhatsAppSettingsService::class)->getStoredSettings()['wa_device_status']);

        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://api.fonnte.com/device'
            && $request->hasHeader('Authorization', 'fonnte-device-token'));
    }

    public function test_qr_endpoint_returns_a_displayable_image_payload(): void
    {
        $this->seed();
        Http::fake([
            'https://api.fonnte.com/qr' => Http::response([
                'status' => true,
                'url' => 'iVBORw0KGgoAAAANSUhEUg==',
            ]),
        ]);

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->post('/admin/settings/whatsapp', $this->validPayload())
            ->assertRedirect();

        $this->actingAs($admin)
            ->postJson('/admin/settings/whatsapp/qr')
            ->assertOk()
            ->assertJson([
                'success' => true,
                'qr' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
            ]);
    }

    public function test_test_message_is_sent_to_fonnte_with_the_stored_token(): void
    {
        $this->seed();
        Http::fake([
            'https://api.fonnte.com/send' => Http::response([
                'status' => true,
                'detail' => 'success! message in queue',
            ]),
        ]);

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->post('/admin/settings/whatsapp', $this->validPayload())
            ->assertRedirect();

        $this->actingAs($admin)
            ->post('/admin/settings/whatsapp/test', ['target' => '+6281234567890'])
            ->assertRedirect()
            ->assertSessionHas('success', 'success! message in queue');

        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://api.fonnte.com/send'
            && $request['target'] === '+6281234567890'
            && $request['countryCode'] === '62'
            && $request->hasHeader('Authorization', 'fonnte-device-token'));
    }

    public function test_test_message_surfaces_fonnte_errors(): void
    {
        $this->seed();
        Http::fake([
            'https://api.fonnte.com/send' => Http::response([
                'status' => false,
                'reason' => 'device disconnected',
            ]),
        ]);

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->post('/admin/settings/whatsapp', $this->validPayload())
            ->assertRedirect();

        $this->actingAs($admin)
            ->post('/admin/settings/whatsapp/test', ['target' => '081234567890'])
            ->assertRedirect()
            ->assertSessionHas('error', 'device disconnected');
    }
}
