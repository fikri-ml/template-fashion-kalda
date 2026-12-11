<?php

namespace App\Services;

use App\Models\Banner;
use App\Models\CmsPage;
use App\Models\CmsSection;
use App\Repositories\CmsRepository;
use App\Repositories\MediaRepository;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

class CmsService
{
    public const SETTINGS_CACHE_KEY = 'kalda.site_settings';

    public function __construct(
        private readonly CmsRepository $cmsRepository,
        private readonly WebpImageService $webpImageService,
        private readonly MediaRepository $mediaRepository,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function defaultSettingsMap(): array
    {
        return [
            'brand.name' => 'KALDA',
            'brand_logo' => '',
            'brand.tagline' => 'Jakarta Studio Archive — Kurasi Alas Kaki Pilihan.',
            'brand.about_title' => 'About',
            'brand.about_eyebrow' => '01 / Arsip',
            'brand.about_heading' => 'Tentang KALDA',
            'brand.about_body' => 'KALDA adalah ruang arsip dan kurasi sepatu kontemporer di Jakarta yang mengedepankan siluet minimalis, material pilihan, serta inspeksi autentikasi ketat pada setiap rilisan.',
            'brand.about_secondary_body' => 'Setiap koleksi dikurasi secara mendalam untuk menjembatani fungsi harian dengan estetika arsitektural yang tak lekang oleh waktu.',
            'brand.about_bullets' => [
                'Kurasi & Autentikasi Studio',
                'Jakarta Selatan, Indonesia',
                'Currency — IDR',
            ],
            'brand.location_label' => 'Jakarta • Indonesia',
            'brand.copyright_text' => 'KALDA — Jakarta Studio Archive. All Rights Reserved.',
            'editorial.lookbook_eyebrow' => 'Archive Editorial',
            'editorial.lookbook_title' => 'Lookbook',
            'editorial.sneaker_eyebrow' => 'Footwear Index',
            'editorial.sneaker_title' => 'Sneakers',
            'editorial.faq_eyebrow' => 'Support & Informasi',
            'editorial.faq_title' => 'FAQ',
            'editorial.faq_subtitle' => 'Pertanyaan umum seputar keaslian arsip, pengiriman, dan penukaran ukuran.',
            'contact.whatsapp_number' => '6281200000000',
            'contact.whatsapp_display' => '+62 831 7171 5438',
            'contact.whatsapp_default_message' => 'Halo KALDA Studio, saya ingin bertanya mengenai koleksi/pesanan.',
            'contact.email' => 'studio@kalda-archive.id',
            'contact.hours' => 'Senin – Sabtu, 10:00 – 19:00 WIB',
            'contact.appointment_note' => 'Kunjungan Studio dengan Janji Temu',
            'contact.social_links' => [],
            'seo.meta_title' => 'KALDA — Editorial Footwear & Lookbook',
            'seo.meta_description' => 'Jakarta Studio Archive — Kurasi Alas Kaki Pilihan.',
            'checkout.shipping_options' => [
                ['code' => 'regular', 'label' => 'Regular Delivery (2–4 days)', 'cost_idr' => 15000, 'is_active' => true, 'sort_order' => 1],
                ['code' => 'express', 'label' => 'Express Courier (1–2 days)', 'cost_idr' => 30000, 'is_active' => true, 'sort_order' => 2],
                ['code' => 'same_day', 'label' => 'Same Day Jakarta Studio', 'cost_idr' => 45000, 'is_active' => true, 'sort_order' => 3],
            ],
            'checkout.payment_options' => [
                ['code' => 'va_bca', 'label' => 'BCA Virtual Account', 'hint' => 'Simulated VA transfer', 'is_active' => true, 'sort_order' => 1],
                ['code' => 'va_mandiri', 'label' => 'Mandiri Virtual Account', 'hint' => 'Simulated VA transfer', 'is_active' => true, 'sort_order' => 2],
                ['code' => 'qris', 'label' => 'QRIS Instant', 'hint' => 'Simulated QRIS payment', 'is_active' => true, 'sort_order' => 3],
                ['code' => 'cod_sim', 'label' => 'Cash on Delivery (Simulation)', 'hint' => 'Pay upon courier arrival', 'is_active' => true, 'sort_order' => 4],
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function getAllSettings(): array
    {
        return Cache::rememberForever(self::SETTINGS_CACHE_KEY, function (): array {
            $defaults = $this->defaultSettingsMap();
            $stored = $this->cmsRepository->allSettings();

            foreach ($stored as $setting) {
                $defaults[$setting->key] = $setting->value;
            }

            return $defaults;
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function getStorefrontSitePayload(): array
    {
        $all = $this->getAllSettings();

        return [
            'brand_logo' => $all['brand_logo'] ?? '',
            'brand' => [
                'name' => $all['brand.name'],
                'tagline' => $all['brand.tagline'],
                'about_title' => $all['brand.about_title'],
                'about_eyebrow' => $all['brand.about_eyebrow'] ?? '',
                'about_heading' => $all['brand.about_heading'] ?? ($all['brand.about_title'] ?? ''),
                'about_body' => $all['brand.about_body'],
                'about_secondary_body' => $all['brand.about_secondary_body'] ?? '',
                'about_bullets' => $all['brand.about_bullets'],
                'location_label' => $all['brand.location_label'],
                'copyright_text' => $all['brand.copyright_text'],
            ],
            'editorial' => [
                'lookbook_eyebrow' => $all['editorial.lookbook_eyebrow'],
                'lookbook_title' => $all['editorial.lookbook_title'],
                'sneaker_eyebrow' => $all['editorial.sneaker_eyebrow'],
                'sneaker_title' => $all['editorial.sneaker_title'],
                'faq_eyebrow' => $all['editorial.faq_eyebrow'],
                'faq_title' => $all['editorial.faq_title'],
                'faq_subtitle' => $all['editorial.faq_subtitle'],
            ],
            'contact' => [
                'whatsapp_number' => $all['contact.whatsapp_number'],
                'whatsapp_display' => $all['contact.whatsapp_display'],
                'whatsapp_default_message' => $all['contact.whatsapp_default_message'],
                'email' => $all['contact.email'],
                'hours' => $all['contact.hours'],
                'appointment_note' => $all['contact.appointment_note'],
                'social_links' => $all['contact.social_links'],
            ],
            'seo' => [
                'meta_title' => $all['seo.meta_title'],
                'meta_description' => $all['seo.meta_description'],
            ],
        ];
    }

    /**
     * @return array<int, array{code: string, label: string, cost_idr: int, is_active: bool, sort_order: int}>
     */
    public function getShippingOptions(bool $onlyActive = true): array
    {
        $options = $this->getAllSettings()['checkout.shipping_options'] ?? [];
        if (! is_array($options) || $options === []) {
            $options = $this->defaultSettingsMap()['checkout.shipping_options'];
        }

        $normalized = array_map(fn (array $opt, int $idx): array => [
            'code' => (string) ($opt['code'] ?? ''),
            'label' => (string) ($opt['label'] ?? ''),
            'cost_idr' => (int) ($opt['cost_idr'] ?? 0),
            'is_active' => (bool) ($opt['is_active'] ?? true),
            'sort_order' => (int) ($opt['sort_order'] ?? ($idx + 1)),
        ], $options, array_keys($options));

        if ($onlyActive) {
            $normalized = array_values(array_filter($normalized, fn (array $opt): bool => $opt['is_active'] && $opt['code'] !== ''));
        }

        usort($normalized, fn (array $a, array $b): int => $a['sort_order'] <=> $b['sort_order']);

        return $normalized;
    }

    /**
     * @return array<int, array{code: string, label: string, hint: string, is_active: bool, sort_order: int}>
     */
    public function getPaymentOptions(bool $onlyActive = true): array
    {
        $options = $this->getAllSettings()['checkout.payment_options'] ?? [];
        if (! is_array($options) || $options === []) {
            $options = $this->defaultSettingsMap()['checkout.payment_options'];
        }

        $normalized = array_map(fn (array $opt, int $idx): array => [
            'code' => (string) ($opt['code'] ?? ''),
            'label' => (string) ($opt['label'] ?? ''),
            'hint' => (string) ($opt['hint'] ?? ''),
            'is_active' => (bool) ($opt['is_active'] ?? true),
            'sort_order' => (int) ($opt['sort_order'] ?? ($idx + 1)),
        ], $options, array_keys($options));

        if ($onlyActive) {
            $normalized = array_values(array_filter($normalized, fn (array $opt): bool => $opt['is_active'] && $opt['code'] !== ''));
        }

        usort($normalized, fn (array $a, array $b): int => $a['sort_order'] <=> $b['sort_order']);

        return $normalized;
    }

    /**
     * @param  array<int, array{key: string, group: string, type?: string, value: mixed}>  $entries
     */
    public function updateSettings(array $entries, ?int $userId = null): void
    {
        DB::transaction(function () use ($entries, $userId): void {
            $this->cmsRepository->upsertSettings($entries, $userId);
        });

        Cache::forget(self::SETTINGS_CACHE_KEY);
    }

    /**
     * @return Collection<int, Banner>
     */
    public function getActiveAnnouncementBars(): Collection
    {
        return $this->cmsRepository->getActiveBannersByPlacement('announcement_bar');
    }

    /**
     * @return Collection<int, Banner>
     */
    public function getActiveCampaignBanners(): Collection
    {
        return $this->cmsRepository->getActiveBannersByPlacement('campaign_banner');
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateBanners(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        return $this->cmsRepository->paginateBanners($filters, $perPage);
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function createBanner(array $validated, ?UploadedFile $imageFile = null, ?int $userId = null): Banner
    {
        $storedPaths = [];

        try {
            [$mediaId, $imagePath] = $this->resolveCmsMedia(
                $validated['media_asset_id'] ?? null,
                $validated['image_path'] ?? null,
                $imageFile,
                'banners',
                $storedPaths,
                $userId,
            );

            return DB::transaction(fn (): Banner => $this->cmsRepository->createBanner([
                'title' => $validated['title'],
                'message' => $validated['message'] ?? null,
                'link_label' => $validated['link_label'] ?? null,
                'link_url' => $validated['link_url'] ?? null,
                'placement' => $validated['placement'] ?? 'announcement_bar',
                'media_asset_id' => $mediaId,
                'image_path' => $imagePath,
                'bg_tone' => $validated['bg_tone'] ?? 'ink',
                'starts_at' => $validated['starts_at'] ?? null,
                'ends_at' => $validated['ends_at'] ?? null,
                'is_active' => (bool) ($validated['is_active'] ?? true),
                'sort_order' => (int) ($validated['sort_order'] ?? 0),
            ]));
        } catch (Throwable $exception) {
            $this->webpImageService->deleteManyIfUnreferenced($storedPaths);

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function updateBanner(Banner $banner, array $validated, ?UploadedFile $imageFile = null, ?int $userId = null): Banner
    {
        $oldPath = $banner->image_path;
        $storedPaths = [];

        try {
            $clearingImage = array_key_exists('image_path', $validated)
                && ($validated['image_path'] === null || trim((string) $validated['image_path']) === '')
                && $imageFile === null
                && empty($validated['media_asset_id']);

            $mediaAssetId = $clearingImage
                ? null
                : (array_key_exists('media_asset_id', $validated) ? $validated['media_asset_id'] : $banner->media_asset_id);

            $imagePathInput = array_key_exists('image_path', $validated) ? $validated['image_path'] : $banner->image_path;

            [$mediaId, $imagePath] = $this->resolveCmsMedia(
                $mediaAssetId,
                $imagePathInput,
                $imageFile,
                'banners',
                $storedPaths,
                $userId,
            );

            $updated = DB::transaction(fn (): Banner => $this->cmsRepository->updateBanner($banner, [
                'title' => $validated['title'],
                'message' => $validated['message'] ?? null,
                'link_label' => $validated['link_label'] ?? null,
                'link_url' => $validated['link_url'] ?? null,
                'placement' => $validated['placement'] ?? $banner->placement,
                'media_asset_id' => $mediaId,
                'image_path' => $imagePath,
                'bg_tone' => $validated['bg_tone'] ?? $banner->bg_tone,
                'starts_at' => $validated['starts_at'] ?? null,
                'ends_at' => $validated['ends_at'] ?? null,
                'is_active' => (bool) ($validated['is_active'] ?? true),
                'sort_order' => (int) ($validated['sort_order'] ?? 0),
            ]));
        } catch (Throwable $exception) {
            $this->webpImageService->deleteManyIfUnreferenced($storedPaths);

            throw $exception;
        }

        if ($oldPath !== null && $oldPath !== '' && $oldPath !== $imagePath) {
            $this->webpImageService->deleteIfUnreferenced($oldPath);
        }

        return $updated;
    }

    public function deleteBanner(Banner $banner): void
    {
        $oldPath = $banner->image_path;

        DB::transaction(function () use ($banner): void {
            $this->cmsRepository->deleteBanner($banner);
        });

        $this->webpImageService->deleteIfUnreferenced($oldPath);
    }

    /**
     * @return Collection<int, CmsSection>
     */
    public function getPublishedHomeSections(): Collection
    {
        $page = $this->cmsRepository->findPublishedPageBySlug('home');

        return $page ? $page->activeSections : new Collection;
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginatePages(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        return $this->cmsRepository->paginatePages($filters, $perPage);
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function createPage(array $validated): CmsPage
    {
        $isPublished = (bool) ($validated['is_published'] ?? false);

        return DB::transaction(fn (): CmsPage => $this->cmsRepository->createPage([
            'slug' => ($validated['slug'] ?? '') !== '' ? $validated['slug'] : Str::slug($validated['title']),
            'title' => $validated['title'],
            'meta_title' => $validated['meta_title'] ?? null,
            'meta_description' => $validated['meta_description'] ?? null,
            'is_published' => $isPublished,
            'published_at' => $isPublished ? ($validated['published_at'] ?? now()) : null,
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ]));
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function updatePage(CmsPage $page, array $validated): CmsPage
    {
        $isPublished = (bool) ($validated['is_published'] ?? $page->is_published);

        return DB::transaction(fn (): CmsPage => $this->cmsRepository->updatePage($page, [
            'slug' => ($validated['slug'] ?? '') !== '' ? $validated['slug'] : Str::slug($validated['title']),
            'title' => $validated['title'],
            'meta_title' => $validated['meta_title'] ?? null,
            'meta_description' => $validated['meta_description'] ?? null,
            'is_published' => $isPublished,
            'published_at' => $isPublished ? ($page->published_at ?? now()) : null,
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ]));
    }

    public function deletePage(CmsPage $page): void
    {
        $imagePaths = $page->sections()->pluck('image_path')->all();

        DB::transaction(function () use ($page): void {
            $this->cmsRepository->deletePage($page);
        });

        $this->webpImageService->deleteManyIfUnreferenced($imagePaths);
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function createSection(CmsPage $page, array $validated, ?UploadedFile $imageFile = null, ?int $userId = null): CmsSection
    {
        $storedPaths = [];

        try {
            [$mediaId, $imagePath] = $this->resolveCmsMedia(
                $validated['media_asset_id'] ?? null,
                $validated['image_path'] ?? null,
                $imageFile,
                'cms',
                $storedPaths,
                $userId,
            );

            return DB::transaction(fn (): CmsSection => $this->cmsRepository->createSection($page, [
                'section_key' => $validated['section_key'],
                'type' => $validated['type'] ?? 'editorial_text',
                'title' => $validated['title'] ?? null,
                'subtitle' => $validated['subtitle'] ?? null,
                'body' => $validated['body'] ?? null,
                'media_asset_id' => $mediaId,
                'image_path' => $imagePath,
                'payload_json' => $validated['payload_json'] ?? null,
                'is_active' => (bool) ($validated['is_active'] ?? true),
                'sort_order' => (int) ($validated['sort_order'] ?? 0),
            ]));
        } catch (Throwable $exception) {
            $this->webpImageService->deleteManyIfUnreferenced($storedPaths);

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function updateSection(CmsSection $section, array $validated, ?UploadedFile $imageFile = null, ?int $userId = null): CmsSection
    {
        $oldPath = $section->image_path;
        $storedPaths = [];

        try {
            $clearingImage = array_key_exists('image_path', $validated)
                && ($validated['image_path'] === null || trim((string) $validated['image_path']) === '')
                && $imageFile === null
                && empty($validated['media_asset_id']);

            $mediaAssetId = $clearingImage
                ? null
                : (array_key_exists('media_asset_id', $validated) ? $validated['media_asset_id'] : $section->media_asset_id);

            $imagePathInput = array_key_exists('image_path', $validated) ? $validated['image_path'] : $section->image_path;

            [$mediaId, $imagePath] = $this->resolveCmsMedia(
                $mediaAssetId,
                $imagePathInput,
                $imageFile,
                'cms',
                $storedPaths,
                $userId,
            );

            $updated = DB::transaction(fn (): CmsSection => $this->cmsRepository->updateSection($section, [
                'section_key' => $validated['section_key'] ?? $section->section_key,
                'type' => $validated['type'] ?? $section->type,
                'title' => $validated['title'] ?? null,
                'subtitle' => $validated['subtitle'] ?? null,
                'body' => $validated['body'] ?? null,
                'media_asset_id' => $mediaId,
                'image_path' => $imagePath,
                'payload_json' => $validated['payload_json'] ?? null,
                'is_active' => (bool) ($validated['is_active'] ?? true),
                'sort_order' => (int) ($validated['sort_order'] ?? 0),
            ]));
        } catch (Throwable $exception) {
            $this->webpImageService->deleteManyIfUnreferenced($storedPaths);

            throw $exception;
        }

        if ($oldPath !== null && $oldPath !== '' && $oldPath !== $imagePath) {
            $this->webpImageService->deleteIfUnreferenced($oldPath);
        }

        return $updated;
    }

    public function deleteSection(CmsSection $section): void
    {
        $oldPath = $section->image_path;

        DB::transaction(function () use ($section): void {
            $this->cmsRepository->deleteSection($section);
        });

        $this->webpImageService->deleteIfUnreferenced($oldPath);
    }

    /**
     * @param  array<int, string>  $storedPaths
     * @return array{0: ?int, 1: ?string}
     */
    private function resolveCmsMedia(
        mixed $mediaAssetId,
        mixed $imagePath,
        ?UploadedFile $file,
        string $folder,
        array &$storedPaths,
        ?int $userId,
    ): array {
        if ($file instanceof UploadedFile) {
            $asset = $this->webpImageService->uploadAsset($file, folder: $folder, uploadedBy: $userId);
            $storedPaths[] = $asset->path;

            return [$asset->id, $asset->path];
        }

        if ($mediaAssetId !== null && $mediaAssetId !== '') {
            $asset = $this->mediaRepository->findById((int) $mediaAssetId);
            if ($asset !== null) {
                return [$asset->id, $asset->path];
            }
        }

        $trimmedPath = is_string($imagePath) ? trim($imagePath) : null;
        if ($trimmedPath === '') {
            $trimmedPath = null;
        }

        $matchedAsset = $trimmedPath !== null ? $this->mediaRepository->findByPath($trimmedPath) : null;

        return [$matchedAsset?->id, $trimmedPath];
    }
}
