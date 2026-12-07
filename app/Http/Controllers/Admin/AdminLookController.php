<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Look;
use App\Repositories\ProductRepository;
use App\Services\LookService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminLookController extends Controller
{
    public function __construct(
        private readonly LookService $lookService,
        private readonly ProductRepository $productRepository,
    ) {}

    public function index(Request $request): Response
    {
        $filters = [
            'search' => (string) $request->query('search', ''),
            'status' => (string) $request->query('status', 'all'),
        ];

        return Inertia::render('Admin/Looks', [
            'looks' => $this->lookService->paginateForAdmin($filters, 15),
            'products' => $this->productRepository->getActiveCatalogWithVariants(),
            'filters' => $filters,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateLook($request);

        $this->lookService->create(
            $validated,
            $request->file('hero_image_file'),
            $request->user()?->id,
        );

        return back()->with('success', 'Look created.');
    }

    public function update(Request $request, Look $look): RedirectResponse
    {
        $validated = $this->validateLook($request, $look->id);

        $updated = $this->lookService->update(
            $look,
            $validated,
            $request->file('hero_image_file'),
            $request->user()?->id,
        );

        return back()->with('success', "Look {$updated->code} updated.");
    }

    public function destroy(Look $look): RedirectResponse
    {
        $this->lookService->delete($look);

        return back()->with('success', 'Look deleted.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validateLook(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'code' => ['required', 'string', 'max:8', Rule::unique('looks', 'code')->ignore($ignoreId)],
            'title' => ['required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:140', Rule::unique('looks', 'slug')->ignore($ignoreId)],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'hero_image' => ['required_without:hero_image_file', 'nullable', 'string', 'max:255'],
            'hero_media_id' => ['nullable', 'integer', 'exists:media_assets,id'],
            'hero_image_file' => ['nullable', 'file', 'mimes:jpeg,jpg,png,webp,gif,svg', 'max:10240'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'items' => ['nullable', 'array'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.default_variant_id' => ['nullable', 'integer', 'exists:product_variants,id'],
            'items.*.pin_x' => ['required', 'numeric', 'min:0', 'max:100'],
            'items.*.pin_y' => ['required', 'numeric', 'min:0', 'max:100'],
            'items.*.sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
    }
}
