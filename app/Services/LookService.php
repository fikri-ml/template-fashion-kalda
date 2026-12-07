<?php

namespace App\Services;

use App\Models\Look;
use App\Repositories\LookRepository;
use App\Repositories\MediaRepository;
use App\Repositories\ProductRepository;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class LookService
{
    public function __construct(
        private readonly LookRepository $lookRepository,
        private readonly ProductRepository $productRepository,
        private readonly WebpImageService $webpImageService,
        private readonly MediaRepository $mediaRepository,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateForAdmin(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        return $this->lookRepository->paginateForAdmin($filters, $perPage);
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function create(
        array $validated,
        ?UploadedFile $heroFile = null,
        ?int $userId = null,
    ): Look {
        $items = $validated['items'] ?? [];
        $this->validateItemsVariantOwnership($items);

        $storedPaths = [];

        try {
            $heroImage = $this->resolveHeroImage($validated, $heroFile, null, $storedPaths, $userId);
            $heroMedia = $this->mediaRepository->findByPath($heroImage);

            return DB::transaction(function () use ($validated, $heroImage, $heroMedia, $items): Look {
                $look = $this->lookRepository->create([
                    'code' => $validated['code'],
                    'title' => $validated['title'],
                    'slug' => ($validated['slug'] ?? '') !== '' ? $validated['slug'] : Str::slug($validated['title']),
                    'subtitle' => $validated['subtitle'] ?? null,
                    'hero_image' => $heroImage,
                    'hero_media_id' => $heroMedia?->id ?? ($validated['hero_media_id'] ?? null),
                    'is_active' => (bool) ($validated['is_active'] ?? true),
                    'sort_order' => (int) ($validated['sort_order'] ?? 0),
                ]);

                $this->lookRepository->syncItems($look, $items);

                return $look->load(['items.product.variants', 'items.defaultVariant']);
            });
        } catch (Throwable $exception) {
            $this->webpImageService->deleteManyIfUnreferenced($storedPaths);

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function update(
        Look $look,
        array $validated,
        ?UploadedFile $heroFile = null,
        ?int $userId = null,
    ): Look {
        $items = $validated['items'] ?? [];
        $this->validateItemsVariantOwnership($items);

        $oldHeroImage = $look->hero_image;
        $storedPaths = [];

        try {
            $heroImage = $this->resolveHeroImage($validated, $heroFile, $oldHeroImage, $storedPaths, $userId);
            $heroMedia = $this->mediaRepository->findByPath($heroImage);

            $updated = DB::transaction(function () use ($look, $validated, $heroImage, $heroMedia, $items): Look {
                $updatedLook = $this->lookRepository->update($look, [
                    'code' => $validated['code'],
                    'title' => $validated['title'],
                    'slug' => ($validated['slug'] ?? '') !== '' ? $validated['slug'] : Str::slug($validated['title']),
                    'subtitle' => $validated['subtitle'] ?? null,
                    'hero_image' => $heroImage,
                    'hero_media_id' => $heroMedia?->id ?? ($validated['hero_media_id'] ?? null),
                    'is_active' => (bool) ($validated['is_active'] ?? true),
                    'sort_order' => (int) ($validated['sort_order'] ?? 0),
                ]);

                $this->lookRepository->syncItems($updatedLook, $items);

                return $updatedLook->load(['items.product.variants', 'items.defaultVariant']);
            });
        } catch (Throwable $exception) {
            $this->webpImageService->deleteManyIfUnreferenced($storedPaths);

            throw $exception;
        }

        if ($oldHeroImage !== '' && $oldHeroImage !== $heroImage) {
            $this->webpImageService->deleteIfUnreferenced($oldHeroImage);
        }

        return $updated;
    }

    public function delete(Look $look): void
    {
        $heroImage = $look->hero_image;

        DB::transaction(function () use ($look): void {
            $this->lookRepository->delete($look);
        });

        $this->webpImageService->deleteIfUnreferenced($heroImage);
    }

    /**
     * Validate that every non-null default_variant_id in look items belongs to that item's product_id.
     *
     * @param  array<int, array<string, mixed>>  $items
     */
    public function validateItemsVariantOwnership(array $items): void
    {
        foreach ($items as $index => $item) {
            $variantId = $item['default_variant_id'] ?? null;
            if ($variantId === null || $variantId === '') {
                continue;
            }

            $productId = (int) ($item['product_id'] ?? 0);
            if (! $this->productRepository->variantBelongsToProduct((int) $variantId, $productId)) {
                throw ValidationException::withMessages([
                    "items.{$index}.default_variant_id" => 'The selected default variant does not belong to the chosen product.',
                ]);
            }
        }
    }

    /**
     * @param  array<string, mixed>  $validated
     * @param  array<int, string>  $storedPaths
     */
    private function resolveHeroImage(
        array $validated,
        ?UploadedFile $heroFile,
        ?string $fallback,
        array &$storedPaths,
        ?int $userId,
    ): string {
        if ($heroFile instanceof UploadedFile) {
            $asset = $this->webpImageService->uploadAsset(
                $heroFile,
                folder: 'looks',
                uploadedBy: $userId,
            );
            $storedPaths[] = $asset->path;

            return $asset->path;
        }

        $path = trim((string) ($validated['hero_image'] ?? ''));

        if ($path === '' && ($fallback === null || $fallback === '')) {
            throw ValidationException::withMessages([
                'hero_image' => 'A look hero image path or file is required.',
            ]);
        }

        return $path !== '' ? $path : (string) $fallback;
    }
}
