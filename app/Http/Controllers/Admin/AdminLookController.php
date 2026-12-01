<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Look;
use App\Models\LookItem;
use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminLookController extends Controller
{
    public function index(): Response
    {
        $looks = Look::query()
            ->orderBy('sort_order')
            ->orderBy('code')
            ->with([
                'items' => fn ($q) => $q->orderBy('sort_order'),
                'items.product.variants',
                'items.defaultVariant',
            ])
            ->get();

        $products = Product::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->with('variants')
            ->get();

        return Inertia::render('Admin/Looks', [
            'looks' => $looks,
            'products' => $products,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateLook($request);

        DB::transaction(function () use ($validated): void {
            $look = Look::create([
                'code' => $validated['code'],
                'title' => $validated['title'],
                'slug' => $validated['slug'] ?: Str::slug($validated['title']),
                'subtitle' => $validated['subtitle'] ?? null,
                'hero_image' => $validated['hero_image'],
                'is_active' => (bool) ($validated['is_active'] ?? true),
                'sort_order' => (int) ($validated['sort_order'] ?? 0),
            ]);

            $this->syncLookItems($look, $validated['items'] ?? []);
        });

        return back()->with('success', 'Look created.');
    }

    public function update(Request $request, Look $look): RedirectResponse
    {
        $validated = $this->validateLook($request, $look->id);

        DB::transaction(function () use ($look, $validated): void {
            $look->update([
                'code' => $validated['code'],
                'title' => $validated['title'],
                'slug' => $validated['slug'] ?: Str::slug($validated['title']),
                'subtitle' => $validated['subtitle'] ?? null,
                'hero_image' => $validated['hero_image'],
                'is_active' => (bool) ($validated['is_active'] ?? true),
                'sort_order' => (int) ($validated['sort_order'] ?? 0),
            ]);

            $this->syncLookItems($look, $validated['items'] ?? []);
        });

        return back()->with('success', "Look {$look->code} updated.");
    }

    public function destroy(Look $look): RedirectResponse
    {
        $look->delete();

        return back()->with('success', 'Look deleted.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validateLook(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'code' => ['required', 'string', 'max:8', Rule::unique('looks', 'code')->ignore($ignoreId)],
            'title' => ['required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:140', Rule::unique('looks', 'slug')->ignore($ignoreId)],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'hero_image' => ['required', 'string', 'max:255'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'items' => ['nullable', 'array'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.default_variant_id' => ['nullable', 'integer', 'exists:product_variants,id'],
            'items.*.pin_x' => ['required', 'numeric', 'min:0', 'max:100'],
            'items.*.pin_y' => ['required', 'numeric', 'min:0', 'max:100'],
            'items.*.sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
    }

    /**
     * @param  array<int, array<string, mixed>>  $items
     */
    private function syncLookItems(Look $look, array $items): void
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
                    'default_variant_id' => $itemData['default_variant_id'] ?: null,
                    'pin_x' => (float) $itemData['pin_x'],
                    'pin_y' => (float) $itemData['pin_y'],
                    'sort_order' => (int) ($itemData['sort_order'] ?? ($idx + 1)),
                ]
            );
        }

        $look->items()->whereNotIn('product_id', $keptProductIds)->delete();
    }
}
