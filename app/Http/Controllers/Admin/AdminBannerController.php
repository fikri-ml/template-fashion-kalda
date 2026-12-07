<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Banner;
use App\Services\CmsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminBannerController extends Controller
{
    public function __construct(private readonly CmsService $cmsService) {}

    public function index(Request $request): Response
    {
        $filters = [
            'search' => (string) $request->query('search', ''),
            'placement' => (string) $request->query('placement', 'all'),
            'status' => (string) $request->query('status', 'all'),
        ];

        return Inertia::render('Admin/Banners', [
            'banners' => $this->cmsService->paginateBanners($filters, 15),
            'filters' => $filters,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateBanner($request);

        $this->cmsService->createBanner(
            $validated,
            $request->file('image_file'),
            $request->user()?->id,
        );

        return back()->with('success', 'Banner created.');
    }

    public function update(Request $request, Banner $banner): RedirectResponse
    {
        $validated = $this->validateBanner($request);

        $this->cmsService->updateBanner(
            $banner,
            $validated,
            $request->file('image_file'),
            $request->user()?->id,
        );

        return back()->with('success', 'Banner updated.');
    }

    public function destroy(Banner $banner): RedirectResponse
    {
        $this->cmsService->deleteBanner($banner);

        return back()->with('success', 'Banner deleted.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validateBanner(Request $request): array
    {
        $endsAtRules = ['nullable', 'date'];
        if ($request->filled('starts_at')) {
            $endsAtRules[] = 'after_or_equal:starts_at';
        }

        return $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'message' => ['nullable', 'string', 'max:1000'],
            'link_label' => ['nullable', 'string', 'max:80'],
            'link_url' => ['nullable', 'string', 'max:255'],
            'placement' => ['required', 'string', Rule::in(['announcement_bar', 'campaign_banner'])],
            'media_asset_id' => ['nullable', 'integer', 'exists:media_assets,id'],
            'image_path' => ['nullable', 'string', 'max:255'],
            'image_file' => ['nullable', 'file', 'mimes:jpeg,jpg,png,webp,gif,svg', 'max:10240'],
            'bg_tone' => ['required', 'string', Rule::in(['ink', 'stone', 'olive', 'surface'])],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => $endsAtRules,
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
    }
}
