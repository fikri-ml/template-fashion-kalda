<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureAdmin;
use App\Models\Look;
use App\Models\LookItem;
use App\Models\Member;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class KaldaFoundationTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_page_renders_successfully(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
    }

    public function test_seeder_populates_catalog_looks_and_local_assets(): void
    {
        $this->seed();
        $this->seed(); // verify idempotency

        $this->assertSame(1, User::count());
        $this->assertSame(1, Member::count());
        $this->assertSame(19, Product::count());
        $this->assertSame(7, Product::where('is_featured_sneaker', true)->count());
        $this->assertSame(6, Look::count());
        $this->assertGreaterThanOrEqual(18, LookItem::count());
        $this->assertGreaterThan(0, ProductVariant::where('stock', 0)->count());

        $looks = Look::with(['items.product.variants', 'items.defaultVariant'])->get();
        foreach ($looks as $look) {
            $this->assertFileExists(public_path(ltrim($look->hero_image, '/')));
            $this->assertGreaterThanOrEqual(3, $look->items->count());

            foreach ($look->items as $item) {
                $this->assertNotNull($item->product);
                $this->assertNotNull($item->defaultVariant);
            }
        }

        foreach (Product::all() as $product) {
            $this->assertFileExists(public_path(ltrim($product->primary_image, '/')));
            foreach ($product->gallery_images as $imagePath) {
                $this->assertFileExists(public_path(ltrim($imagePath, '/')));
            }
        }
    }

    public function test_ensure_admin_middleware_protects_routes(): void
    {
        $this->seed();

        Route::middleware(['web', 'admin'])->get('/_test-admin-only', fn () => 'ok');

        // Guest redirected to /admin/login
        $this->get('/_test-admin-only')->assertRedirect('/admin/login');

        // Customer receives 403
        $customer = User::factory()->create(['role' => 'customer']);
        $this->actingAs($customer)->get('/_test-admin-only')->assertStatus(403);

        // Admin passes
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $this->actingAs($admin)->get('/_test-admin-only')->assertStatus(200)->assertSee('ok');

        $this->assertTrue(class_exists(EnsureAdmin::class));
    }
}
