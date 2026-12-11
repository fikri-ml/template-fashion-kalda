<?php

namespace App\Repositories;

use App\Models\Banner;
use App\Models\CmsPage;
use App\Models\CmsSection;
use App\Models\SiteSetting;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

class CmsRepository
{
    /**
     * @return Collection<int, SiteSetting>
     */
    public function allSettings(): Collection
    {
        return SiteSetting::query()->orderBy('group')->orderBy('key')->get();
    }

    /**
     * @return array<string, mixed>
     */
    public function getSettingsByGroup(string $group): array
    {
        return SiteSetting::query()
            ->where('group', $group)
            ->get()
            ->mapWithKeys(fn (SiteSetting $setting): array => [$setting->key => $setting->value])
            ->all();
    }

    /**
     * @param  array<int, array{key: string, group: string, type?: string, value: mixed}>  $entries
     */
    public function upsertSettings(array $entries, ?int $userId = null): void
    {
        foreach ($entries as $entry) {
            SiteSetting::updateOrCreate(
                ['key' => $entry['key']],
                [
                    'group' => $entry['group'],
                    'type' => $entry['type'] ?? 'string',
                    'value' => $entry['value'],
                    'updated_by' => $userId,
                ]
            );
        }
    }

    /**
     * @return Collection<int, Banner>
     */
    public function getActiveBannersByPlacement(string $placement): Collection
    {
        return Banner::query()
            ->currentlyActive()
            ->where('placement', $placement)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateBanners(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $query = Banner::query()
            ->with('mediaAsset')
            ->orderBy('placement')
            ->orderBy('sort_order')
            ->orderByDesc('id');

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $query->where(function (Builder $q) use ($search): void {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('message', 'like', "%{$search}%");
            });
        }

        $placement = trim((string) ($filters['placement'] ?? ''));
        if ($placement !== '' && $placement !== 'all') {
            $query->where('placement', $placement);
        }

        if (isset($filters['status']) && $filters['status'] !== '' && $filters['status'] !== 'all') {
            $query->where('is_active', $filters['status'] === 'active');
        }

        return $query->paginate($perPage)->withQueryString();
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function createBanner(array $attributes): Banner
    {
        return Banner::create($attributes);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function updateBanner(Banner $banner, array $attributes): Banner
    {
        $banner->update($attributes);

        return $banner->refresh();
    }

    public function deleteBanner(Banner $banner): void
    {
        $banner->delete();
    }

    public function findPublishedPageBySlug(string $slug): ?CmsPage
    {
        return CmsPage::query()
            ->published()
            ->where('slug', $slug)
            ->with(['activeSections.mediaAsset'])
            ->first();
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginatePages(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $query = CmsPage::query()
            ->with(['sections.mediaAsset'])
            ->orderBy('sort_order')
            ->orderBy('id');

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $query->where(function (Builder $q) use ($search): void {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%");
            });
        }

        return $query->paginate($perPage)->withQueryString();
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function createPage(array $attributes): CmsPage
    {
        return CmsPage::create($attributes);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function updatePage(CmsPage $page, array $attributes): CmsPage
    {
        $page->update($attributes);

        return $page->refresh();
    }

    public function deletePage(CmsPage $page): void
    {
        $page->delete();
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function createSection(CmsPage $page, array $attributes): CmsSection
    {
        return $page->sections()->create($attributes);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function updateSection(CmsSection $section, array $attributes): CmsSection
    {
        $section->update($attributes);

        return $section->refresh();
    }

    public function deleteSection(CmsSection $section): void
    {
        $section->delete();
    }
}
