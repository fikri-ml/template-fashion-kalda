<?php

namespace App\Services;

use App\Models\Look;
use App\Models\Member;
use App\Models\ProductVariant;
use App\Repositories\BagRepository;
use App\Repositories\ProductRepository;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BagService
{
    private const SESSION_KEY = 'kalda_bag_items';

    public function __construct(
        private readonly BagRepository $bagRepository,
        private readonly ProductRepository $productRepository,
    ) {}

    /**
     * Hydrate the current bag from MySQL (persistent for authenticated users, session-backed for guests).
     *
     * @return array{items: array<int, array<string, mixed>>, count: int, subtotal_idr: int}
     */
    public function getBag(Request $request): array
    {
        $user = $request->user('member');

        if ($user !== null) {
            $this->mergeSessionToUser($request, $user);

            return $this->getAuthenticatedBag($user);
        }

        return $this->getGuestBag($request);
    }

    public function addItem(Request $request, int $variantId, int $quantity = 1): void
    {
        $variant = $this->productRepository->findVariantWithProduct($variantId);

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

        $user = $request->user('member');

        if ($user !== null) {
            $this->mergeSessionToUser($request, $user);

            $existing = $this->bagRepository->findUserItem($user->id, $variant->id);
            $currentQty = $existing ? $existing->quantity : 0;
            $newQty = $currentQty + $quantity;

            if ($newQty > $variant->stock) {
                throw ValidationException::withMessages([
                    'quantity' => "Only {$variant->stock} left in stock for size {$variant->size_label}.",
                ]);
            }

            $this->bagRepository->upsertItem($user->id, $variant->id, $newQty);

            return;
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
                $variant = $product->variants->first(fn (ProductVariant $v): bool => $v->is_available && $v->stock > 0);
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
        $user = $request->user('member');

        if ($user !== null) {
            $this->mergeSessionToUser($request, $user);
            $this->updateAuthenticatedItem($user, (int) $key, $quantity, $newVariantId);

            return;
        }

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
        $targetVariant = $this->productRepository->findVariantWithProduct($targetVariantId);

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
        $user = $request->user('member');

        if ($user !== null) {
            $this->mergeSessionToUser($request, $user);
            $this->bagRepository->removeItem($user->id, (int) $key);

            return;
        }

        $raw = $request->session()->get(self::SESSION_KEY, []);
        unset($raw[$key]);
        $request->session()->put(self::SESSION_KEY, $raw);
    }

    public function clear(Request $request): void
    {
        $user = $request->user('member');

        if ($user !== null) {
            $this->bagRepository->clearForUser($user->id);
        }

        $request->session()->forget(self::SESSION_KEY);
    }

    /**
     * Merge any guest session bag items into the authenticated user's persistent MySQL bag.
     */
    public function mergeSessionToUser(Request $request, Member $user): void
    {
        if (! $request->hasSession()) {
            return;
        }

        $raw = $request->session()->get(self::SESSION_KEY, []);
        if (! is_array($raw) || $raw === []) {
            return;
        }

        $variantIds = array_map('intval', array_keys($raw));
        $variants = $this->productRepository->findVariantsByIds($variantIds);

        DB::transaction(function () use ($user, $raw, $variants): void {
            foreach ($raw as $key => $entry) {
                $variantId = (int) $key;
                $guestQty = max(1, (int) ($entry['quantity'] ?? 1));
                $variant = $variants->get($variantId);

                if (! $variant || ! $variant->product || ! $variant->product->is_active || ! $variant->is_available || $variant->stock <= 0) {
                    continue;
                }

                $existing = $this->bagRepository->findUserItem($user->id, $variantId);
                $existingQty = $existing ? $existing->quantity : 0;
                $mergedQty = min($existingQty + $guestQty, $variant->stock);

                if ($mergedQty > 0) {
                    $this->bagRepository->upsertItem($user->id, $variantId, $mergedQty);
                }
            }
        });

        $request->session()->forget(self::SESSION_KEY);
    }

    /**
     * @return array{items: array<int, array<string, mixed>>, count: int, subtotal_idr: int}
     */
    private function getAuthenticatedBag(Member $user): array
    {
        $bagItems = $this->bagRepository->getForUser($user->id);

        if ($bagItems->isEmpty()) {
            return [
                'items' => [],
                'count' => 0,
                'subtotal_idr' => 0,
            ];
        }

        $cleanedMap = [];
        $needsSync = false;
        $items = [];
        $count = 0;
        $subtotal = 0;

        foreach ($bagItems as $bagItem) {
            $variant = $bagItem->variant;
            if (! $variant || ! $variant->product || ! $variant->product->is_active || ! $variant->is_available || $variant->stock <= 0) {
                $needsSync = true;

                continue;
            }

            $clampedQty = min(max(1, $bagItem->quantity), $variant->stock);
            if ($clampedQty !== $bagItem->quantity) {
                $needsSync = true;
            }

            $cleanedMap[$variant->id] = $clampedQty;

            $line = $this->formatBagLine($variant, $clampedQty);
            $items[] = $line;
            $count += $clampedQty;
            $subtotal += $line['line_total_idr'];
        }

        if ($needsSync) {
            $this->bagRepository->syncCleanedItems($user->id, $cleanedMap);
        }

        return [
            'items' => $items,
            'count' => $count,
            'subtotal_idr' => $subtotal,
        ];
    }

    /**
     * @return array{items: array<int, array<string, mixed>>, count: int, subtotal_idr: int}
     */
    private function getGuestBag(Request $request): array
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
        $variants = $this->productRepository->findVariantsByIds($variantIds);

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

            $cleanedSession[(string) $variantId] = [
                'variant_id' => $variantId,
                'quantity' => $clampedQty,
            ];

            $line = $this->formatBagLine($variant, $clampedQty);
            $items[] = $line;
            $count += $clampedQty;
            $subtotal += $line['line_total_idr'];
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

    private function updateAuthenticatedItem(Member $user, int $currentVariantId, ?int $quantity, ?int $newVariantId): void
    {
        $existing = $this->bagRepository->findUserItem($user->id, $currentVariantId);

        if ($existing === null) {
            throw ValidationException::withMessages([
                'key' => 'Item not found in bag.',
            ]);
        }

        $targetQty = $quantity !== null ? $quantity : $existing->quantity;

        if ($targetQty <= 0) {
            $this->bagRepository->removeItem($user->id, $currentVariantId);

            return;
        }

        $targetVariantId = $newVariantId !== null ? $newVariantId : $currentVariantId;
        $targetVariant = $this->productRepository->findVariantWithProduct($targetVariantId);

        if (! $targetVariant || ! $targetVariant->product || ! $targetVariant->product->is_active || ! $targetVariant->is_available || $targetVariant->stock <= 0) {
            throw ValidationException::withMessages([
                'product_variant_id' => 'Selected size is currently out of stock.',
            ]);
        }

        if ($targetVariantId !== $currentVariantId) {
            $existingTarget = $this->bagRepository->findUserItem($user->id, $targetVariantId);
            $mergedQty = ($existingTarget ? $existingTarget->quantity : 0) + $targetQty;

            if ($mergedQty > $targetVariant->stock) {
                throw ValidationException::withMessages([
                    'quantity' => "Only {$targetVariant->stock} left in stock for size {$targetVariant->size_label}.",
                ]);
            }

            DB::transaction(function () use ($user, $currentVariantId, $targetVariantId, $mergedQty): void {
                $this->bagRepository->removeItem($user->id, $currentVariantId);
                $this->bagRepository->upsertItem($user->id, $targetVariantId, $mergedQty);
            });

            return;
        }

        if ($targetQty > $targetVariant->stock) {
            throw ValidationException::withMessages([
                'quantity' => "Only {$targetVariant->stock} left in stock for size {$targetVariant->size_label}.",
            ]);
        }

        $this->bagRepository->upsertItem($user->id, $currentVariantId, $targetQty);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatBagLine(ProductVariant $variant, int $quantity): array
    {
        $unitPrice = $variant->effectivePriceIdr();

        return [
            'key' => (string) $variant->id,
            'product_id' => $variant->product->id,
            'product_variant_id' => $variant->id,
            'sku' => $variant->product->sku,
            'name' => $variant->product->name,
            'eyebrow' => $variant->product->eyebrow,
            'size_label' => $variant->size_label,
            'unit_price_idr' => $unitPrice,
            'quantity' => $quantity,
            'line_total_idr' => $unitPrice * $quantity,
            'stock' => $variant->stock,
            'image' => $variant->product->primary_image,
            'available_variants' => $variant->product->variants->map(fn (ProductVariant $v): array => [
                'id' => $v->id,
                'size_label' => $v->size_label,
                'stock' => $v->stock,
                'is_available' => $v->is_available && $v->stock > 0,
            ])->values()->all(),
        ];
    }
}
