<?php

namespace Tests\Feature;

use App\Models\Look;
use App\Models\Member;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class StorefrontAndBagTest extends TestCase
{
    use RefreshDatabase;

    public function test_storefront_renders_six_looks_and_seven_featured_sneakers(): void
    {
        $this->seed();

        $response = $this->get('/');

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Home')
            ->has('looks', 6)
            ->has('featuredSneakers', 7)
            ->has('bag', fn (Assert $bag) => $bag
                ->where('count', 0)
                ->where('subtotal_idr', 0)
                ->has('items', 0)
            )
        );
    }

    public function test_bag_add_item_rejects_out_of_stock_and_accepts_in_stock(): void
    {
        $this->seed();
        $member = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($member, 'member');

        $outOfStock = ProductVariant::where('stock', 0)->firstOrFail();

        $this->post('/bag/items', [
            'product_variant_id' => $outOfStock->id,
            'quantity' => 1,
        ])->assertSessionHasErrors('product_variant_id');

        $sneaker = Product::where('is_featured_sneaker', true)->firstOrFail();
        $inStock = $sneaker->variants()->where('stock', '>', 0)->firstOrFail();

        $this->post('/bag/items', [
            'product_variant_id' => $inStock->id,
            'quantity' => 2,
        ])->assertRedirect();

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('bag.count', 2)
            ->where('bag.subtotal_idr', $inStock->effectivePriceIdr() * 2)
            ->has('bag.items', 1)
        );
    }

    public function test_bag_add_look_adds_all_pieces_of_look(): void
    {
        $this->seed();
        $member = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($member, 'member');

        $look = Look::with('items')->where('code', '01')->firstOrFail();
        $expectedCount = $look->items->count();

        $this->post("/bag/look/{$look->id}")->assertRedirect();

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('bag.count', $expectedCount)
            ->has('bag.items', $expectedCount)
        );
    }

    public function test_bag_update_quantity_swap_size_and_remove_item(): void
    {
        $this->seed();
        $member = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($member, 'member');

        $sneaker = Product::where('is_featured_sneaker', true)->firstOrFail();
        $variants = $sneaker->variants()->where('stock', '>', 1)->take(2)->get();
        $this->assertCount(2, $variants);

        $firstVariant = $variants[0];
        $secondVariant = $variants[1];

        $this->post('/bag/items', [
            'product_variant_id' => $firstVariant->id,
            'quantity' => 1,
        ])->assertRedirect();

        // Update quantity to 2
        $this->patch("/bag/items/{$firstVariant->id}", [
            'quantity' => 2,
        ])->assertRedirect();

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('bag.count', 2)
            ->where('bag.items.0.size_label', $firstVariant->size_label)
        );

        // Swap size to secondVariant
        $this->patch("/bag/items/{$firstVariant->id}", [
            'product_variant_id' => $secondVariant->id,
        ])->assertRedirect();

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('bag.count', 2)
            ->where('bag.items.0.product_variant_id', $secondVariant->id)
            ->where('bag.items.0.size_label', $secondVariant->size_label)
        );

        // Remove item
        $this->delete("/bag/items/{$secondVariant->id}")->assertRedirect();

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('bag.count', 0)
            ->has('bag.items', 0)
        );
    }

    public function test_bag_size_change_merges_quantity_when_target_size_already_exists(): void
    {
        $this->seed();
        $member = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($member, 'member');

        $sneaker = Product::where('is_featured_sneaker', true)->firstOrFail();
        $variants = $sneaker->variants()->where('stock', '>=', 3)->take(2)->get();
        $this->assertCount(2, $variants);

        $targetVariant = $variants[0];
        $sourceVariant = $variants[1];

        $this->post('/bag/items', [
            'product_variant_id' => $targetVariant->id,
            'quantity' => 2,
        ])->assertRedirect();

        $this->post('/bag/items', [
            'product_variant_id' => $sourceVariant->id,
            'quantity' => 1,
        ])->assertRedirect();

        $this->patch("/bag/items/{$sourceVariant->id}", [
            'product_variant_id' => $targetVariant->id,
        ])->assertRedirect();

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('bag.count', 3)
            ->has('bag.items', 1)
            ->where('bag.items.0.product_variant_id', $targetVariant->id)
            ->where('bag.items.0.size_label', $targetVariant->size_label)
            ->where('bag.items.0.quantity', 3)
        );
    }
}
