<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminProductController extends Controller
{
    public function index(): Response
    {
        $products = Product::query()
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->with(['variants' => fn ($q) => $q->orderBy('id')])
            ->get();

        return Inertia::render('Admin/Products', [
            'products' => $products,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateProduct($request);

        DB::transaction(function () use ($validated): void {
            $product = Product::create([
                'sku' => $validated['sku'],
                'name' => $validated['name'],
                'slug' => $validated['slug'] ?: Str::slug($validated['name']),
                'category' => $validated['category'],
                'eyebrow' => $validated['eyebrow'],
                'description' => $validated['description'] ?? null,
                'price_idr' => $validated['price_idr'],
                'primary_image' => $validated['primary_image'],
                'gallery_images' => $validated['gallery_images'] ?: [$validated['primary_image']],
                'is_featured_sneaker' => (bool) ($validated['is_featured_sneaker'] ?? false),
                'is_active' => (bool) ($validated['is_active'] ?? true),
                'sort_order' => (int) ($validated['sort_order'] ?? 0),
            ]);

            $this->syncVariants($product, $validated['variants']);
        });

        return back()->with('success', 'Product created.');
    }

    public function update(Request $request, Product $product): RedirectResponse
    {
        $validated = $this->validateProduct($request, $product->id);

        DB::transaction(function () use ($product, $validated): void {
            $product->update([
                'sku' => $validated['sku'],
                'name' => $validated['name'],
                'slug' => $validated['slug'] ?: Str::slug($validated['name']),
                'category' => $validated['category'],
                'eyebrow' => $validated['eyebrow'],
                'description' => $validated['description'] ?? null,
                'price_idr' => $validated['price_idr'],
                'primary_image' => $validated['primary_image'],
                'gallery_images' => $validated['gallery_images'] ?: [$validated['primary_image']],
                'is_featured_sneaker' => (bool) ($validated['is_featured_sneaker'] ?? false),
                'is_active' => (bool) ($validated['is_active'] ?? true),
                'sort_order' => (int) ($validated['sort_order'] ?? 0),
            ]);

            $this->syncVariants($product, $validated['variants']);
        });

        return back()->with('success', "Product {$product->name} updated.");
    }

    public function destroy(Product $product): RedirectResponse
    {
        $product->delete();

        return back()->with('success', 'Product deleted.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validateProduct(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'sku' => ['required', 'string', 'max:64', Rule::unique('products', 'sku')->ignore($ignoreId)],
            'name' => ['required', 'string', 'max:160'],
            'slug' => ['nullable', 'string', 'max:180', Rule::unique('products', 'slug')->ignore($ignoreId)],
            'category' => ['required', 'string', Rule::in(['footwear', 'tops', 'outerwear', 'bottoms', 'accessories'])],
            'eyebrow' => ['required', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:2000'],
            'price_idr' => ['required', 'integer', 'min:1000'],
            'primary_image' => ['required', 'string', 'max:255'],
            'gallery_images' => ['nullable', 'array'],
            'gallery_images.*' => ['string', 'max:255'],
            'is_featured_sneaker' => ['boolean'],
            'is_active' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'variants' => ['required', 'array', 'min:1'],
            'variants.*.id' => ['nullable', 'integer'],
            'variants.*.size_label' => ['required', 'string', 'max:16'],
            'variants.*.stock' => ['required', 'integer', 'min:0'],
            'variants.*.is_available' => ['boolean'],
        ]);
    }

    /**
     * @param  array<int, array<string, mixed>>  $variants
     */
    private function syncVariants(Product $product, array $variants): void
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
                    'is_available' => (bool) ($variantData['is_available'] ?? true),
                ]
            );
            $keptIds[] = $variant->id;
        }

        $product->variants()->whereNotIn('id', $keptIds)->delete();
    }
}
