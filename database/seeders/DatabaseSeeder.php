<?php

namespace Database\Seeders;

use App\Models\Look;
use App\Models\LookItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        Artisan::call('kalda:generate-assets');

        $this->seedUsers();
        $productsBySku = $this->seedProducts();
        $this->seedLooks($productsBySku);
    }

    private function seedUsers(): void
    {
        User::updateOrCreate(
            ['email' => 'admin@kalda.id'],
            [
                'name' => 'KALDA Studio Admin',
                'password' => Hash::make('KaldaAdmin2026!'),
                'role' => 'admin',
                'email_verified_at' => now(),
            ]
        );

        User::updateOrCreate(
            ['email' => 'customer@kalda.id'],
            [
                'name' => 'Arief Pratama',
                'password' => Hash::make('KaldaCustomer2026!'),
                'role' => 'customer',
                'email_verified_at' => now(),
            ]
        );
    }

    /**
     * @return array<string, Product>
     */
    private function seedProducts(): array
    {
        $productsBySku = [];

        $sneakers = [
            [
                'sku' => 'KLD-SNK-001',
                'name' => 'KALDA RUNNER 01',
                'slug' => 'kalda-runner-01',
                'price_idr' => 1890000,
                'description' => 'Low-profile studio runner crafted with matte nubuck overlays and sculpted EVA cushioning.',
                'num' => '01',
                'zero_sizes' => ['45'],
            ],
            [
                'sku' => 'KLD-SNK-002',
                'name' => 'ORBIT LOW 02',
                'slug' => 'orbit-low-02',
                'price_idr' => 1690000,
                'description' => 'Minimalist bone-white court silhouette with tonal stitching and vulcanized rubber sole.',
                'num' => '02',
                'zero_sizes' => ['40', '46'],
            ],
            [
                'sku' => 'KLD-SNK-003',
                'name' => 'MONOLITH MID 03',
                'slug' => 'monolith-mid-03',
                'price_idr' => 2490000,
                'description' => 'Architectural mid-cut sneaker in brushed charcoal suede with high-wall stone midsole.',
                'num' => '03',
                'zero_sizes' => ['44'],
            ],
            [
                'sku' => 'KLD-SNK-004',
                'name' => 'ATELIER COURT 04',
                'slug' => 'atelier-court-04',
                'price_idr' => 1490000,
                'description' => 'Clean indoor trainer in warm stone suede paired with deep forest-slate heel tab.',
                'num' => '04',
                'zero_sizes' => ['41'],
            ],
            [
                'sku' => 'KLD-SNK-005',
                'name' => 'TERRA TRAIL 05',
                'slug' => 'terra-trail-05',
                'price_idr' => 2890000,
                'description' => 'Technical espresso mesh and ripstop upper built atop a lugged carbon-black outsole.',
                'num' => '05',
                'zero_sizes' => ['45', '46'],
            ],
            [
                'sku' => 'KLD-SNK-006',
                'name' => 'SLATE TRAINER 06',
                'slug' => 'slate-trainer-06',
                'price_idr' => 2190000,
                'description' => 'Washed slate leather runner with exposed tongue foam and balanced everyday geometry.',
                'num' => '06',
                'zero_sizes' => ['40'],
            ],
            [
                'sku' => 'KLD-SNK-007',
                'name' => 'STUDIO RETRO 07',
                'slug' => 'studio-retro-07',
                'price_idr' => 2350000,
                'description' => 'Heritage basketball-inspired low top in chalk leather and contrasting ink paneling.',
                'num' => '07',
                'zero_sizes' => ['46'],
            ],
        ];

        $sneakerSizes = ['40', '41', '42', '43', '44', '45', '46'];

        foreach ($sneakers as $index => $item) {
            $num = $item['num'];
            $gallery = [
                "/images/kalda/products/sneaker-{$num}-side.svg",
                "/images/kalda/products/sneaker-{$num}-quarter.svg",
                "/images/kalda/products/sneaker-{$num}-top.svg",
                "/images/kalda/products/sneaker-{$num}-detail.svg",
            ];

            $product = Product::updateOrCreate(
                ['sku' => $item['sku']],
                [
                    'name' => $item['name'],
                    'slug' => $item['slug'],
                    'category' => 'footwear',
                    'eyebrow' => "MEN'S FOOTWEAR",
                    'description' => $item['description'],
                    'price_idr' => $item['price_idr'],
                    'primary_image' => $gallery[0],
                    'gallery_images' => $gallery,
                    'is_featured_sneaker' => true,
                    'is_active' => true,
                    'sort_order' => $index + 1,
                ]
            );

            foreach ($sneakerSizes as $sIdx => $size) {
                $isZero = in_array($size, $item['zero_sizes'], true);
                ProductVariant::updateOrCreate(
                    ['product_id' => $product->id, 'size_label' => $size],
                    [
                        'stock' => $isZero ? 0 : (6 + (($index + $sIdx) % 9)),
                        'price_override_idr' => null,
                        'is_available' => ! $isZero,
                    ]
                );
            }

            $productsBySku[$item['sku']] = $product;
        }

        $apparel = [
            ['sku' => 'KLD-TOP-001', 'name' => 'KALDA HEAVY KNIT CREW', 'slug' => 'kalda-heavy-knit-crew', 'category' => 'tops', 'eyebrow' => "MEN'S KNITWEAR", 'price_idr' => 1190000, 'img' => 'apparel-01.svg', 'sizes' => ['S', 'M', 'L', 'XL']],
            ['sku' => 'KLD-BTM-002', 'name' => 'PLEATED WOOL TROUSER', 'slug' => 'pleated-wool-trouser', 'category' => 'bottoms', 'eyebrow' => "MEN'S BOTTOMS", 'price_idr' => 1350000, 'img' => 'apparel-02.svg', 'sizes' => ['S', 'M', 'L', 'XL']],
            ['sku' => 'KLD-TOP-003', 'name' => 'BOXY STUDIO TEE', 'slug' => 'boxy-studio-tee', 'category' => 'tops', 'eyebrow' => "MEN'S TOPS", 'price_idr' => 490000, 'img' => 'apparel-03.svg', 'sizes' => ['S', 'M', 'L', 'XL']],
            ['sku' => 'KLD-OUT-004', 'name' => 'CROPPED OVERSHIRT JACKET', 'slug' => 'cropped-overshirt-jacket', 'category' => 'outerwear', 'eyebrow' => "MEN'S OUTERWEAR", 'price_idr' => 1790000, 'img' => 'apparel-04.svg', 'sizes' => ['S', 'M', 'L', 'XL']],
            ['sku' => 'KLD-BTM-005', 'name' => 'WIDE SELVEDGE DENIM', 'slug' => 'wide-selvedge-denim', 'category' => 'bottoms', 'eyebrow' => "MEN'S DENIM", 'price_idr' => 1450000, 'img' => 'apparel-05.svg', 'sizes' => ['S', 'M', 'L', 'XL']],
            ['sku' => 'KLD-OUT-006', 'name' => 'ARCHITECT STONE TRENCH', 'slug' => 'architect-stone-trench', 'category' => 'outerwear', 'eyebrow' => "MEN'S OUTERWEAR", 'price_idr' => 2690000, 'img' => 'apparel-06.svg', 'sizes' => ['S', 'M', 'L', 'XL']],
            ['sku' => 'KLD-TOP-007', 'name' => 'CONCRETE MOCKNECK', 'slug' => 'concrete-mockneck', 'category' => 'tops', 'eyebrow' => "MEN'S TOPS", 'price_idr' => 790000, 'img' => 'apparel-07.svg', 'sizes' => ['S', 'M', 'L', 'XL']],
            ['sku' => 'KLD-BTM-008', 'name' => 'OBSIDIAN TAILORED PANT', 'slug' => 'obsidian-tailored-pant', 'category' => 'bottoms', 'eyebrow' => "MEN'S BOTTOMS", 'price_idr' => 1290000, 'img' => 'apparel-08.svg', 'sizes' => ['S', 'M', 'L', 'XL']],
            ['sku' => 'KLD-TOP-009', 'name' => 'ATELIER POCKET TEE', 'slug' => 'atelier-pocket-tee', 'category' => 'tops', 'eyebrow' => "MEN'S TOPS", 'price_idr' => 540000, 'img' => 'apparel-09.svg', 'sizes' => ['S', 'M', 'L', 'XL']],
            ['sku' => 'KLD-BTM-010', 'name' => 'STONE TWILL CHINO', 'slug' => 'stone-twill-chino', 'category' => 'bottoms', 'eyebrow' => "MEN'S BOTTOMS", 'price_idr' => 1090000, 'img' => 'apparel-10.svg', 'sizes' => ['S', 'M', 'L', 'XL']],
            ['sku' => 'KLD-OUT-011', 'name' => 'STRUCTURED WOOL BLAZER', 'slug' => 'structured-wool-blazer', 'category' => 'outerwear', 'eyebrow' => "MEN'S TAILORING", 'price_idr' => 2890000, 'img' => 'apparel-11.svg', 'sizes' => ['S', 'M', 'L', 'XL']],
            ['sku' => 'KLD-ACC-012', 'name' => 'CANVAS STUDIO TOTE', 'slug' => 'canvas-studio-tote', 'category' => 'accessories', 'eyebrow' => 'ACCESSORIES', 'price_idr' => 690000, 'img' => 'apparel-12.svg', 'sizes' => ['OS']],
        ];

        foreach ($apparel as $index => $item) {
            $imgPath = "/images/kalda/products/{$item['img']}";
            $product = Product::updateOrCreate(
                ['sku' => $item['sku']],
                [
                    'name' => $item['name'],
                    'slug' => $item['slug'],
                    'category' => $item['category'],
                    'eyebrow' => $item['eyebrow'],
                    'description' => 'Cut in small studio batches from heavyweight natural fibers.',
                    'price_idr' => $item['price_idr'],
                    'primary_image' => $imgPath,
                    'gallery_images' => [$imgPath],
                    'is_featured_sneaker' => false,
                    'is_active' => true,
                    'sort_order' => 20 + $index,
                ]
            );

            foreach ($item['sizes'] as $sIdx => $size) {
                ProductVariant::updateOrCreate(
                    ['product_id' => $product->id, 'size_label' => $size],
                    [
                        'stock' => 10 + (($index + $sIdx) % 8),
                        'price_override_idr' => null,
                        'is_available' => true,
                    ]
                );
            }

            $productsBySku[$item['sku']] = $product;
        }

        return $productsBySku;
    }

    /**
     * @param  array<string, Product>  $productsBySku
     */
    private function seedLooks(array $productsBySku): void
    {
        $looks = [
            [
                'code' => '01',
                'title' => 'Gallery Opening',
                'slug' => 'gallery-opening',
                'subtitle' => 'Forest-slate knitwear paired with relaxed wool tailoring.',
                'items' => [
                    ['sku' => 'KLD-TOP-001', 'size' => 'L', 'pin_x' => 50.0, 'pin_y' => 34.0],
                    ['sku' => 'KLD-BTM-002', 'size' => 'L', 'pin_x' => 47.0, 'pin_y' => 60.0],
                    ['sku' => 'KLD-SNK-001', 'size' => '42', 'pin_x' => 42.0, 'pin_y' => 87.0],
                ],
            ],
            [
                'code' => '02',
                'title' => 'The City Edit',
                'slug' => 'the-city-edit',
                'subtitle' => 'Boxy monochrome layers anchored by washed wide denim.',
                'items' => [
                    ['sku' => 'KLD-OUT-004', 'size' => 'L', 'pin_x' => 38.0, 'pin_y' => 33.0],
                    ['sku' => 'KLD-TOP-003', 'size' => 'M', 'pin_x' => 50.0, 'pin_y' => 37.0],
                    ['sku' => 'KLD-BTM-005', 'size' => 'L', 'pin_x' => 53.0, 'pin_y' => 62.0],
                    ['sku' => 'KLD-SNK-007', 'size' => '43', 'pin_x' => 58.0, 'pin_y' => 87.0],
                ],
            ],
            [
                'code' => '03',
                'title' => 'Concrete Study',
                'slug' => 'concrete-study',
                'subtitle' => 'Longline stone outerwear over tonal obsidian pleats.',
                'items' => [
                    ['sku' => 'KLD-OUT-006', 'size' => 'L', 'pin_x' => 37.0, 'pin_y' => 38.0],
                    ['sku' => 'KLD-TOP-007', 'size' => 'M', 'pin_x' => 50.0, 'pin_y' => 31.0],
                    ['sku' => 'KLD-BTM-008', 'size' => 'M', 'pin_x' => 46.0, 'pin_y' => 63.0],
                    ['sku' => 'KLD-SNK-006', 'size' => '42', 'pin_x' => 43.0, 'pin_y' => 87.0],
                ],
            ],
            [
                'code' => '04',
                'title' => 'Atelier Uniform',
                'slug' => 'atelier-uniform',
                'subtitle' => 'Everyday studio staples in ink black and warm stone.',
                'items' => [
                    ['sku' => 'KLD-TOP-009', 'size' => 'M', 'pin_x' => 50.0, 'pin_y' => 34.0],
                    ['sku' => 'KLD-BTM-010', 'size' => 'M', 'pin_x' => 52.0, 'pin_y' => 61.0],
                    ['sku' => 'KLD-ACC-012', 'size' => 'OS', 'pin_x' => 67.0, 'pin_y' => 45.0],
                    ['sku' => 'KLD-SNK-003', 'size' => '42', 'pin_x' => 57.0, 'pin_y' => 87.0],
                ],
            ],
            [
                'code' => '05',
                'title' => 'Monolith Form',
                'slug' => 'monolith-form',
                'subtitle' => 'Structured tailoring softened with low-profile court leather.',
                'items' => [
                    ['sku' => 'KLD-OUT-011', 'size' => 'L', 'pin_x' => 39.0, 'pin_y' => 34.0],
                    ['sku' => 'KLD-TOP-003', 'size' => 'L', 'pin_x' => 50.0, 'pin_y' => 35.0],
                    ['sku' => 'KLD-BTM-008', 'size' => 'L', 'pin_x' => 47.0, 'pin_y' => 62.0],
                    ['sku' => 'KLD-SNK-002', 'size' => '43', 'pin_x' => 42.0, 'pin_y' => 87.0],
                ],
            ],
            [
                'code' => '06',
                'title' => 'Studio Edit',
                'slug' => 'studio-edit',
                'subtitle' => 'Relaxed proportions in slate, washed denim, and trail mesh.',
                'items' => [
                    ['sku' => 'KLD-TOP-001', 'size' => 'M', 'pin_x' => 50.0, 'pin_y' => 34.0],
                    ['sku' => 'KLD-BTM-005', 'size' => 'M', 'pin_x' => 46.0, 'pin_y' => 61.0],
                    ['sku' => 'KLD-SNK-005', 'size' => '42', 'pin_x' => 58.0, 'pin_y' => 87.0],
                ],
            ],
        ];

        foreach ($looks as $index => $lookData) {
            $look = Look::updateOrCreate(
                ['code' => $lookData['code']],
                [
                    'title' => $lookData['title'],
                    'slug' => $lookData['slug'],
                    'subtitle' => $lookData['subtitle'],
                    'hero_image' => "/images/kalda/looks/look-{$lookData['code']}.svg",
                    'is_active' => true,
                    'sort_order' => $index + 1,
                ]
            );

            $keptProductIds = [];
            foreach ($lookData['items'] as $itemIdx => $itemCfg) {
                $product = $productsBySku[$itemCfg['sku']];
                $keptProductIds[] = $product->id;

                $defaultVariant = ProductVariant::where('product_id', $product->id)
                    ->where('size_label', $itemCfg['size'])
                    ->where('stock', '>', 0)
                    ->first()
                    ?? ProductVariant::where('product_id', $product->id)
                        ->where('stock', '>', 0)
                        ->first();

                LookItem::updateOrCreate(
                    [
                        'look_id' => $look->id,
                        'product_id' => $product->id,
                    ],
                    [
                        'default_variant_id' => $defaultVariant?->id,
                        'pin_x' => $itemCfg['pin_x'],
                        'pin_y' => $itemCfg['pin_y'],
                        'sort_order' => $itemIdx + 1,
                    ]
                );
            }

            LookItem::where('look_id', $look->id)
                ->whereNotIn('product_id', $keptProductIds)
                ->delete();
        }
    }
}
