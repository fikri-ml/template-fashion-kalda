<?php

namespace App\Repositories;

use App\Models\Banner;
use App\Models\CmsSection;
use App\Models\Look;
use App\Models\MediaAsset;
use App\Models\Product;
use App\Models\SiteSetting;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

class MediaRepository
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateForAdmin(array $filters = [], int $perPage = 24): LengthAwarePaginator
    {
        return MediaAsset::query()
            ->inFolder(isset($filters['folder']) ? (string) $filters['folder'] : null)
            ->search(isset($filters['search']) ? (string) $filters['search'] : null)
            ->latest('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function findByPath(string $path): ?MediaAsset
    {
        return MediaAsset::query()->where('path', $path)->first();
    }

    public function findById(int $id): ?MediaAsset
    {
        return MediaAsset::query()->find($id);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): MediaAsset
    {
        return MediaAsset::create($attributes);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function update(MediaAsset $asset, array $attributes): MediaAsset
    {
        $asset->update($attributes);

        return $asset->refresh();
    }

    public function delete(MediaAsset $asset): void
    {
        $asset->delete();
    }

    /**
     * Count references to a managed path across catalog, looks, banners, CMS sections, and site settings.
     *
     * @return array{products: int, looks: int, banners: int, cms_sections: int, site_settings: int, total: int}
     */
    public function countReferencesByPath(string $path, ?int $ignoreAssetId = null): array
    {
        $normalized = '/'.ltrim(str_replace('\\', '/', trim($path)), '/');

        $productRefs = Product::query()
            ->select(['id', 'primary_image', 'primary_media_id', 'gallery_images'])
            ->get()
            ->filter(function (Product $product) use ($normalized, $ignoreAssetId): bool {
                if ($ignoreAssetId !== null && $product->primary_media_id === $ignoreAssetId) {
                    return true;
                }

                if ($product->primary_image === $normalized) {
                    return true;
                }

                $gallery = is_array($product->gallery_images) ? $product->gallery_images : [];

                return in_array($normalized, $gallery, true);
            })
            ->count();

        $lookRefs = Look::query()
            ->where(function ($q) use ($normalized, $ignoreAssetId): void {
                $q->where('hero_image', $normalized);
                if ($ignoreAssetId !== null) {
                    $q->orWhere('hero_media_id', $ignoreAssetId);
                }
            })
            ->count();

        $bannerRefs = Banner::query()
            ->where(function ($q) use ($normalized, $ignoreAssetId): void {
                $q->where('image_path', $normalized);
                if ($ignoreAssetId !== null) {
                    $q->orWhere('media_asset_id', $ignoreAssetId);
                }
            })
            ->count();

        $sectionRefs = CmsSection::query()
            ->where(function ($q) use ($normalized, $ignoreAssetId): void {
                $q->where('image_path', $normalized);
                if ($ignoreAssetId !== null) {
                    $q->orWhere('media_asset_id', $ignoreAssetId);
                }
            })
            ->count();

        $settingRefs = SiteSetting::query()
            ->get(['id', 'value'])
            ->filter(function (SiteSetting $setting) use ($normalized): bool {
                $encoded = json_encode($setting->value);

                return is_string($encoded) && str_contains($encoded, $normalized);
            })
            ->count();

        $total = $productRefs + $lookRefs + $bannerRefs + $sectionRefs + $settingRefs;

        return [
            'products' => $productRefs,
            'looks' => $lookRefs,
            'banners' => $bannerRefs,
            'cms_sections' => $sectionRefs,
            'site_settings' => $settingRefs,
            'total' => $total,
        ];
    }

    public function isPathReferenced(string $path, ?int $ignoreAssetId = null): bool
    {
        return $this->countReferencesByPath($path, $ignoreAssetId)['total'] > 0;
    }

    /**
     * Batch-count references for a collection of MediaAssets in 5 queries total (no N+1).
     *
     * @param  Collection<int, MediaAsset>  $assets
     * @return array<int, int>
     */
    public function countReferencesForAssets(Collection $assets): array
    {
        if ($assets->isEmpty()) {
            return [];
        }

        $products = Product::query()->select(['id', 'primary_image', 'primary_media_id', 'gallery_images'])->get();
        $looks = Look::query()->select(['id', 'hero_image', 'hero_media_id'])->get();
        $banners = Banner::query()->select(['id', 'image_path', 'media_asset_id'])->get();
        $sections = CmsSection::query()->select(['id', 'image_path', 'media_asset_id'])->get();
        $settings = SiteSetting::query()->select(['id', 'value'])->get()
            ->map(fn (SiteSetting $s): string => (string) json_encode($s->value));

        $counts = [];

        foreach ($assets as $asset) {
            $normalized = '/'.ltrim(str_replace('\\', '/', trim($asset->path)), '/');
            $assetId = $asset->id;

            $productRefs = $products->filter(function (Product $product) use ($normalized, $assetId): bool {
                if ($product->primary_media_id === $assetId || $product->primary_image === $normalized) {
                    return true;
                }

                $gallery = is_array($product->gallery_images) ? $product->gallery_images : [];

                return in_array($normalized, $gallery, true);
            })->count();

            $lookRefs = $looks->filter(
                fn (Look $look): bool => $look->hero_media_id === $assetId || $look->hero_image === $normalized
            )->count();

            $bannerRefs = $banners->filter(
                fn (Banner $banner): bool => $banner->media_asset_id === $assetId || $banner->image_path === $normalized
            )->count();

            $sectionRefs = $sections->filter(
                fn (CmsSection $section): bool => $section->media_asset_id === $assetId || $section->image_path === $normalized
            )->count();

            $settingRefs = $settings->filter(
                fn (string $encoded): bool => str_contains($encoded, $normalized)
            )->count();

            $counts[$assetId] = $productRefs + $lookRefs + $bannerRefs + $sectionRefs + $settingRefs;
        }

        return $counts;
    }
}
