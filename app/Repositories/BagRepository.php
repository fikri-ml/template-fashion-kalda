<?php

namespace App\Repositories;

use App\Models\BagItem;
use Illuminate\Database\Eloquent\Collection;

class BagRepository
{
    /**
     * @return Collection<int, BagItem>
     */
    public function getForUser(int $memberId): Collection
    {
        return BagItem::query()
            ->where('member_id', $memberId)
            ->with(['variant.product.variants'])
            ->orderBy('id')
            ->get();
    }

    public function findUserItem(int $memberId, int $variantId): ?BagItem
    {
        return BagItem::query()
            ->where('member_id', $memberId)
            ->where('product_variant_id', $variantId)
            ->first();
    }

    public function upsertItem(int $memberId, int $variantId, int $quantity): BagItem
    {
        return BagItem::updateOrCreate(
            [
                'member_id' => $memberId,
                'product_variant_id' => $variantId,
            ],
            [
                'quantity' => $quantity,
            ]
        );
    }

    public function removeItem(int $memberId, int $variantId): void
    {
        BagItem::query()
            ->where('member_id', $memberId)
            ->where('product_variant_id', $variantId)
            ->delete();
    }

    public function clearForUser(int $memberId): void
    {
        BagItem::query()
            ->where('member_id', $memberId)
            ->delete();
    }

    /**
     * Remove invalid/OOS items and clamp quantities for an authenticated member's bag.
     *
     * @param  array<int, int>  $variantQuantities  Map of [variantId => clampedQuantity]
     */
    public function syncCleanedItems(int $memberId, array $variantQuantities): void
    {
        if ($variantQuantities === []) {
            $this->clearForUser($memberId);

            return;
        }

        $keptVariantIds = array_keys($variantQuantities);

        BagItem::query()
            ->where('member_id', $memberId)
            ->whereNotIn('product_variant_id', $keptVariantIds)
            ->delete();

        foreach ($variantQuantities as $variantId => $qty) {
            BagItem::query()
                ->where('member_id', $memberId)
                ->where('product_variant_id', (int) $variantId)
                ->where('quantity', '!=', (int) $qty)
                ->update(['quantity' => (int) $qty]);
        }
    }
}
