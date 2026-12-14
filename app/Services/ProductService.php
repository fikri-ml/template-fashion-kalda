<?php

namespace App\Services;

use App\Models\Product;
use App\Repositories\MediaRepository;
use App\Repositories\ProductRepository;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class ProductService
{
    public function __construct(
        private readonly ProductRepository $productRepository,
        private readonly WebpImageService $webpImageService,
        private readonly MediaRepository $mediaRepository,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateForAdmin(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        return $this->productRepository->paginateForAdmin($filters, $perPage);
    }

    /**
     * @param  array<string, mixed>  $validated
     * @param  array<int, UploadedFile>  $galleryFiles
     */
    public function create(
        array $validated,
        ?UploadedFile $primaryFile = null,
        array $galleryFiles = [],
        ?int $userId = null,
    ): Product {
        if (blank($validated['primary_image'] ?? null) && $primaryFile === null) {
            throw ValidationException::withMessages([
                'primary_image' => 'A primary image path or file is required.',
            ]);
        }

        $storedPaths = [];

        try {
            $primaryImage = $this->resolvePrimaryImage(
                $validated,
                $primaryFile,
                null,
                $storedPaths,
                $userId,
            );
            $galleryImages = $this->resolveGalleryImages(
                $validated,
                $galleryFiles,
                [],
                $storedPaths,
                $userId,
            );

            if ($galleryImages === []) {
                $galleryImages = [$primaryImage];
            }

            $primaryMedia = $this->mediaRepository->findByPath($primaryImage);

            return DB::transaction(function () use ($validated, $primaryImage, $primaryMedia, $galleryImages): Product {
                $product = $this->productRepository->create([
                    'sku' => $validated['sku'],
                    'name' => $validated['name'],
                    'slug' => ($validated['slug'] ?? '') !== '' ? $validated['slug'] : Str::slug($validated['name']),
                    'category' => $validated['category'],
                    'eyebrow' => $validated['eyebrow'],
                    'description' => $validated['description'] ?? null,
                    'price_idr' => (int) $validated['price_idr'],
                    'weight' => isset($validated['weight']) && $validated['weight'] !== '' ? (int) $validated['weight'] : 300,
                    'primary_image' => $primaryImage,
                    'primary_media_id' => $primaryMedia?->id ?? ($validated['primary_media_id'] ?? null),
                    'gallery_images' => $galleryImages,
                    'is_featured_sneaker' => (bool) ($validated['is_featured_sneaker'] ?? false),
                    'is_active' => (bool) ($validated['is_active'] ?? true),
                    'sort_order' => (int) ($validated['sort_order'] ?? 0),
                ]);

                $this->productRepository->syncVariants($product, $validated['variants']);

                return $product->load('variants');
            });
        } catch (Throwable $exception) {
            $this->webpImageService->deleteManyIfUnreferenced($storedPaths);

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $validated
     * @param  array<int, UploadedFile>  $galleryFiles
     */
    public function update(
        Product $product,
        array $validated,
        ?UploadedFile $primaryFile = null,
        array $galleryFiles = [],
        ?int $userId = null,
    ): Product {
        $oldPrimaryImage = $product->primary_image;
        $oldGalleryImages = $product->gallery_images ?? [];
        $storedPaths = [];

        try {
            $primaryImage = $this->resolvePrimaryImage(
                $validated,
                $primaryFile,
                $oldPrimaryImage,
                $storedPaths,
                $userId,
            );
            $galleryImages = $this->resolveGalleryImages(
                $validated,
                $galleryFiles,
                $oldGalleryImages,
                $storedPaths,
                $userId,
            );

            if ($galleryImages === []) {
                $galleryImages = [$primaryImage];
            }

            $primaryMedia = $this->mediaRepository->findByPath($primaryImage);

            $updated = DB::transaction(function () use ($product, $validated, $primaryImage, $primaryMedia, $galleryImages): Product {
                $updatedProduct = $this->productRepository->update($product, [
                    'sku' => $validated['sku'],
                    'name' => $validated['name'],
                    'slug' => ($validated['slug'] ?? '') !== '' ? $validated['slug'] : Str::slug($validated['name']),
                    'category' => $validated['category'],
                    'eyebrow' => $validated['eyebrow'],
                    'description' => $validated['description'] ?? null,
                    'price_idr' => (int) $validated['price_idr'],
                    'weight' => isset($validated['weight']) && $validated['weight'] !== '' ? (int) $validated['weight'] : 300,
                    'primary_image' => $primaryImage,
                    'primary_media_id' => $primaryMedia?->id ?? ($validated['primary_media_id'] ?? null),
                    'gallery_images' => $galleryImages,
                    'is_featured_sneaker' => (bool) ($validated['is_featured_sneaker'] ?? false),
                    'is_active' => (bool) ($validated['is_active'] ?? true),
                    'sort_order' => (int) ($validated['sort_order'] ?? 0),
                ]);

                $this->productRepository->syncVariants($updatedProduct, $validated['variants']);

                return $updatedProduct->load('variants');
            });
        } catch (Throwable $exception) {
            $this->webpImageService->deleteManyIfUnreferenced($storedPaths);

            throw $exception;
        }

        $this->deleteReplacedImages(
            [$oldPrimaryImage, ...$oldGalleryImages],
            [$primaryImage, ...$galleryImages],
        );

        return $updated;
    }

    public function delete(Product $product): void
    {
        $imagePaths = [$product->primary_image, ...($product->gallery_images ?? [])];

        DB::transaction(function () use ($product): void {
            $this->productRepository->delete($product);
        });

        $this->webpImageService->deleteManyIfUnreferenced($imagePaths);
    }

    /**
     * @param  array<string, mixed>  $validated
     * @param  array<int, string>  $storedPaths
     */
    private function resolvePrimaryImage(
        array $validated,
        ?UploadedFile $file,
        ?string $fallback,
        array &$storedPaths,
        ?int $userId,
    ): string {
        if ($file instanceof UploadedFile) {
            return $this->storeUploadedImage($file, 'primary_image_file', $storedPaths, $userId);
        }

        $path = trim((string) ($validated['primary_image'] ?? ''));

        return $path !== '' ? $path : (string) $fallback;
    }

    /**
     * @param  array<string, mixed>  $validated
     * @param  array<int, UploadedFile>  $files
     * @param  array<int, string>  $fallback
     * @param  array<int, string>  $storedPaths
     * @return array<int, string>
     */
    private function resolveGalleryImages(
        array $validated,
        array $files,
        array $fallback,
        array &$storedPaths,
        ?int $userId,
    ): array {
        $existing = array_key_exists('gallery_images', $validated)
            ? (array) $validated['gallery_images']
            : $fallback;

        $images = array_values(array_filter(
            array_map(fn ($path): string => trim((string) $path), $existing),
            fn (string $path): bool => $path !== '',
        ));

        $selectedFromLibrary = array_values(array_filter(
            array_map(fn ($path): string => trim((string) $path), (array) ($validated['gallery_media_paths'] ?? [])),
            fn (string $path): bool => $path !== '',
        ));

        $images = [...$images, ...$selectedFromLibrary];

        $removed = array_values(array_filter(
            array_map(fn ($path): string => trim((string) $path), (array) ($validated['removed_gallery_images'] ?? [])),
            fn (string $path): bool => $path !== '',
        ));

        if ($removed !== []) {
            $images = array_values(array_filter(
                $images,
                fn (string $path): bool => ! in_array($path, $removed, true),
            ));
        }

        foreach ($files as $index => $file) {
            if (! $file instanceof UploadedFile) {
                continue;
            }

            $images[] = $this->storeUploadedImage(
                $file,
                "gallery_image_files.{$index}",
                $storedPaths,
                $userId,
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
        ?int $userId,
    ): string {
        try {
            $asset = $this->webpImageService->uploadAsset(
                $file,
                folder: 'products',
                uploadedBy: $userId,
            );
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

        $storedPaths[] = $asset->path;

        return $asset->path;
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
            fn (?string $path): bool => $path !== null && $path !== '' && ! in_array($path, $newPaths, true),
        );

        $this->webpImageService->deleteManyIfUnreferenced($removedPaths);
    }
}
