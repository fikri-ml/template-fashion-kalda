<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CmsPage;
use App\Models\CmsSection;
use App\Services\CmsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminCmsPageController extends Controller
{
    public function __construct(private readonly CmsService $cmsService) {}

    public function index(Request $request): Response
    {
        $filters = [
            'search' => (string) $request->query('search', ''),
        ];

        return Inertia::render('Admin/Pages', [
            'pages' => $this->cmsService->paginatePages($filters, 15),
            'filters' => $filters,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validatePage($request);
        $this->cmsService->createPage($validated);

        return back()->with('success', 'CMS page created.');
    }

    public function update(Request $request, CmsPage $cmsPage): RedirectResponse
    {
        $validated = $this->validatePage($request, $cmsPage->id);
        $this->cmsService->updatePage($cmsPage, $validated);

        return back()->with('success', "Page {$cmsPage->title} updated.");
    }

    public function destroy(CmsPage $cmsPage): RedirectResponse
    {
        $this->cmsService->deletePage($cmsPage);

        return back()->with('success', 'CMS page deleted.');
    }

    public function storeSection(Request $request, CmsPage $cmsPage): RedirectResponse
    {
        $validated = $this->validateSection($request, $cmsPage->id);

        $this->cmsService->createSection(
            $cmsPage,
            $validated,
            $request->file('image_file'),
            $request->user()?->id,
        );

        return back()->with('success', 'Section added.');
    }

    public function updateSection(Request $request, CmsSection $cmsSection): RedirectResponse
    {
        $validated = $this->validateSection($request, $cmsSection->cms_page_id, $cmsSection->id);

        $this->cmsService->updateSection(
            $cmsSection,
            $validated,
            $request->file('image_file'),
            $request->user()?->id,
        );

        return back()->with('success', 'Section updated.');
    }

    public function destroySection(CmsSection $cmsSection): RedirectResponse
    {
        $this->cmsService->deleteSection($cmsSection);

        return back()->with('success', 'Section deleted.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validatePage(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'slug' => ['nullable', 'string', 'max:120', Rule::unique('cms_pages', 'slug')->ignore($ignoreId)],
            'meta_title' => ['nullable', 'string', 'max:160'],
            'meta_description' => ['nullable', 'string', 'max:255'],
            'is_published' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function validateSection(Request $request, int $pageId, ?int $ignoreId = null): array
    {
        return $request->validate([
            'section_key' => [
                'required',
                'string',
                'max:80',
                Rule::unique('cms_sections', 'section_key')
                    ->where('cms_page_id', $pageId)
                    ->ignore($ignoreId),
            ],
            'type' => ['required', 'string', Rule::in(['editorial_text', 'faq_group', 'media_split', 'feature_list'])],
            'title' => ['nullable', 'string', 'max:160'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'body' => ['nullable', 'string', 'max:5000'],
            'media_asset_id' => ['nullable', 'integer', 'exists:media_assets,id'],
            'image_path' => ['nullable', 'string', 'max:255'],
            'image_file' => ['nullable', 'file', 'mimes:jpeg,jpg,png,webp,gif,svg', 'max:10240'],
            'payload_json' => ['nullable', 'array'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
    }
}
