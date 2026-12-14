<?php

namespace App\Http\Controllers;

use App\Models\ProductVariant;
use App\Services\BagService;
use App\Services\RajaOngkirService;
use App\Services\RajaOngkirSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class ShippingController extends Controller
{
    public function __construct(
        private readonly RajaOngkirService $rajaOngkirService,
        private readonly RajaOngkirSettingsService $rajaOngkirSettingsService,
        private readonly BagService $bagService,
    ) {}

    public function destinations(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['required', 'string', 'min:3', 'max:120'],
            'api_key' => ['nullable', 'string', 'max:255'],
        ]);

        $apiKeyOverride = null;
        if ($request->user()?->isAdmin() && ! empty($validated['api_key'])) {
            $apiKeyOverride = (string) $validated['api_key'];
        }

        try {
            $results = $this->rajaOngkirService->searchDestination(
                (string) $validated['search'],
                $apiKeyOverride,
            );

            return response()->json([
                'data' => $results,
            ]);
        } catch (Throwable $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
                'data' => [],
            ], 422);
        }
    }

    public function cost(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'destination_id' => ['required', 'string', 'max:64'],
            'weight' => ['nullable', 'integer', 'min:1'],
        ]);

        $settings = $this->rajaOngkirSettingsService->getStoredSettings();
        $defaultWeight = max(1, (int) $settings['default_product_weight']);

        $bag = $this->bagService->getBag($request);
        $totalWeight = 0;

        $variantIds = collect($bag['items'] ?? [])
            ->pluck('product_variant_id')
            ->filter()
            ->map(static fn ($id) => (int) $id)
            ->values()
            ->all();

        $variants = count($variantIds) > 0
            ? ProductVariant::query()->with('product:id,weight')->whereIn('id', $variantIds)->get()->keyBy('id')
            : collect();

        foreach ($bag['items'] ?? [] as $item) {
            $variant = $variants->get((int) ($item['product_variant_id'] ?? 0));
            $itemWeight = (int) ($variant?->product?->weight ?: $defaultWeight);
            $quantity = max(1, (int) ($item['quantity'] ?? 1));
            $totalWeight += $itemWeight * $quantity;
        }

        if ($totalWeight <= 0) {
            $totalWeight = max(1, (int) ($validated['weight'] ?? $defaultWeight));
        }

        try {
            $costs = $this->rajaOngkirService->calculateCost(
                (string) $validated['destination_id'],
                $totalWeight,
            );

            return response()->json([
                'weight' => $totalWeight,
                'data' => $costs,
            ]);
        } catch (Throwable $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
                'weight' => $totalWeight,
                'data' => [],
            ], 422);
        }
    }
}
