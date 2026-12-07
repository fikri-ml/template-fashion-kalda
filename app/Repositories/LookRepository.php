<?php

namespace App\Repositories;

use App\Models\Look;
use App\Models\LookItem;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

class LookRepository
{
    /**
     * @return Collection<int, Look>
     */
    public function getActiveStorefrontLooks(): Collection
    {
        return Look::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->with([
                'items' => fn ($q) => $q->orderBy('sort_order'),
                'items.product.variants' => fn ($q) => $q->orderBy('id'),
                'items.defaultVariant',
            ])
            ->get();
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateForAdmin(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $query = Look::query()
            ->orderBy('sort_order')
            ->orderBy('code')
            ->with([
                'items' => fn ($q) => $q->orderBy('sort_order'),
                'items.product.variants',
                'items.defaultVariant',
            ]);

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $query->where(function (Builder $q) use ($search): void {
                $q->where('code', 'like', "%{$search}%")
                    ->orWhere('title', 'like', "%{$search}%")
                    ->orWhere('subtitle', 'like', "%{$search}%");
            });
        }

        if (isset($filters['status']) && $filters['status'] !== '' && $filters['status'] !== 'all') {
            if ($filters['status'] === 'active') {
                $query->where('is_active', true);
            } elseif ($filters['status'] === 'inactive') {
                $query->where('is_active', false);
            }
        }

        return $query->paginate($perPage)->withQueryString();
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): Look
    {
        return Look::create($attributes);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function update(Look $look, array $attributes): Look
    {
        $look->update($attributes);

        return $look->refresh();
    }

    public function delete(Look $look): void
    {
        $look->delete();
    }

    /**
     * @param  array<int, array<string, mixed>>  $items
     */
    public function syncItems(Look $look, array $items): void
    {
        $keptProductIds = [];

        foreach ($items as $idx => $itemData) {
            $productId = (int) $itemData['product_id'];
            $keptProductIds[] = $productId;

            LookItem::updateOrCreate(
                [
                    'look_id' => $look->id,
                    'product_id' => $productId,
                ],
                [
                    'default_variant_id' => ! empty($itemData['default_variant_id'])
                        ? (int) $itemData['default_variant_id']
                        : null,
                    'pin_x' => (float) $itemData['pin_x'],
                    'pin_y' => (float) $itemData['pin_y'],
                    'sort_order' => (int) ($itemData['sort_order'] ?? ($idx + 1)),
                ]
            );
        }

        $look->items()->whereNotIn('product_id', $keptProductIds)->delete();
    }
}
