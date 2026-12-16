<?php

namespace Tests\Feature;

use App\Models\Banner;
use App\Models\CmsPage;
use App\Models\CmsSection;
use App\Models\Look;
use App\Models\MediaAsset;
use App\Models\Member;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminCmsAndPaginationTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_cms_routes_require_admin_role(): void
    {
        $this->seed();

        $this->get('/admin/settings')->assertRedirect('/admin/login');
        $this->get('/admin/banners')->assertRedirect('/admin/login');
        $this->get('/admin/pages')->assertRedirect('/admin/login');
        $this->get('/admin/media')->assertRedirect('/admin/login');

        $customer = User::factory()->create(['role' => 'customer']);
        $this->actingAs($customer)->get('/admin/settings')->assertStatus(403);
        $this->actingAs($customer)->get('/admin/banners')->assertStatus(403);
        $this->actingAs($customer)->get('/admin/pages')->assertStatus(403);
        $this->actingAs($customer)->get('/admin/media')->assertStatus(403);
    }

    public function test_admin_can_update_site_settings_and_dynamic_checkout_options(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)->put('/admin/settings', [
            'brand' => [
                'name' => 'KALDA ARCHIVE',
                'tagline' => 'Curated Studio Releases',
                'about_eyebrow' => 'TENTANG STUDIO',
                'about_heading' => 'Tentang KALDA Archive',
                'about_body' => 'KALDA Archive adalah ruang kurasi sepatu kontemporer di Jakarta.',
                'about_secondary_body' => 'Setiap rilisan melewati proses autentikasi dan pengarsipan studio.',
            ],
            'contact' => [
                'whatsapp_number' => '6281122334455',
                'email' => 'concierge@kalda.id',
            ],
            'shipping_options' => [
                ['code' => 'instant', 'label' => 'Instant Studio Courier', 'cost_idr' => 55000, 'is_active' => true, 'sort_order' => 1],
            ],
            'payment_options' => [
                ['code' => 'qris', 'label' => 'QRIS Instant', 'hint' => 'Scan QR', 'is_active' => true, 'sort_order' => 1],
            ],
        ])->assertRedirect();

        $this->get('/')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->where('siteSettings.brand.name', 'KALDA ARCHIVE')
                ->where('siteSettings.brand.about_eyebrow', 'TENTANG STUDIO')
                ->where('siteSettings.brand.about_heading', 'Tentang KALDA Archive')
                ->where('siteSettings.brand.about_body', 'KALDA Archive adalah ruang kurasi sepatu kontemporer di Jakarta.')
                ->where('siteSettings.brand.about_secondary_body', 'Setiap rilisan melewati proses autentikasi dan pengarsipan studio.')
                ->where('siteSettings.contact.email', 'concierge@kalda.id')
            );

        $member = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($member, 'member')->get('/checkout')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->has('shippingOptions', 1)
                ->where('shippingOptions.0.code', 'instant')
                ->where('shippingOptions.0.cost_idr', 55000)
                ->has('paymentOptions', 2)
                ->where('paymentOptions.0.code', 'midtrans')
                ->where('paymentOptions.1.code', 'cod')
            );
    }

    public function test_admin_can_upload_choose_and_remove_brand_logo(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $this->actingAs($admin);

        $payload = fn (array $logo = []): array => [
            'brand' => ['name' => 'KALDA'],
            'contact' => ['whatsapp_number' => '6281200000000', 'email' => 'studio@kalda-archive.id'],
            'shipping_options' => [
                ['code' => 'regular', 'label' => 'Regular Delivery', 'cost_idr' => 15000, 'is_active' => true],
            ],
            'payment_options' => [
                ['code' => 'va_bca', 'label' => 'BCA Virtual Account', 'is_active' => true],
            ],
            ...$logo,
        ];

        $this->get('/')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page->where('siteSettings.brand_logo', ''));

        // Upload a logo file from the settings dashboard.
        $this->put('/admin/settings', [
            ...$payload(),
            'brand_logo_file' => UploadedFile::fake()->image('brand-logo.png', 128, 128),
        ])->assertRedirect();

        $uploadedLogo = SiteSetting::where('key', 'brand_logo')->firstOrFail()->value;

        $this->assertStringEndsWith('.png', $uploadedLogo);
        $this->assertFileExists(public_path(ltrim($uploadedLogo, '/')));
        $this->assertDatabaseHas('media_assets', ['path' => $uploadedLogo, 'alt_text' => 'Brand logo']);

        $this->get('/')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page->where('siteSettings.brand_logo', $uploadedLogo));

        // Pick an existing Media Library asset instead of uploading a new file.
        $libraryResponse = $this->postJson('/admin/media', [
            'file' => UploadedFile::fake()->image('library-logo.png', 96, 96),
            'folder' => 'general',
        ])->assertStatus(201);

        $libraryPath = $libraryResponse->json('asset.path');

        $this->put('/admin/settings', [
            ...$payload(),
            'brand_logo' => $libraryPath,
        ])->assertRedirect();

        $this->assertSame($libraryPath, SiteSetting::where('key', 'brand_logo')->firstOrFail()->value);
        $this->assertFileDoesNotExist(public_path(ltrim($uploadedLogo, '/')));
        $this->assertNull(MediaAsset::where('path', $uploadedLogo)->first());

        // Clearing the logo restores the initials fallback on the storefront.
        $this->put('/admin/settings', [
            ...$payload(),
            'brand_logo' => '',
        ])->assertRedirect();

        $this->assertSame('', SiteSetting::where('key', 'brand_logo')->firstOrFail()->value);
        $this->assertNull(MediaAsset::where('path', $libraryPath)->first());
        $this->get('/')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page->where('siteSettings.brand_logo', ''));
    }

    public function test_admin_can_manage_banners_pages_sections_and_media_library(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $this->actingAs($admin);

        // Banner CRUD
        $this->post('/admin/banners', [
            'title' => 'Archive Flash Notice',
            'message' => 'Weekend dispatch active',
            'placement' => 'announcement_bar',
            'bg_tone' => 'ink',
            'is_active' => true,
            'sort_order' => 0,
        ])->assertRedirect();

        $banner = Banner::where('title', 'Archive Flash Notice')->firstOrFail();

        $this->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->has('announcements')
            );

        $this->put("/admin/banners/{$banner->id}", [
            'title' => 'Archive Flash Updated',
            'placement' => 'announcement_bar',
            'bg_tone' => 'olive',
            'is_active' => true,
            'sort_order' => 0,
        ])->assertRedirect();

        $this->assertSame('Archive Flash Updated', $banner->fresh()->title);

        $this->delete("/admin/banners/{$banner->id}")->assertRedirect();
        $this->assertNull(Banner::find($banner->id));

        // CMS Page & Section CRUD
        $this->post('/admin/pages', [
            'title' => 'Care Guide',
            'slug' => 'care-guide',
            'is_published' => true,
            'sort_order' => 2,
        ])->assertRedirect();

        $page = CmsPage::where('slug', 'care-guide')->firstOrFail();

        $this->post("/admin/pages/{$page->id}/sections", [
            'section_key' => 'suede_care',
            'type' => 'editorial_text',
            'title' => 'Suede Care',
            'body' => 'Brush gently with a soft crepe brush.',
            'is_active' => true,
            'sort_order' => 1,
        ])->assertRedirect();

        $section = CmsSection::where('section_key', 'suede_care')->firstOrFail();

        // Media upload & JSON picker & delete
        $file = UploadedFile::fake()->image('look-banner.png', 300, 300);
        $jsonResp = $this->postJson('/admin/media', [
            'file' => $file,
            'folder' => 'cms',
            'alt_text' => 'Care guide visual',
        ]);
        $jsonResp->assertStatus(201)->assertJsonPath('asset.folder', 'cms');

        $assetId = $jsonResp->json('asset.id');
        $assetPath = $jsonResp->json('asset.path');

        $this->getJson('/admin/media?folder=cms')
            ->assertStatus(200)
            ->assertJsonFragment(['id' => $assetId]);

        $this->patch("/admin/media/{$assetId}", [
            'alt_text' => 'Updated alt text',
            'folder' => 'cms',
        ])->assertRedirect();

        $this->assertSame('Updated alt text', MediaAsset::findOrFail($assetId)->alt_text);

        // Attach to section -> deletion must be blocked
        $this->put("/admin/sections/{$section->id}", [
            'section_key' => 'suede_care',
            'type' => 'editorial_text',
            'media_asset_id' => $assetId,
            'image_path' => $assetPath,
            'is_active' => true,
        ])->assertRedirect();

        $this->delete("/admin/media/{$assetId}")->assertSessionHasErrors('media');

        // Delete section & page -> auto-cleans unreferenced asset, and explicit delete works on standalone unreferenced asset
        $this->delete("/admin/pages/{$page->id}")->assertRedirect();
        $this->assertNull(MediaAsset::find($assetId));

        $standaloneResp = $this->postJson('/admin/media', [
            'file' => UploadedFile::fake()->image('standalone.png', 200, 200),
            'folder' => 'general',
        ]);
        $standaloneResp->assertStatus(201);
        $standaloneId = $standaloneResp->json('asset.id');

        $this->delete("/admin/media/{$standaloneId}")->assertRedirect();
        $this->assertNull(MediaAsset::find($standaloneId));
    }

    public function test_admin_index_endpoints_support_pagination_and_search_filtering(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $this->actingAs($admin);

        $this->get('/admin/products?search=RUNNER&category=footwear')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Products')
                ->has('products.data', 1)
                ->where('products.data.0.sku', 'KLD-SNK-001')
                ->where('filters.search', 'RUNNER')
            );

        $this->get('/admin/looks?search=Gallery')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Looks')
                ->has('looks.data', 1)
                ->where('looks.data.0.code', '01')
                ->where('products.0.category', 'footwear')
            );

        // Look endpoint rejects mismatched default_variant_id
        $products = Product::with('variants')->take(2)->get();
        $this->post('/admin/looks', [
            'code' => '88',
            'title' => 'Invalid Variant Look',
            'hero_image' => '/images/kalda/looks/look-01.svg',
            'is_active' => true,
            'items' => [
                [
                    'product_id' => $products[0]->id,
                    'default_variant_id' => $products[1]->variants->firstOrFail()->id,
                    'pin_x' => 50,
                    'pin_y' => 50,
                ],
            ],
        ])->assertSessionHasErrors('items.0.default_variant_id');
    }

    public function test_regression_fixes_for_banners_settings_and_media_reference_batching(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $this->actingAs($admin);

        // 1. Banner with starts_at = null and future ends_at succeeds
        $uploadResp = $this->postJson('/admin/media', [
            'file' => UploadedFile::fake()->image('banner-visual.png', 200, 200),
            'folder' => 'banners',
        ])->assertStatus(201);

        $assetId = $uploadResp->json('asset.id');
        $assetPath = $uploadResp->json('asset.path');

        $this->post('/admin/banners', [
            'title' => 'Ends Only Banner',
            'placement' => 'campaign_banner',
            'bg_tone' => 'stone',
            'media_asset_id' => $assetId,
            'image_path' => $assetPath,
            'starts_at' => null,
            'ends_at' => now()->addDays(3)->toDateTimeString(),
            'is_active' => true,
        ])->assertRedirect();

        $banner = Banner::where('title', 'Ends Only Banner')->firstOrFail();

        // 2. Media index returns accurate batch reference_count
        $this->getJson('/admin/media?folder=banners')
            ->assertStatus(200)
            ->assertJsonFragment([
                'id' => $assetId,
                'reference_count' => 1,
            ]);

        // 3. Clearing image_path & media_asset_id on Banner unlinks image and cleans up unreferenced asset
        $this->put("/admin/banners/{$banner->id}", [
            'title' => 'Ends Only Banner',
            'placement' => 'campaign_banner',
            'bg_tone' => 'stone',
            'media_asset_id' => null,
            'image_path' => '',
            'is_active' => true,
        ])->assertRedirect();

        $this->assertNull($banner->fresh()->image_path);
        $this->assertNull($banner->fresh()->media_asset_id);
        $this->assertNull(MediaAsset::find($assetId));

        // 4. Site settings rejects all-inactive shipping options
        $this->put('/admin/settings', [
            'brand' => ['name' => 'KALDA'],
            'contact' => ['whatsapp_number' => '6281200000000', 'email' => 'studio@kalda-archive.id'],
            'shipping_options' => [
                ['code' => 'regular', 'label' => 'Regular', 'cost_idr' => 15000, 'is_active' => false],
            ],
            'payment_options' => [
                ['code' => 'va_bca', 'label' => 'BCA VA', 'is_active' => true],
            ],
        ])->assertSessionHasErrors('shipping_options');
    }

    public function test_admin_can_upload_sanitized_svg_and_transparent_png_cutouts(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $this->actingAs($admin);

        // 1. SVG upload with <script> stripped
        $dirtySvg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><script>alert(1)</script><rect width="200" height="300" fill="#111"/></svg>';
        $svgFile = UploadedFile::fake()->createWithContent('cutout.svg', $dirtySvg);

        $svgResp = $this->postJson('/admin/media', [
            'file' => $svgFile,
            'folder' => 'looks',
        ])->assertStatus(201);

        $svgPath = $svgResp->json('asset.path');
        $this->assertStringEndsWith('.svg', $svgPath);
        $storedSvg = file_get_contents(public_path(ltrim($svgPath, '/')));
        $this->assertStringNotContainsString('<script', $storedSvg);

        // 2. Normal PNG and transparent PNG cutout are preserved as .png (not forced to .webp)
        $normalPng = UploadedFile::fake()->image('regular-shot.png', 200, 200);
        $normalPngResp = $this->postJson('/admin/media', [
            'file' => $normalPng,
            'folder' => 'products',
        ])->assertStatus(201);
        $this->assertStringEndsWith('.png', $normalPngResp->json('asset.path'));
        $this->assertSame('image/png', $normalPngResp->json('asset.mime_type'));

        $pngFile = UploadedFile::fake()->image('model-09-transparent.png', 240, 360);
        $this->post('/admin/looks', [
            'code' => '77',
            'title' => 'Transparent Cutout Look',
            'hero_image_file' => $pngFile,
            'is_active' => true,
        ])->assertRedirect();

        $look = Look::where('code', '77')->firstOrFail();
        $this->assertStringEndsWith('.png', $look->hero_image);
        $this->assertFileExists(public_path(ltrim($look->hero_image, '/')));

        // Cleanup uploaded test artifacts
        $this->delete("/admin/looks/{$look->id}")->assertRedirect();
        $this->delete('/admin/media/'.$svgResp->json('asset.id'))->assertRedirect();
        $this->delete('/admin/media/'.$normalPngResp->json('asset.id'))->assertRedirect();
    }
}
