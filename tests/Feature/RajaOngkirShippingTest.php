<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\RajaOngkirSettingsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RajaOngkirShippingTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_save_rajaongkir_settings_and_shared_prop_is_active(): void
    {
        $this->seed();
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->put('/admin/settings/shipping', [
                'rajaongkir_active' => true,
                'rajaongkir_api_key' => 'komerce-secret-key-1234',
                'rajaongkir_origin_id' => '501',
                'rajaongkir_origin_label' => 'Kota Bandung, Jawa Barat',
                'rajaongkir_couriers' => ['jne', 'jnt', 'sicepat'],
                'default_product_weight' => 450,
            ])
            ->assertRedirect('/admin/settings?tab=shipping')
            ->assertSessionHas('success');

        $this->actingAs($admin)
            ->get('/admin/settings?tab=shipping')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Settings')
                ->where('tab', 'shipping')
                ->where('rajaOngkirSettings.rajaongkir_active', true)
                ->where('rajaOngkirSettings.rajaongkir_origin_id', '501')
                ->where('rajaOngkirSettings.rajaongkir_origin_label', 'Kota Bandung, Jawa Barat')
                ->where('rajaOngkirSettings.default_product_weight', 450)
                ->where('rajaOngkirSettings.has_rajaongkir_api_key', true)
                ->missing('rajaOngkirSettings.rajaongkir_api_key')
            );

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('rajaongkir_active', true)
            );
    }

    public function test_destination_search_and_cost_calculation_use_bag_weights_and_sort_cheapest_first(): void
    {
        $this->seed();
        app(RajaOngkirSettingsService::class)->updateSettings([
            'rajaongkir_active' => true,
            'rajaongkir_api_key' => 'komerce-secret-key-1234',
            'rajaongkir_origin_id' => '501',
            'rajaongkir_origin_label' => 'Kota Bandung',
            'rajaongkir_couriers' => ['jne', 'jnt'],
            'default_product_weight' => 300,
        ]);

        Http::fake([
            'https://rajaongkir.komerce.id/api/v1/destination/domestic-destination*' => Http::response([
                'meta' => ['code' => 200, 'status' => 'success'],
                'data' => [
                    [
                        'id' => 17473,
                        'label' => 'Coblong, Kota Bandung, Jawa Barat',
                        'province_name' => 'Jawa Barat',
                        'city_name' => 'Kota Bandung',
                        'district_name' => 'Coblong',
                        'subdistrict_name' => 'Dago',
                        'zip_code' => '40135',
                    ],
                ],
            ], 200),
            'https://rajaongkir.komerce.id/api/v1/calculate/domestic-cost' => Http::response([
                'meta' => ['code' => 200, 'status' => 'success'],
                'data' => [
                    [
                        'name' => 'JNE',
                        'code' => 'jne',
                        'service' => 'YES',
                        'description' => 'Yakin Esok Sampai',
                        'cost' => 24000,
                        'etd' => '1-1 hari',
                    ],
                    [
                        'name' => 'JNE',
                        'code' => 'jne',
                        'service' => 'REG',
                        'description' => 'Layanan Reguler',
                        'cost' => 12000,
                        'etd' => '1-2 hari',
                    ],
                ],
            ], 200),
        ]);

        $this->getJson('/shipping/destinations?search=coblong')
            ->assertOk()
            ->assertJsonPath('data.0.id', '17473')
            ->assertJsonPath('data.0.label', 'Coblong, Kota Bandung, Jawa Barat');

        $variant = ProductVariant::query()->with('product')->where('is_available', true)->firstOrFail();
        $variant->product->update(['weight' => 500]);
        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($customer, 'member');

        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ])->assertRedirect();

        $this->postJson('/shipping/cost', [
            'destination_id' => '17473',
        ])
            ->assertOk()
            ->assertJsonPath('weight', 1000)
            ->assertJsonPath('data.0.service', 'REG')
            ->assertJsonPath('data.0.cost', 12000)
            ->assertJsonPath('data.1.service', 'YES')
            ->assertJsonPath('data.1.cost', 24000);

        Http::assertSent(function ($request) {
            return $request->url() === 'https://rajaongkir.komerce.id/api/v1/calculate/domestic-cost'
                && $request->hasHeader('key', 'komerce-secret-key-1234')
                && (int) $request['weight'] === 1000
                && $request['courier'] === 'jne:jnt';
        });
    }

    public function test_checkout_saves_rajaongkir_shipping_details_and_adds_cost_to_total(): void
    {
        $this->seed();
        app(RajaOngkirSettingsService::class)->updateSettings([
            'rajaongkir_active' => true,
            'rajaongkir_api_key' => 'komerce-secret-key-1234',
            'rajaongkir_origin_id' => '501',
            'rajaongkir_origin_label' => 'Kota Bandung',
            'rajaongkir_couriers' => ['jne'],
            'default_product_weight' => 300,
        ]);

        $variant = ProductVariant::query()->with('product')->where('is_available', true)->firstOrFail();
        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($customer, 'member');

        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect();

        $this->post('/checkout', [
            'customer_name' => 'Raka Pratama',
            'customer_email' => 'raka@example.com',
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Dago No. 10',
            'shipping_city' => 'Kota Bandung',
            'shipping_postal_code' => '40135',
            'shipping_method' => 'rajaongkir',
            'shipping_courier' => 'JNE',
            'shipping_service' => 'REG',
            'shipping_etd' => '1-2 hari',
            'shipping_cost' => 15000,
            'shipping_destination' => 'Coblong, Kota Bandung, Jawa Barat',
            'payment_method' => 'cod',
        ])->assertRedirect();

        $order = Order::query()->latest('id')->firstOrFail();

        $this->assertSame('rajaongkir', $order->shipping_method);
        $this->assertSame('JNE', $order->shipping_courier);
        $this->assertSame('REG', $order->shipping_service);
        $this->assertSame('1-2 hari', $order->shipping_etd);
        $this->assertSame(15000, $order->shipping_cost);
        $this->assertSame(15000, $order->shipping_cost_idr);
        $this->assertSame('Coblong, Kota Bandung, Jawa Barat', $order->shipping_destination);
        $this->assertSame($order->subtotal_idr + 15000, $order->total_idr);
    }
}
