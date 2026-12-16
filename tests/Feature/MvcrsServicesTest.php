<?php

namespace Tests\Feature;

use App\Models\BagItem;
use App\Models\Banner;
use App\Models\MediaAsset;
use App\Models\Member;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Services\BagService;
use App\Services\CmsService;
use App\Services\LookService;
use App\Services\OrderService;
use App\Services\WebpImageService;
use GdImage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class MvcrsServicesTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_bag_persists_in_database_and_merges_guest_items_on_login(): void
    {
        $this->seed();

        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $variants = ProductVariant::where('stock', '>=', 4)->take(2)->get();
        $variantA = $variants[0];
        $variantB = $variants[1];

        // Pre-seed one DB bag item for customer
        BagItem::create([
            'member_id' => $customer->id,
            'product_variant_id' => $variantA->id,
            'quantity' => 2,
        ]);

        // Simulate session items + login event firing MergeGuestBagOnLogin
        $request = request();
        $session = app('session.store');
        $session->put('kalda_bag_items', [
            (string) $variantA->id => ['variant_id' => $variantA->id, 'quantity' => 1],
            (string) $variantB->id => ['variant_id' => $variantB->id, 'quantity' => 2],
        ]);
        $request->setLaravelSession($session);

        Auth::guard('member')->login($customer);

        $this->assertDatabaseHas('bag_items', [
            'member_id' => $customer->id,
            'product_variant_id' => $variantA->id,
            'quantity' => 3,
        ]);
        $this->assertDatabaseHas('bag_items', [
            'member_id' => $customer->id,
            'product_variant_id' => $variantB->id,
            'quantity' => 2,
        ]);

        // Verify BagService clamps DB bag if stock drops
        $variantB->update(['stock' => 1]);
        $request->setUserResolver(fn (?string $guard = null) => $guard === 'member' ? $customer : null);
        $bag = app(BagService::class)->getBag($request);
        $this->assertSame(4, $bag['count']);
        $this->assertDatabaseHas('bag_items', [
            'member_id' => $customer->id,
            'product_variant_id' => $variantB->id,
            'quantity' => 1,
        ]);

        // Checkout clears DB bag_items
        $this->actingAs($customer, 'member')->post('/checkout', [
            'customer_name' => 'Arief Pratama',
            'customer_email' => 'customer@kalda.id',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Senopati No. 8',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_postal_code' => '12190',
            'shipping_method' => 'regular',
            'payment_method' => 'va_bca',
        ])->assertRedirect();

        $this->assertSame(0, BagItem::where('member_id', $customer->id)->count());
    }

    public function test_order_service_restores_variant_stock_once_on_cancellation_or_refund(): void
    {
        $this->seed();
        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($customer, 'member');

        $variant = ProductVariant::where('stock', '>=', 5)->firstOrFail();
        $initialStock = $variant->stock;

        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 3,
        ])->assertRedirect();

        $this->post('/checkout', [
            'customer_name' => 'Budi Santoso',
            'customer_email' => 'budi@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Kemang Raya No. 12',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_postal_code' => '12730',
            'shipping_method' => 'regular',
            'payment_method' => 'va_bca',
        ])->assertRedirect();

        $order = Order::with('items')->firstOrFail();
        $this->assertSame($initialStock - 3, $variant->fresh()->stock);

        $orderService = app(OrderService::class);

        // Cancel order -> stock restored once
        $updated = $orderService->updateStatus($order, [
            'status' => 'cancelled',
            'payment_status' => 'failed',
        ]);

        $this->assertSame($initialStock, $variant->fresh()->stock);
        $this->assertNotNull($updated->cancelled_at);
        $this->assertNotNull($updated->stock_restored_at);

        // Subsequent update to refunded -> must NOT double-restore stock
        $orderService->updateStatus($updated, [
            'status' => 'cancelled',
            'payment_status' => 'refunded',
        ]);

        $this->assertSame($initialStock, $variant->fresh()->stock);

        // Transitioning out of cancelled back to shipped is blocked
        $this->expectException(ValidationException::class);
        $orderService->updateStatus($updated->fresh(), [
            'status' => 'shipped',
            'payment_status' => 'refunded',
        ]);
    }

    public function test_look_service_rejects_default_variant_belonging_to_another_product(): void
    {
        $this->seed();

        $products = Product::with('variants')->take(2)->get();
        $productA = $products[0];
        $productBVariant = $products[1]->variants->firstOrFail();

        $this->expectException(ValidationException::class);

        app(LookService::class)->create([
            'code' => '99',
            'title' => 'Mismatch Look',
            'hero_image' => '/images/kalda/looks/look-01.svg',
            'is_active' => true,
            'items' => [
                [
                    'product_id' => $productA->id,
                    'default_variant_id' => $productBVariant->id,
                    'pin_x' => 50,
                    'pin_y' => 50,
                ],
            ],
        ]);
    }

    public function test_webp_image_service_blocks_deletion_of_referenced_asset_and_deletes_unreferenced_asset(): void
    {
        $this->seed();

        $webpService = app(WebpImageService::class);
        $file = UploadedFile::fake()->image('editorial-test.png', 400, 400);

        $asset = $webpService->uploadAsset($file, folder: 'cms', altText: 'Editorial test');

        $this->assertInstanceOf(MediaAsset::class, $asset);
        $this->assertFileExists(public_path(ltrim($asset->path, '/')));

        // Attach asset path to a banner so it is referenced
        $banner = Banner::create([
            'title' => 'Campaign',
            'placement' => 'campaign_banner',
            'media_asset_id' => $asset->id,
            'image_path' => $asset->path,
            'is_active' => true,
        ]);

        try {
            $webpService->deleteAsset($asset);
            $this->fail('Expected ValidationException when deleting a referenced MediaAsset.');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('media', $e->errors());
        }

        // Remove banner reference -> now deletion succeeds and file is unlinked
        $banner->delete();
        $webpService->deleteAsset($asset);

        $this->assertNull(MediaAsset::find($asset->id));
        $this->assertFileDoesNotExist(public_path(ltrim($asset->path, '/')));
    }

    public function test_background_removal_downscales_large_uploads_and_produces_transparent_png(): void
    {
        $this->seed();

        $webpService = app(WebpImageService::class);
        // ~4.3 MP upload: segmentation is capped at 1600px before allocating masks.
        $file = UploadedFile::fake()->image('large-background.png', 2400, 1800);

        $asset = $webpService->uploadAsset($file, folder: 'media', altText: 'Large background removal', removeBackground: true);

        try {
            $this->assertSame('image/png', $asset->mime_type);
            $this->assertLessThanOrEqual(
                WebpImageService::MAX_BACKGROUND_REMOVAL_DIMENSION,
                max((int) $asset->width, (int) $asset->height),
            );

            $absolutePath = public_path(ltrim($asset->path, '/'));
            $this->assertFileExists($absolutePath);

            $png = imagecreatefrompng($absolutePath);
            $this->assertInstanceOf(GdImage::class, $png);

            $cornerAlpha = (imagecolorat($png, 0, 0) & 0x7F000000) >> 24;
            $this->assertSame(127, $cornerAlpha);

            imagedestroy($png);
        } finally {
            $webpService->deleteAsset($asset);
        }
    }

    public function test_cms_service_reads_settings_scheduled_banners_and_published_home_sections(): void
    {
        $this->seed();

        $cmsService = app(CmsService::class);

        // Seeded settings & home sections
        $sitePayload = $cmsService->getStorefrontSitePayload();
        $this->assertSame('KALDA', $sitePayload['brand']['name']);
        $this->assertCount(3, $cmsService->getShippingOptions());
        $this->assertCount(4, $cmsService->getPaymentOptions());
        $this->assertGreaterThanOrEqual(1, $cmsService->getPublishedHomeSections()->count());

        // Scheduled banner filtering
        $cmsService->createBanner([
            'title' => 'Future Drop',
            'placement' => 'campaign_banner',
            'starts_at' => now()->addDays(2),
            'ends_at' => now()->addDays(5),
            'is_active' => true,
        ]);

        $cmsService->createBanner([
            'title' => 'Live Drop',
            'placement' => 'campaign_banner',
            'starts_at' => now()->subHour(),
            'ends_at' => now()->addHour(),
            'is_active' => true,
        ]);

        $activeCampaigns = $cmsService->getActiveCampaignBanners();
        $this->assertCount(1, $activeCampaigns);
        $this->assertSame('Live Drop', $activeCampaigns->first()->title);
    }
}
