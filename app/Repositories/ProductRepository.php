<?php

namespace App\Repositories;

use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

class ProductRepository
{
    /**
     * @return Collection<int, Product>
     */
    public function getActiveFeaturedSneakers(): Collection
    {
        return Product::query()
            ->where('is_active', true)
            ->where('category', 'footwear')
            ->where('is_featured_sneaker', true)
            ->orderBy('sort_order')
            ->with([
                'variants' => fn ($q) => $q->orderBy('id'),
            ])
            ->get();
    }

    /**
     * @return Collection<int, Product>
     */
    public function getActiveCatalogWithVariants(): Collection
    {
        return Product::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->with([
                'variants' => fn ($q) => $q->orderBy('id'),
            ])
            ->get();
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateForAdmin(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $query = Product::query()
            ->with(['variants' => fn ($q) => $q->orderBy('id')])
            ->orderBy('sort_order')
            ->orderByDesc('id');

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $query->where(function (Builder $q) use ($search): void {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('sku', 'like', "%{$search}%")
                    ->orWhere('eyebrow', 'like', "%{$search}%");
            });
        }

        $category = trim((string) ($filters['category'] ?? ''));
        if ($category !== '' && $category !== 'all') {
            $query->where('category', $category);
        }

        if (isset($filters['status']) && $filters['status'] !== '' && $filters['status'] !== 'all') {
            if ($filters['status'] === 'active') {
                $query->where('is_active', true);
            } elseif ($filters['status'] === 'inactive') {
                $query->where('is_active', false);
            }
        }

        if (isset($filters['featured']) && $filters['featured'] !== '' && $filters['featured'] !== 'all') {
            $query->where('is_featured_sneaker', filter_var($filters['featured'], FILTER_VALIDATE_BOOLEAN));
        }

        return $query->paginate($perPage)->withQueryString();
    }

    public function findById(int $id): ?Product
    {
        return Product::query()->with('variants')->find($id);
    }

    public function findActiveBySlug(string $slug): ?Product
    {
        return Product::query()
            ->where('is_active', true)
            ->where('slug', $slug)
            ->with([
                'variants' => fn ($q) => $q->orderBy('id'),
            ])
            ->first();
    }

    /**
     * @return Collection<int, Product>
     */
    public function getRelatedActiveProducts(Product $product, int $limit = 4): Collection
    {
        return Product::query()
            ->where('is_active', true)
            ->where('id', '!=', $product->id)
            ->where('category', $product->category)
            ->orderBy('sort_order')
            ->with([
                'variants' => fn ($q) => $q->orderBy('id'),
            ])
            ->limit($limit)
            ->get();
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): Product
    {
        return Product::create($attributes);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function update(Product $product, array $attributes): Product
    {
        $product->update($attributes);

        return $product->refresh();
    }

    public function delete(Product $product): void
    {
        $product->delete();
    }

    /**
     * @param  array<int, array<string, mixed>>  $variants
     */
    public function syncVariants(Product $product, array $variants): void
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
                    'price_override_idr' => $variantData['price_override_idr'] ?? null,
                    'is_available' => (bool) ($variantData['is_available'] ?? true),
                ]
            );
            $keptIds[] = $variant->id;
        }

        $product->variants()->whereNotIn('id', $keptIds)->delete();
    }

    public function findVariantWithProduct(int $variantId): ?ProductVariant
    {
        return ProductVariant::with('product')->find($variantId);
    }

    public function lockVariantWithProduct(int $variantId): ?ProductVariant
    {
        return ProductVariant::with('product')
            ->lockForUpdate()
            ->find($variantId);
    }

    /**
     * @param  array<int, int>  $variantIds
     * @return Collection<int, ProductVariant>
     */
    public function findVariantsByIds(array $variantIds): Collection
    {
        if ($variantIds === []) {
            return new Collection;
        }

        return ProductVariant::with(['product.variants'])
            ->whereIn('id', $variantIds)
            ->get()
            ->keyBy('id');
    }

    public function variantBelongsToProduct(int $variantId, int $productId): bool
    {
        return ProductVariant::query()
            ->where('id', $variantId)
            ->where('product_id', $productId)
            ->exists();
    }
}
