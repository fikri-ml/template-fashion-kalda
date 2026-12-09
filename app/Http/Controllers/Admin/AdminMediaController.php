<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\MediaAsset;
use App\Repositories\MediaRepository;
use App\Services\WebpImageService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminMediaController extends Controller
{
    public function __construct(
        private readonly MediaRepository $mediaRepository,
        private readonly WebpImageService $webpImageService,
    ) {}

    public function index(Request $request): Response|JsonResponse
    {
        $filters = [
            'search' => (string) $request->query('search', ''),
            'folder' => (string) $request->query('folder', 'all'),
        ];

        $paginator = $this->mediaRepository->paginateForAdmin($filters, 24);
        $referenceCounts = $this->mediaRepository->countReferencesForAssets($paginator->getCollection());
        $paginator->getCollection()->transform(function (MediaAsset $asset) use ($referenceCounts): MediaAsset {
            $asset->setAttribute('reference_count', $referenceCounts[$asset->id] ?? 0);

            return $asset;
        });

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json([
                'media' => $paginator,
                'filters' => $filters,
            ]);
        }

        return Inertia::render('Admin/Media', [
            'media' => $paginator,
            'filters' => $filters,
            'folders' => ['products', 'looks', 'banners', 'cms', 'general'],
        ]);
    }

    public function store(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:jpeg,jpg,png,webp,gif,svg', 'max:10240'],
            'folder' => ['required', 'string', Rule::in(['products', 'looks', 'banners', 'cms', 'general'])],
            'alt_text' => ['nullable', 'string', 'max:255'],
            'remove_background' => ['nullable', 'boolean'],
        ]);

        $asset = $this->webpImageService->uploadAsset(
            $request->file('file'),
            folder: $validated['folder'],
            altText: $validated['alt_text'] ?? null,
            uploadedBy: $request->user()?->id,
            removeBackground: (bool) ($validated['remove_background'] ?? false),
        );

        $asset->setAttribute('reference_count', 0);

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json([
                'asset' => $asset,
                'message' => 'Media asset uploaded.',
            ], 201);
        }

        return back()->with('success', 'Media asset uploaded.');
    }

    public function update(Request $request, MediaAsset $mediaAsset): RedirectResponse
    {
        $validated = $request->validate([
            'alt_text' => ['nullable', 'string', 'max:255'],
            'folder' => ['required', 'string', Rule::in(['products', 'looks', 'banners', 'cms', 'general'])],
        ]);

        $this->mediaRepository->update($mediaAsset, $validated);

        return back()->with('success', 'Media asset updated.');
    }

    public function destroy(MediaAsset $mediaAsset): RedirectResponse
    {
        $this->webpImageService->deleteAsset($mediaAsset);

        return back()->with('success', 'Media asset deleted.');
    }
}
