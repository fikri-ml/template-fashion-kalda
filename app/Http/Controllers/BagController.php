<?php

namespace App\Http\Controllers;

use App\Models\Look;
use App\Services\BagService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class BagController extends Controller
{
    public function __construct(private readonly BagService $bagService)
    {
    }

    public function store(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'product_variant_id' => ['required', 'integer', 'exists:product_variants,id'],
            'quantity' => ['nullable', 'integer', 'min:1', 'max:20'],
        ]);

        $this->bagService->addItem(
            $request,
            (int) $validated['product_variant_id'],
            (int) ($validated['quantity'] ?? 1)
        );

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['bag' => $this->bagService->getBag($request)]);
        }

        return back()->with('success', 'Added to bag.');
    }

    public function storeLook(Request $request, Look $look): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'variants' => ['nullable', 'array'],
            'variants.*' => ['integer', 'exists:product_variants,id'],
        ]);

        $added = $this->bagService->addLook($request, $look, $validated['variants'] ?? []);

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['bag' => $this->bagService->getBag($request)]);
        }

        return back()->with('success', "Added {$added} pieces from Look {$look->code} to bag.");
    }

    public function update(Request $request, string $key): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'quantity' => ['nullable', 'integer', 'min:0', 'max:20'],
            'product_variant_id' => ['nullable', 'integer', 'exists:product_variants,id'],
        ]);

        $this->bagService->updateItem(
            $request,
            $key,
            array_key_exists('quantity', $validated) ? (int) $validated['quantity'] : null,
            array_key_exists('product_variant_id', $validated) ? (int) $validated['product_variant_id'] : null
        );

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['bag' => $this->bagService->getBag($request)]);
        }

        return back();
    }

    public function destroy(Request $request, string $key): RedirectResponse|JsonResponse
    {
        $this->bagService->removeItem($request, $key);

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['bag' => $this->bagService->getBag($request)]);
        }

        return back();
    }
}
