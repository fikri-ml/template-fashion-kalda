<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\ProductService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminProductController extends Controller
{
    public function __construct(private readonly ProductService $productService) {}

    public function index(Request $request): Response
    {
        $filters = [
            'search' => (string) $request->query('search', ''),
            'category' => (string) $request->query('category', 'all'),
            'status' => (string) $request->query('status', 'all'),
            'featured' => (string) $request->query('featured', 'all'),
        ];

        return Inertia::render('Admin/Products', [
            'products' => $this->productService->paginateForAdmin($filters, 15),
            'filters' => $filters,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateProduct($request);
        $galleryFiles = $this->normalizeUploadedFiles($request->file('gallery_image_files', []));

        $this->productService->create(
            $validated,
            $request->file('primary_image_file'),
            $galleryFiles,
            $request->user()?->id,
        );

        return back()->with('success', 'Product created.');
    }

    public function update(Request $request, Product $product): RedirectResponse
    {
        $validated = $this->validateProduct($request, $product->id);
        $galleryFiles = $this->normalizeUploadedFiles($request->file('gallery_image_files', []));

        $updated = $this->productService->update(
            $product,
            $validated,
            $request->file('primary_image_file'),
            $galleryFiles,
            $request->user()?->id,
        );

        return back()->with('success', "Product {$updated->name} updated.");
    }

    public function destroy(Product $product): RedirectResponse
    {
        $this->productService->delete($product);

        return back()->with('success', 'Product deleted.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validateProduct(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'sku' => ['required', 'string', 'max:64', Rule::unique('products', 'sku')->ignore($ignoreId)],
            'name' => ['required', 'string', 'max:160'],
            'slug' => ['nullable', 'string', 'max:180', Rule::unique('products', 'slug')->ignore($ignoreId)],
            'category' => ['required', 'string', Rule::in(['footwear', 'tops', 'outerwear', 'bottoms', 'accessories'])],
            'eyebrow' => ['required', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:2000'],
            'price_idr' => ['required', 'integer', 'min:1000'],
            'weight' => ['nullable', 'integer', 'min:1'],
            'primary_image' => ['nullable', 'string', 'max:255'],
            'primary_media_id' => ['nullable', 'integer', 'exists:media_assets,id'],
            'primary_image_file' => ['nullable', 'file', 'mimes:jpeg,jpg,png,webp,gif,svg', 'max:10240'],
            'gallery_images' => ['nullable', 'array'],
            'gallery_images.*' => ['nullable', 'string', 'max:255'],
            'gallery_media_paths' => ['nullable', 'array'],
            'gallery_media_paths.*' => ['nullable', 'string', 'max:255'],
            'gallery_image_files' => ['nullable', 'array', 'max:10'],
            'gallery_image_files.*' => ['nullable', 'file', 'mimes:jpeg,jpg,png,webp,gif,svg', 'max:10240'],
            'removed_gallery_images' => ['nullable', 'array'],
            'removed_gallery_images.*' => ['nullable', 'string', 'max:255'],
            'is_featured_sneaker' => ['boolean'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'variants' => ['required', 'array', 'min:1'],
            'variants.*.id' => ['nullable', 'integer'],
            'variants.*.size_label' => ['required', 'string', 'max:16'],
            'variants.*.stock' => ['required', 'integer', 'min:0'],
            'variants.*.is_available' => ['boolean'],
        ]);
    }

    /**
     * @param  UploadedFile|array<int, UploadedFile|null>|null  $files
     * @return array<int, UploadedFile>
     */
    private function normalizeUploadedFiles(UploadedFile|array|null $files): array
    {
        if ($files instanceof UploadedFile) {
            return [$files];
        }

        if (! is_array($files)) {
            return [];
        }

        return array_values(array_filter(
            $files,
            fn (mixed $file): bool => $file instanceof UploadedFile,
        ));
    }
}
