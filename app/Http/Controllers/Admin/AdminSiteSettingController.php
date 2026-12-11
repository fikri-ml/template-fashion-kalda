<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\CmsService;
use App\Services\WebpImageService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class AdminSiteSettingController extends Controller
{
    public function __construct(
        private readonly CmsService $cmsService,
        private readonly WebpImageService $webpImageService,
    ) {}

    public function index(): Response
    {
        return Inertia::render('Admin/Settings', [
            'settings' => $this->cmsService->getAllSettings(),
            'shippingOptions' => $this->cmsService->getShippingOptions(false),
            'paymentOptions' => $this->cmsService->getPaymentOptions(false),
        ]);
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

        return back()->with('success', 'Site settings updated.');
    }
}
