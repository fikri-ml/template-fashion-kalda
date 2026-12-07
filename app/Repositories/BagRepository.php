<?php

namespace App\Repositories;

use App\Models\BagItem;
use Illuminate\Database\Eloquent\Collection;

class BagRepository
{
    /**
     * @return Collection<int, BagItem>
     */
    public function getForUser(int $userId): Collection
    {
        return BagItem::query()
            ->where('user_id', $userId)
            ->with(['variant.product.variants'])
            ->orderBy('id')
            ->get();
    }

    public function findUserItem(int $userId, int $variantId): ?BagItem
    {
        return BagItem::query()
            ->where('user_id', $userId)
            ->where('product_variant_id', $variantId)
            ->first();
    }

    public function upsertItem(int $userId, int $variantId, int $quantity): BagItem
    {
        return BagItem::updateOrCreate(
            [
                'user_id' => $userId,
                'product_variant_id' => $variantId,
            ],
            [
                'quantity' => $quantity,
            ]
        );
    }

    public function removeItem(int $userId, int $variantId): void
    {
        BagItem::query()
            ->where('user_id', $userId)
            ->where('product_variant_id', $variantId)
            ->delete();
    }

    public function clearForUser(int $userId): void
    {
        BagItem::query()
            ->where('user_id', $userId)
            ->delete();
    }

    /**
     * Remove invalid/OOS items and clamp quantities for an authenticated user's bag.
     *
     * @param  array<int, int>  $variantQuantities  Map of [variantId => clampedQuantity]
     */
    public function syncCleanedItems(int $userId, array $variantQuantities): void
    {
        if ($variantQuantities === []) {
            $this->clearForUser($userId);

            return;
        }

        $keptVariantIds = array_keys($variantQuantities);

        BagItem::query()
            ->where('user_id', $userId)
            ->whereNotIn('product_variant_id', $keptVariantIds)
            ->delete();

        foreach ($variantQuantities as $variantId => $qty) {
            BagItem::query()
                ->where('user_id', $userId)
                ->where('product_variant_id', (int) $variantId)
                ->where('quantity', '!=', (int) $qty)
                ->update(['quantity' => (int) $qty]);
        }
    }
}
