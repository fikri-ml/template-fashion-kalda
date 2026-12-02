<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Services\WebpImageService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class AdminProductController extends Controller
{
    public function __construct(private readonly WebpImageService $webpImageService) {}

    public function index(): Response
    {
        $products = Product::query()
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->with(['variants' => fn ($q) => $q->orderBy('id')])
            ->get();

        return Inertia::render('Admin/Products', [
            'products' => $products,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateProduct($request);

        if (blank($validated['primary_image'] ?? null) && ! $request->hasFile('primary_image_file')) {
            throw ValidationException::withMessages([
                'primary_image' => 'A primary image path or file is required.',
            ]);
        }

        $storedPaths = [];

        try {
            $primaryImage = $this->resolvePrimaryImage($validated, $request, null, $storedPaths);
            $galleryImages = $this->resolveGalleryImages($validated, $request, [], $storedPaths);

            if ($galleryImages === []) {
                $galleryImages = [$primaryImage];
            }

            DB::transaction(function () use ($validated, $primaryImage, $galleryImages): void {
                $product = Product::create([
                    'sku' => $validated['sku'],
                    'name' => $validated['name'],
                    'slug' => $validated['slug'] ?: Str::slug($validated['name']),
                    'category' => $validated['category'],
                    'eyebrow' => $validated['eyebrow'],
                    'description' => $validated['description'] ?? null,
                    'price_idr' => $validated['price_idr'],
                    'primary_image' => $primaryImage,
                    'gallery_images' => $galleryImages,
                    'is_featured_sneaker' => (bool) ($validated['is_featured_sneaker'] ?? false),
                    'is_active' => (bool) ($validated['is_active'] ?? true),
                    'sort_order' => (int) ($validated['sort_order'] ?? 0),
                ]);

                $this->syncVariants($product, $validated['variants']);
            });
        } catch (Throwable $exception) {
            $this->webpImageService->deleteMany($storedPaths);

            throw $exception;
        }

        return back()->with('success', 'Product created.');
    }

    public function update(Request $request, Product $product): RedirectResponse
    {
        $validated = $this->validateProduct($request, $product->id);

        $oldPrimaryImage = $product->primary_image;
        $oldGalleryImages = $product->gallery_images ?? [];
        $storedPaths = [];

        try {
            $primaryImage = $this->resolvePrimaryImage(
                $validated,
                $request,
                $oldPrimaryImage,
                $storedPaths,
            );
            $galleryImages = $this->resolveGalleryImages(
                $validated,
                $request,
                $oldGalleryImages,
                $storedPaths,
            );

            if ($galleryImages === []) {
                $galleryImages = [$primaryImage];
            }

            DB::transaction(function () use ($product, $validated, $primaryImage, $galleryImages): void {
                $product->update([
                    'sku' => $validated['sku'],
                    'name' => $validated['name'],
                    'slug' => $validated['slug'] ?: Str::slug($validated['name']),
                    'category' => $validated['category'],
                    'eyebrow' => $validated['eyebrow'],
                    'description' => $validated['description'] ?? null,
                    'price_idr' => $validated['price_idr'],
                    'primary_image' => $primaryImage,
                    'gallery_images' => $galleryImages,
                    'is_featured_sneaker' => (bool) ($validated['is_featured_sneaker'] ?? false),
                    'is_active' => (bool) ($validated['is_active'] ?? true),
                    'sort_order' => (int) ($validated['sort_order'] ?? 0),
                ]);

                $this->syncVariants($product, $validated['variants']);
            });
        } catch (Throwable $exception) {
            $this->webpImageService->deleteMany($storedPaths);

            throw $exception;
        }

        $this->deleteReplacedImages(
            [$oldPrimaryImage, ...$oldGalleryImages],
            [$primaryImage, ...$galleryImages],
        );

        return back()->with('success', "Product {$product->name} updated.");
    }

    public function destroy(Product $product): RedirectResponse
    {
        $imagePaths = [$product->primary_image, ...($product->gallery_images ?? [])];

        $product->delete();

        $this->webpImageService->deleteMany($imagePaths);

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
            'primary_image' => ['nullable', 'string', 'max:255'],
            'primary_image_file' => ['nullable', 'image', 'mimes:jpeg,jpg,png,webp,gif', 'max:5120'],
            'gallery_images' => ['nullable', 'array'],
            'gallery_images.*' => ['nullable', 'string', 'max:255'],
            'gallery_image_files' => ['nullable', 'array', 'max:10'],
            'gallery_image_files.*' => ['nullable', 'image', 'mimes:jpeg,jpg,png,webp,gif', 'max:5120'],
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
     * @param  array<string, mixed>  $validated
     * @param  array<int, string>  $storedPaths
     */
    private function resolvePrimaryImage(
        array $validated,
        Request $request,
        ?string $fallback,
        array &$storedPaths,
    ): string {
        $file = $request->file('primary_image_file');

        if ($file instanceof UploadedFile) {
            return $this->storeUploadedImage($file, 'primary_image_file', $storedPaths);
        }

        $path = trim((string) ($validated['primary_image'] ?? ''));

        return $path !== '' ? $path : (string) $fallback;
    }

    /**
     * @param  array<string, mixed>  $validated
     * @param  array<int, string>  $fallback
     * @param  array<int, string>  $storedPaths
     * @return array<int, string>
     */
    private function resolveGalleryImages(
        array $validated,
        Request $request,
        array $fallback,
        array &$storedPaths,
    ): array {
        $existing = array_key_exists('gallery_images', $validated)
            ? (array) $validated['gallery_images']
            : $fallback;

        $images = array_values(array_filter(
            array_map(fn ($path) => trim((string) $path), $existing),
            fn (string $path) => $path !== '',
        ));

        $files = $request->file('gallery_image_files', []);

        if ($files instanceof UploadedFile) {
            $files = [$files];
        }

        foreach ((array) $files as $index => $file) {
            if (! $file instanceof UploadedFile) {
                continue;
            }

            $images[] = $this->storeUploadedImage(
                $file,
                "gallery_image_files.{$index}",
                $storedPaths,
            );
        }

        return array_values(array_unique($images));
    }

    /**
     * @param  array<int, string>  $storedPaths
     */
    private function storeUploadedImage(
        UploadedFile $file,
        string $errorKey,
        array &$storedPaths,
    ): string {
        try {
            $path = $this->webpImageService->store($file);
        } catch (Throwable $exception) {
            Log::error('Product image upload failed while converting to WebP.', [
                'field' => $errorKey,
                'original_name' => $file->getClientOriginalName(),
                'mime' => $file->getMimeType(),
                'size' => $file->getSize(),
                'error' => $exception->getMessage(),
                'source' => $exception->getFile().':'.$exception->getLine(),
                'exception' => $exception,
            ]);

            throw ValidationException::withMessages([
                $errorKey => 'The image could not be processed. Check storage/logs/laravel.log for details.',
            ]);
        }

        $storedPaths[] = $path;

        return $path;
    }

    /**
     * @param  array<int, string|null>  $oldPaths
     * @param  array<int, string>  $newPaths
     */
    private function deleteReplacedImages(array $oldPaths, array $newPaths): void
    {
        $newPaths = array_values(array_unique($newPaths));

        $removedPaths = array_filter(
            $oldPaths,
            fn (?string $path) => $path !== null && $path !== '' && ! in_array($path, $newPaths, true),
        );

        $this->webpImageService->deleteMany($removedPaths);
    }

    /**
     * @param  array<int, array<string, mixed>>  $variants
     */
    private function syncVariants(Product $product, array $variants): void
    {
        $keptIds = [];

        foreach ($variants as $variantData) {
            $variant = ProductVariant::updateOrCreate(
                [
                    'product_id' => $product->id,
                    'size_label' => $variantData['size_label'],
                ],
                [
                    'stock' => (int) $variantData['stock'],
                    'is_available' => (bool) ($variantData['is_available'] ?? true),
                ]
            );
            $keptIds[] = $variant->id;
        }

        $product->variants()->whereNotIn('id', $keptIds)->delete();
    }
}
