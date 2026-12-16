<?php

namespace Tests\Feature;

use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductDetailPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_active_footwear_and_apparel_products_render_detail_page(): void
    {
        $this->seed();

        $footwear = Product::query()
            ->where('is_active', true)
            ->where('category', 'footwear')
            ->firstOrFail();

        $this->get("/products/{$footwear->slug}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('ProductDetail')
                ->where('product.id', $footwear->id)
                ->where('product.slug', $footwear->slug)
                ->has('product.variants')
                ->has('relatedProducts')
            );

        $apparel = Product::query()
            ->where('is_active', true)
            ->where('category', '!=', 'footwear')
            ->firstOrFail();

        $this->get("/products/{$apparel->slug}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('ProductDetail')
                ->where('product.id', $apparel->id)
                ->where('product.slug', $apparel->slug)
                ->has('product.variants')
            );
    }

    public function test_inactive_or_missing_product_slug_returns_404(): void
    {
        $this->seed();

        $product = Product::query()->firstOrFail();
        $product->update(['is_active' => false]);

        $this->get("/products/{$product->slug}")->assertNotFound();
        $this->get('/products/non-existent-slug-999')->assertNotFound();
    }
}
