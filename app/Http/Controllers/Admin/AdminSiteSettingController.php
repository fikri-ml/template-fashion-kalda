<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\MailConfigurationTestMail;
use App\Services\CmsService;
use App\Services\FonnteService;
use App\Services\MailSettingsService;
use App\Services\MidtransSettingsService;
use App\Services\RajaOngkirSettingsService;
use App\Services\WebpImageService;
use App\Services\WhatsAppSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class AdminSiteSettingController extends Controller
{
    public function __construct(
        private readonly CmsService $cmsService,
        private readonly WebpImageService $webpImageService,
        private readonly MailSettingsService $mailSettingsService,
        private readonly WhatsAppSettingsService $whatsAppSettingsService,
        private readonly FonnteService $fonnteService,
        private readonly MidtransSettingsService $midtransSettingsService,
        private readonly RajaOngkirSettingsService $rajaOngkirSettingsService,
    ) {}

    public function index(Request $request): Response
    {
        $tab = $request->query('tab', 'site');
        $tab = in_array($tab, ['site', 'whatsapp', 'email', 'midtrans', 'shipping'], true) ? $tab : 'site';

        return Inertia::render('Admin/Settings', [
            'tab' => $tab,
            'settings' => Arr::except($this->cmsService->getAllSettings(), [
                ...MailSettingsService::SETTING_KEYS,
                ...WhatsAppSettingsService::SETTING_KEYS,
                ...MidtransSettingsService::SETTING_KEYS,
                ...RajaOngkirSettingsService::SETTING_KEYS,
            ]),
            'mailSettings' => $this->mailSettingsService->getFrontendSettings(),
            'whatsAppSettings' => $this->whatsAppSettingsService->getFrontendSettings(),
            'midtransSettings' => $this->midtransSettingsService->getFrontendSettings(),
            'rajaOngkirSettings' => $this->rajaOngkirSettingsService->getFrontendSettings(),
            'availableCouriers' => RajaOngkirSettingsService::AVAILABLE_COURIERS,
            'shippingOptions' => $this->cmsService->getShippingOptions(false),
            'paymentOptions' => $this->cmsService->getPaymentOptions(false),
        ]);
    }

    public function updateMidtrans(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'midtrans_active' => ['boolean'],
            'midtrans_is_production' => ['boolean'],
            'midtrans_client_key' => ['nullable', 'string', 'max:255'],
            'midtrans_server_key' => ['nullable', 'string', 'max:255'],
        ]);

        $this->midtransSettingsService->updateSettings($validated, $request->user()?->id);

        return redirect()
            ->route('admin.settings.index', ['tab' => 'midtrans'])
            ->with('success', 'Pengaturan Midtrans berhasil disimpan.');
    }

    public function updateShipping(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'rajaongkir_active' => ['boolean'],
            'rajaongkir_api_key' => ['nullable', 'string', 'max:255'],
            'rajaongkir_origin_id' => ['nullable', 'string', 'max:64'],
            'rajaongkir_origin_label' => ['nullable', 'string', 'max:255'],
            'rajaongkir_couriers' => ['nullable', 'array'],
            'rajaongkir_couriers.*' => ['string', Rule::in(RajaOngkirSettingsService::AVAILABLE_COURIERS)],
            'default_product_weight' => ['required', 'integer', 'min:1', 'max:100000'],
        ]);

        $this->rajaOngkirSettingsService->updateSettings($validated, $request->user()?->id);

        return redirect()
            ->route('admin.settings.index', ['tab' => 'shipping'])
            ->with('success', 'Pengaturan ongkos kirim RajaOngkir berhasil disimpan.');
    }

    public function updateEmail(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'mail_use_database' => ['boolean'],
            'mail_preset' => ['required', 'string', Rule::in(MailSettingsService::PRESETS)],
            'mail_mailer' => ['required', 'string', Rule::in(MailSettingsService::MAILERS)],
            'mail_host' => ['nullable', 'required_if:mail_use_database,true', 'string', 'max:255'],
            'mail_port' => ['required', 'integer', 'between:1,65535'],
            'mail_encryption' => ['nullable', 'string', Rule::in([...MailSettingsService::ENCRYPTIONS, 'none', ''])],
            'mail_username' => ['nullable', 'string', 'max:255'],
            'mail_password' => ['nullable', 'string', 'max:255'],
            'mail_from_address' => ['required', 'email', 'max:160'],
            'mail_from_name' => ['required', 'string', 'max:120'],
        ]);

        $this->mailSettingsService->updateSettings($validated, $request->user()?->id);
        $this->mailSettingsService->applyRuntimeConfiguration();

        return redirect()
            ->route('admin.settings.index', ['tab' => 'email'])
            ->with('success', 'Email configuration saved.');
    }

    public function testEmail(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'test_email_address' => ['required', 'email', 'max:160'],
        ]);

        $recipient = (string) $validated['test_email_address'];

        try {
            $this->mailSettingsService->applyRuntimeConfiguration();

            Mail::to($recipient)->send(new MailConfigurationTestMail);
        } catch (Throwable $exception) {
            Log::warning('Email configuration test failed.', [
                'recipient' => $recipient,
                'mailer' => config('mail.default'),
                'host' => config('mail.mailers.smtp.host'),
                'port' => config('mail.mailers.smtp.port'),
                'error' => $exception->getMessage(),
            ]);

            return redirect()
                ->route('admin.settings.index', ['tab' => 'email'])
                ->with(
                    'error',
                    'Email uji coba gagal dikirim. '.$this->smtpErrorMessage($exception),
                );
        }

        return redirect()
            ->route('admin.settings.index', ['tab' => 'email'])
            ->with('success', "Email uji coba berhasil dikirim ke {$recipient}.");
    }

    public function updateWhatsApp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'wa_enabled' => ['boolean'],
            'wa_sender_number' => ['required', 'string', 'max:32'],
            'wa_api_key' => [
                Rule::requiredIf(fn (): bool => ! $this->whatsAppSettingsService->hasApiKey()),
                'nullable',
                'string',
                'max:255',
            ],
        ]);

        $this->whatsAppSettingsService->updateSettings($validated, $request->user()?->id);

        return redirect()
            ->route('admin.settings.index', ['tab' => 'whatsapp'])
            ->with('success', 'Konfigurasi WhatsApp berhasil disimpan.');
    }

    public function checkWhatsAppStatus(): JsonResponse
    {
        return response()->json($this->fonnteService->checkDeviceStatus());
    }

    public function whatsAppQrCode(): JsonResponse
    {
        return response()->json($this->fonnteService->getQrCode());
    }

    public function testWhatsApp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'target' => ['required', 'string', 'max:32'],
        ]);

        $result = $this->fonnteService->sendMessage(
            (string) $validated['target'],
            'Uji coba pengiriman pesan WhatsApp dari KALDA Studio. Konfigurasi gateway Fonnte berhasil terhubung.',
            'test',
            $request->user()?->id,
        );

        return redirect()
            ->route('admin.settings.index', ['tab' => 'whatsapp'])
            ->with($result['success'] ? 'success' : 'error', $result['message']);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'brand.name' => ['required', 'string', 'max:80'],
            'brand_logo' => ['nullable', 'string', 'max:255'],
            'brand_logo_file' => ['nullable', 'file', 'mimes:png,webp,svg,jpg,jpeg', 'max:1024'],
            'brand.tagline' => ['nullable', 'string', 'max:255'],
            'brand.about_title' => ['nullable', 'string', 'max:80'],
            'brand.about_eyebrow' => ['nullable', 'string', 'max:80'],
            'brand.about_heading' => ['nullable', 'string', 'max:120'],
            'brand.about_body' => ['nullable', 'string', 'max:2000'],
            'brand.about_secondary_body' => ['nullable', 'string', 'max:2000'],
            'brand.about_bullets' => ['nullable', 'array'],
            'brand.about_bullets.*' => ['nullable', 'string', 'max:160'],
            'brand.location_label' => ['nullable', 'string', 'max:120'],
            'brand.copyright_text' => ['nullable', 'string', 'max:200'],
            'editorial.lookbook_eyebrow' => ['nullable', 'string', 'max:80'],
            'editorial.lookbook_title' => ['nullable', 'string', 'max:80'],
            'editorial.sneaker_eyebrow' => ['nullable', 'string', 'max:80'],
            'editorial.sneaker_title' => ['nullable', 'string', 'max:80'],
            'editorial.faq_eyebrow' => ['nullable', 'string', 'max:80'],
            'editorial.faq_title' => ['nullable', 'string', 'max:80'],
            'editorial.faq_subtitle' => ['nullable', 'string', 'max:255'],
            'contact.whatsapp_number' => ['required', 'string', 'max:32'],
            'contact.whatsapp_display' => ['nullable', 'string', 'max:40'],
            'contact.whatsapp_default_message' => ['nullable', 'string', 'max:255'],
            'contact.email' => ['required', 'email', 'max:160'],
            'contact.hours' => ['nullable', 'string', 'max:120'],
            'contact.appointment_note' => ['nullable', 'string', 'max:160'],
            'contact.social_links' => ['nullable', 'array'],
            'contact.social_links.*.label' => ['required_with:contact.social_links.*', 'string', 'max:60'],
            'contact.social_links.*.url' => ['required_with:contact.social_links.*', 'string', 'max:255'],
            'seo.meta_title' => ['nullable', 'string', 'max:160'],
            'seo.meta_description' => ['nullable', 'string', 'max:255'],
            'shipping_options' => ['required', 'array', 'min:1'],
            'shipping_options.*.code' => ['required', 'string', 'max:40', 'distinct'],
            'shipping_options.*.label' => ['required', 'string', 'max:120'],
            'shipping_options.*.cost_idr' => ['required', 'integer', 'min:0'],
            'shipping_options.*.is_active' => ['boolean'],
            'shipping_options.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'payment_options' => ['required', 'array', 'min:1'],
            'payment_options.*.code' => ['required', 'string', 'max:40', 'distinct'],
            'payment_options.*.label' => ['required', 'string', 'max:120'],
            'payment_options.*.hint' => ['nullable', 'string', 'max:160'],
            'payment_options.*.is_active' => ['boolean'],
            'payment_options.*.sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $hasActiveShipping = collect($validated['shipping_options'])->contains(fn (array $opt): bool => (bool) ($opt['is_active'] ?? true));
        if (! $hasActiveShipping) {
            throw ValidationException::withMessages([
                'shipping_options' => 'At least one shipping option must remain active.',
            ]);
        }

        $hasActivePayment = collect($validated['payment_options'])->contains(fn (array $opt): bool => (bool) ($opt['is_active'] ?? true));
        if (! $hasActivePayment) {
            throw ValidationException::withMessages([
                'payment_options' => 'At least one payment option must remain active.',
            ]);
        }

        $entries = [];

        foreach (['brand', 'editorial', 'contact', 'seo'] as $group) {
            foreach (($validated[$group] ?? []) as $field => $value) {
                $cleanValue = $value;
                if ($group === 'brand' && $field === 'about_bullets' && is_array($value)) {
                    $cleanValue = array_values(array_filter(array_map('trim', $value), fn (string $v): bool => $v !== ''));
                }

                $entries[] = [
                    'key' => "{$group}.{$field}",
                    'group' => $group,
                    'type' => is_array($cleanValue) ? 'json' : 'string',
                    'value' => $cleanValue,
                ];
            }
        }

        $entries[] = [
            'key' => 'checkout.shipping_options',
            'group' => 'checkout',
            'type' => 'json',
            'value' => array_values(array_map(fn (array $opt, int $idx): array => [
                'code' => trim((string) $opt['code']),
                'label' => trim((string) $opt['label']),
                'cost_idr' => (int) $opt['cost_idr'],
                'is_active' => (bool) ($opt['is_active'] ?? true),
                'sort_order' => (int) ($opt['sort_order'] ?? ($idx + 1)),
            ], $validated['shipping_options'], array_keys($validated['shipping_options']))),
        ];

        $entries[] = [
            'key' => 'checkout.payment_options',
            'group' => 'checkout',
            'type' => 'json',
            'value' => array_values(array_map(fn (array $opt, int $idx): array => [
                'code' => trim((string) $opt['code']),
                'label' => trim((string) $opt['label']),
                'hint' => trim((string) ($opt['hint'] ?? '')),
                'is_active' => (bool) ($opt['is_active'] ?? true),
                'sort_order' => (int) ($opt['sort_order'] ?? ($idx + 1)),
            ], $validated['payment_options'], array_keys($validated['payment_options']))),
        ];

        $previousLogoPath = (string) ($this->cmsService->getAllSettings()['brand_logo'] ?? '');
        $logoPath = array_key_exists('brand_logo', $validated)
            ? trim((string) ($validated['brand_logo'] ?? ''))
            : $previousLogoPath;

        $storedLogoPaths = [];

        try {
            $logoFile = $validated['brand_logo_file'] ?? null;

            if ($logoFile !== null) {
                $asset = $this->webpImageService->uploadAsset(
                    $logoFile,
                    folder: 'general',
                    altText: 'Brand logo',
                    uploadedBy: $request->user()?->id,
                );
                $logoPath = $asset->path;
                $storedLogoPaths[] = $asset->path;
            }

            $entries[] = [
                'key' => 'brand_logo',
                'group' => 'brand',
                'type' => 'string',
                'value' => $logoPath,
            ];

            $this->cmsService->updateSettings($entries, $request->user()?->id);
        } catch (Throwable $exception) {
            $this->webpImageService->deleteManyIfUnreferenced($storedLogoPaths);

            throw $exception;
        }

        if ($previousLogoPath !== '' && $previousLogoPath !== $logoPath) {
            $this->webpImageService->deleteIfUnreferenced($previousLogoPath);
        }

        return redirect()
            ->route('admin.settings.index', ['tab' => 'site'])
            ->with('success', 'Site settings updated.');
    }

    private function smtpErrorMessage(Throwable $exception): string
    {
        $message = $exception->getMessage();
        $normalized = strtolower($message);

        $isAuthError = str_contains($normalized, '535')
            || str_contains($normalized, 'authentication')
            || str_contains($normalized, 'username and password not accepted')
            || str_contains($normalized, 'invalid credentials');

        $prefix = $isAuthError
            ? 'Autentikasi SMTP ditolak. Periksa Mail Username dan Mail Password. '
            : 'Periksa Mail Host, Mail Port, dan Mail Encryption. ';

        return $prefix.'Detail: '.Str::limit($message, 320);
    }
}
