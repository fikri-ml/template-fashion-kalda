<?php

namespace App\Services;

use App\Models\Look;
use App\Models\ProductVariant;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class BagService
{
    private const SESSION_KEY = 'kalda_bag_items';

    /**
     * Hydrate the current session bag from MySQL.
     *
     * @return array{items: array<int, array<string, mixed>>, count: int, subtotal_idr: int}
     */
    public function getBag(Request $request): array
    {
        $raw = $request->session()->get(self::SESSION_KEY, []);

        if (! is_array($raw) || empty($raw)) {
            return [
                'items' => [],
                'count' => 0,
                'subtotal_idr' => 0,
            ];
        }

        $variantIds = array_map('intval', array_keys($raw));
        $variants = ProductVariant::with(['product.variants'])
            ->whereIn('id', $variantIds)
            ->get()
            ->keyBy('id');

        $cleanedSession = [];
        $items = [];
        $count = 0;
        $subtotal = 0;

        foreach ($raw as $key => $entry) {
            $variantId = (int) $key;
            $qty = max(1, (int) ($entry['quantity'] ?? 1));

            $variant = $variants->get($variantId);
            if (! $variant || ! $variant->product || ! $variant->product->is_active || ! $variant->is_available || $variant->stock <= 0) {
                continue;
            }

            $clampedQty = min($qty, $variant->stock);
            $unitPrice = $variant->effectivePriceIdr();
            $lineTotal = $unitPrice * $clampedQty;

            $cleanedSession[(string) $variantId] = [
                'variant_id' => $variantId,
                'quantity' => $clampedQty,
            ];

            $items[] = [
                'key' => (string) $variantId,
                'product_id' => $variant->product->id,
                'product_variant_id' => $variant->id,
                'sku' => $variant->product->sku,
                'name' => $variant->product->name,
                'eyebrow' => $variant->product->eyebrow,
                'size_label' => $variant->size_label,
                'unit_price_idr' => $unitPrice,
                'quantity' => $clampedQty,
                'line_total_idr' => $lineTotal,
                'stock' => $variant->stock,
                'image' => $variant->product->primary_image,
                'available_variants' => $variant->product->variants->map(fn (ProductVariant $v) => [
                    'id' => $v->id,
                    'size_label' => $v->size_label,
                    'stock' => $v->stock,
                    'is_available' => $v->is_available && $v->stock > 0,
                ])->values()->all(),
            ];

            $count += $clampedQty;
            $subtotal += $lineTotal;
        }

        if ($cleanedSession !== $raw) {
            $request->session()->put(self::SESSION_KEY, $cleanedSession);
        }

        return [
            'items' => $items,
            'count' => $count,
            'subtotal_idr' => $subtotal,
        ];
    }

    public function addItem(Request $request, int $variantId, int $quantity = 1): void
    {
        $variant = ProductVariant::with('product')->find($variantId);

        if (! $variant || ! $variant->product || ! $variant->product->is_active) {
            throw ValidationException::withMessages([
                'product_variant_id' => 'Selected product is unavailable.',
            ]);
        }

        if (! $variant->is_available || $variant->stock <= 0) {
            throw ValidationException::withMessages([
                'product_variant_id' => "Size {$variant->size_label} is out of stock.",
            ]);
        }

        $raw = $request->session()->get(self::SESSION_KEY, []);
        $key = (string) $variant->id;
        $currentQty = (int) ($raw[$key]['quantity'] ?? 0);
        $newQty = $currentQty + $quantity;

        if ($newQty > $variant->stock) {
            throw ValidationException::withMessages([
                'quantity' => "Only {$variant->stock} left in stock for size {$variant->size_label}.",
            ]);
        }

        $raw[$key] = [
            'variant_id' => $variant->id,
            'quantity' => $newQty,
        ];

        $request->session()->put(self::SESSION_KEY, $raw);
    }

    /**
     * @param  array<int|string, int|string>  $variantOverrides
     */
    public function addLook(Request $request, Look $look, array $variantOverrides = []): int
    {
        $look->loadMissing(['items.product.variants', 'items.defaultVariant']);

        $added = 0;
        foreach ($look->items as $lookItem) {
            $product = $lookItem->product;
            if (! $product || ! $product->is_active) {
                continue;
            }

            $overrideId = $variantOverrides[$product->id] ?? $variantOverrides[(string) $product->id] ?? null;

            $variant = null;
            if ($overrideId) {
                $variant = $product->variants->firstWhere('id', (int) $overrideId);
            }

            if (! $variant && $lookItem->defaultVariant && $lookItem->defaultVariant->stock > 0 && $lookItem->defaultVariant->is_available) {
                $variant = $lookItem->defaultVariant;
            }

            if (! $variant || ! $variant->is_available || $variant->stock <= 0) {
                $variant = $product->variants->first(fn (ProductVariant $v) => $v->is_available && $v->stock > 0);
            }

            if ($variant) {
                $this->addItem($request, $variant->id, 1);
                $added++;
            }
        }

        if ($added === 0) {
            throw ValidationException::withMessages([
                'look' => 'No in-stock pieces are currently available for this look.',
            ]);
        }

        return $added;
    }

    public function updateItem(Request $request, string $key, ?int $quantity = null, ?int $newVariantId = null): void
    {
        $raw = $request->session()->get(self::SESSION_KEY, []);

        if (! isset($raw[$key])) {
            throw ValidationException::withMessages([
                'key' => 'Item not found in bag.',
            ]);
        }

        $currentQty = (int) ($raw[$key]['quantity'] ?? 1);
        $targetQty = $quantity !== null ? $quantity : $currentQty;

        if ($targetQty <= 0) {
            unset($raw[$key]);
            $request->session()->put(self::SESSION_KEY, $raw);

            return;
        }

        $targetVariantId = $newVariantId !== null ? $newVariantId : (int) $key;
        $targetVariant = ProductVariant::with('product')->find($targetVariantId);

        if (! $targetVariant || ! $targetVariant->product || ! $targetVariant->product->is_active || ! $targetVariant->is_available || $targetVariant->stock <= 0) {
            throw ValidationException::withMessages([
                'product_variant_id' => 'Selected size is currently out of stock.',
            ]);
        }

        if ((string) $targetVariantId !== $key) {
            $existingTargetQty = (int) ($raw[(string) $targetVariantId]['quantity'] ?? 0);
            $mergedQty = $existingTargetQty + $targetQty;

            if ($mergedQty > $targetVariant->stock) {
                throw ValidationException::withMessages([
                    'quantity' => "Only {$targetVariant->stock} left in stock for size {$targetVariant->size_label}.",
                ]);
            }

            unset($raw[$key]);
            $raw[(string) $targetVariantId] = [
                'variant_id' => $targetVariantId,
                'quantity' => $mergedQty,
            ];
        } else {
            if ($targetQty > $targetVariant->stock) {
                throw ValidationException::withMessages([
                    'quantity' => "Only {$targetVariant->stock} left in stock for size {$targetVariant->size_label}.",
                ]);
            }

            $raw[$key]['quantity'] = $targetQty;
        }

        $request->session()->put(self::SESSION_KEY, $raw);
    }

    public function removeItem(Request $request, string $key): void
    {
        $raw = $request->session()->get(self::SESSION_KEY, []);
        unset($raw[$key]);
        $request->session()->put(self::SESSION_KEY, $raw);
    }

    public function clear(Request $request): void
    {
        $request->session()->forget(self::SESSION_KEY);
    }
}
