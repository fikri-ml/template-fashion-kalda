<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\MidtransSettingsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MidtransPaymentTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_save_midtrans_settings_and_public_props_are_shared(): void
    {
        $this->seed();
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $this->actingAs($admin)
            ->put('/admin/settings/midtrans', [
                'midtrans_active' => true,
                'midtrans_is_production' => false,
                'midtrans_client_key' => 'SB-Mid-client-TestKey123',
                'midtrans_server_key' => 'SB-Mid-server-SecretKey123',
            ])
            ->assertRedirect('/admin/settings?tab=midtrans')
            ->assertSessionHas('success');

        $this->actingAs($admin)
            ->get('/admin/settings?tab=midtrans')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Settings')
                ->where('tab', 'midtrans')
                ->where('midtransSettings.midtrans_active', true)
                ->where('midtransSettings.midtrans_is_production', false)
                ->where('midtransSettings.midtrans_client_key', 'SB-Mid-client-TestKey123')
                ->where('midtransSettings.has_midtrans_server_key', true)
                ->missing('midtransSettings.midtrans_server_key')
            );

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('midtrans_active', true)
                ->where('midtrans_client_key', 'SB-Mid-client-TestKey123')
                ->where('midtrans_is_production', false)
            );
    }

    public function test_checkout_creates_midtrans_snap_token_when_active(): void
    {
        $this->seed();
        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();
        $this->actingAs($customer, 'member');

        app(MidtransSettingsService::class)->updateSettings([
            'midtrans_active' => true,
            'midtrans_is_production' => false,
            'midtrans_client_key' => 'SB-Mid-client-TestKey123',
            'midtrans_server_key' => 'SB-Mid-server-SecretKey123',
        ]);

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-abc-123',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-abc-123',
            ], 201),
        ]);

        $variant = ProductVariant::where('stock', '>', 0)->firstOrFail();

        $this->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect();

        $response = $this->post('/checkout', [
            'customer_name' => 'Arief Pratama',
            'customer_email' => 'arief@kalda.id',
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Kemang Raya No. 10',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_postal_code' => '12730',
            'shipping_method' => 'regular',
            'payment_method' => 'va_bca',
        ]);

        $order = Order::firstOrFail();

        $response->assertRedirect(route('orders.show', $order->order_number));
        $this->assertSame('snap-token-abc-123', $order->snap_token);
        $this->assertSame('unpaid', $order->payment_status);

        $this->get(route('orders.show', $order->order_number))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('OrderSuccess')
                ->where('order.snap_token', 'snap-token-abc-123')
                ->where('autoOpenSnap', true)
            );
    }

    public function test_midtrans_webhook_verifies_signature_and_marks_order_paid(): void
    {
        $this->seed();

        $serverKey = 'SB-Mid-server-SecretKey123';

        app(MidtransSettingsService::class)->updateSettings([
            'midtrans_active' => true,
            'midtrans_is_production' => false,
            'midtrans_client_key' => 'SB-Mid-client-TestKey123',
            'midtrans_server_key' => $serverKey,
        ]);

        $order = Order::create([
            'order_number' => 'KLD-20261214-MID1',
            'customer_name' => 'Nadia Kusuma',
            'customer_email' => 'nadia@example.com',
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Senopati No. 5',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_postal_code' => '12190',
            'shipping_method' => 'regular',
            'payment_method' => 'va_bca',
            'snap_token' => 'snap-token-xyz',
            'payment_status' => 'unpaid',
            'status' => 'pending',
            'subtotal_idr' => 1890000,
            'shipping_cost_idr' => 15000,
            'total_idr' => 1905000,
        ]);

        // Invalid signature rejected
        $this->postJson('/api/midtrans/notification', [
            'order_id' => $order->order_number,
            'status_code' => '200',
            'gross_amount' => '1905000.00',
            'signature_key' => 'invalid-signature',
            'transaction_status' => 'settlement',
        ])->assertForbidden();

        // Valid SHA-512 signature accepted
        $grossAmount = '1905000.00';
        $statusCode = '200';
        $validSignature = hash('sha512', $order->order_number.$statusCode.$grossAmount.$serverKey);

        $this->postJson('/api/midtrans/notification', [
            'order_id' => $order->order_number,
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => $validSignature,
            'transaction_status' => 'settlement',
            'payment_type' => 'bank_transfer',
            'va_numbers' => [
                ['bank' => 'bca', 'va_number' => '1234567890'],
            ],
        ])->assertOk();

        $order->refresh();
        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('BCA Virtual Account', $order->payment_type);
        $this->assertNotNull($order->paid_at);
        $this->assertSame('confirmed', $order->status);
    }

    public function test_cod_checkout_skips_midtrans_sets_processing_unpaid_and_admin_can_mark_paid(): void
    {
        $this->seed();
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        app(MidtransSettingsService::class)->updateSettings([
            'midtrans_active' => true,
            'midtrans_is_production' => false,
            'midtrans_client_key' => 'SB-Mid-client-TestKey123',
            'midtrans_server_key' => 'SB-Mid-server-SecretKey123',
        ]);

        Http::fake();

        $variant = ProductVariant::where('stock', '>', 0)->firstOrFail();
        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();

        $this->actingAs($customer, 'member')->post('/bag/items', [
            'product_variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertRedirect();

        $this->actingAs($customer, 'member')->post('/checkout', [
            'customer_name' => 'Raka COD',
            'customer_email' => 'raka@kalda.id',
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Kemang Selatan No. 3',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_postal_code' => '12730',
            'shipping_method' => 'regular',
            'payment_method' => 'cod',
        ])->assertRedirect();

        Http::assertNothingSent();

        $order = Order::firstOrFail();
        $this->assertSame('cod', $order->payment_method);
        $this->assertSame('unpaid', $order->payment_status);
        $this->assertSame('processing', $order->status);
        $this->assertNull($order->snap_token);

        $this->get(route('orders.show', $order->order_number))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('autoOpenSnap', false)
            );

        $this->actingAs($admin, 'web')
            ->post("/admin/orders/{$order->id}/mark-cod-paid")
            ->assertRedirect()
            ->assertSessionHas('success');

        $order->refresh();
        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('COD (Tunai)', $order->payment_type);
        $this->assertNotNull($order->paid_at);
    }

    public function test_customer_verify_payment_and_admin_sync_midtrans_update_paid_status(): void
    {
        $this->seed();
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $customer = Member::where('email', 'customer@kalda.id')->firstOrFail();

        app(MidtransSettingsService::class)->updateSettings([
            'midtrans_active' => true,
            'midtrans_is_production' => false,
            'midtrans_client_key' => 'SB-Mid-client-TestKey123',
            'midtrans_server_key' => 'SB-Mid-server-SecretKey123',
        ]);

        $order = Order::create([
            'order_number' => 'KLD-20261214-SYNC1',
            'member_id' => $customer->id,
            'customer_name' => $customer->name,
            'customer_email' => $customer->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Senopati No. 5',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_postal_code' => '12190',
            'shipping_method' => 'regular',
            'payment_method' => 'midtrans',
            'snap_token' => 'snap-sync-123',
            'payment_status' => 'unpaid',
            'status' => 'pending',
            'subtotal_idr' => 1890000,
            'shipping_cost_idr' => 15000,
            'total_idr' => 1905000,
        ]);

        Http::fake([
            "https://api.sandbox.midtrans.com/v2/{$order->order_number}/status" => Http::response([
                'transaction_status' => 'settlement',
                'payment_type' => 'qris',
            ], 200),
        ]);

        $this->actingAs($customer, 'member')
            ->post("/orders/{$order->order_number}/verify-payment")
            ->assertRedirect()
            ->assertSessionHas('success');

        $order->refresh();
        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('QRIS', $order->payment_type);
        $this->assertNotNull($order->paid_at);

        $this->actingAs($admin, 'web')
            ->post("/admin/orders/{$order->id}/sync-payment")
            ->assertRedirect()
            ->assertSessionHas('success');
    }

    public function test_phone_only_member_gets_fallback_email_and_snap_token_endpoint_returns_json_or_error(): void
    {
        $this->seed();

        app(MidtransSettingsService::class)->updateSettings([
            'midtrans_active' => true,
            'midtrans_is_production' => false,
            'midtrans_client_key' => 'SB-Mid-client-TestKey123',
            'midtrans_server_key' => 'SB-Mid-server-SecretKey123',
        ]);

        $phoneMember = Member::create([
            'name' => 'Phone Member',
            'email' => null,
            'phone' => '6281299001122',
            'password' => bcrypt('SecretPass2026!'),
        ]);

        $variant = ProductVariant::where('stock', '>', 0)->firstOrFail();

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::sequence()
                ->push(['token' => 'snap-phone-123'], 201)
                ->push(['error_messages' => ['Unauthorized server key']], 401),
        ]);

        $this->actingAs($phoneMember, 'member')
            ->post('/bag/items', [
                'product_variant_id' => $variant->id,
                'quantity' => 1,
            ])->assertRedirect();

        $this->actingAs($phoneMember, 'member')
            ->post('/checkout', [
                'customer_name' => 'Phone Member',
                'customer_email' => '',
                'customer_phone' => '081299001122',
                'shipping_address' => 'Jl. Sudirman No. 9',
                'shipping_city' => 'Jakarta',
                'shipping_postal_code' => '12190',
                'shipping_method' => 'regular',
                'payment_method' => 'midtrans',
            ])->assertRedirect();

        $order = Order::query()->latest('id')->firstOrFail();
        $this->assertSame($phoneMember->id, $order->member_id);
        $this->assertSame("member-{$phoneMember->id}@kalda.local", $order->customer_email);
        $this->assertSame('snap-phone-123', $order->snap_token);

        Http::assertSent(function ($request) use ($phoneMember, $order): bool {
            return $request->url() === 'https://app.sandbox.midtrans.com/snap/v1/transactions'
                && is_int($request['transaction_details']['gross_amount'])
                && $request['customer_details']['email'] === "member-{$phoneMember->id}@kalda.local"
                && $request['transaction_details']['order_id'] === $order->order_number;
        });

        // Retry snap token endpoint returns clear 422 JSON error on Midtrans failure
        $this->actingAs($phoneMember, 'member')
            ->postJson("/orders/{$order->order_number}/snap-token")
            ->assertStatus(422)
            ->assertJsonPath('message', 'Unauthorized server key');
    }
}
