<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderReceiptTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_access_order_receipt(): void
    {
        $this->seed();

        $order = Order::create([
            'order_number' => 'KLD-2026-9001',
            'customer_name' => 'Guest Customer',
            'customer_email' => 'guest@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Sudirman No. 1',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_postal_code' => '12190',
            'shipping_method' => 'regular',
            'payment_method' => 'cod',
            'payment_status' => 'unpaid',
            'status' => 'processing',
            'subtotal_idr' => 500000,
            'shipping_cost_idr' => 25000,
            'total_idr' => 525000,
        ]);

        $this->get("/admin/orders/{$order->id}/receipt")
            ->assertRedirect('/admin/login');
    }

    public function test_admin_can_view_paid_midtrans_order_receipt_with_rajaongkir_details(): void
    {
        $this->seed();
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();
        $variant = ProductVariant::query()->with('product')->firstOrFail();
        $product = $variant->product ?? Product::query()->firstOrFail();

        $order = Order::create([
            'order_number' => 'KLD-2026-9002',
            'customer_name' => 'Alya Putri',
            'customer_email' => 'alya@example.com',
            'customer_phone' => '081299887766',
            'shipping_address' => 'Jl. Dago Atas No. 45',
            'shipping_city' => 'Kota Bandung',
            'shipping_postal_code' => '40135',
            'shipping_method' => 'rajaongkir',
            'shipping_courier' => 'JNE',
            'shipping_service' => 'REG',
            'shipping_etd' => '1-2 hari',
            'shipping_cost' => 15000,
            'shipping_destination' => 'Coblong, Kota Bandung, Jawa Barat',
            'payment_method' => 'midtrans',
            'payment_status' => 'paid',
            'payment_type' => 'QRIS',
            'paid_at' => now(),
            'status' => 'processing',
            'subtotal_idr' => 750000,
            'shipping_cost_idr' => 15000,
            'total_idr' => 765000,
        ]);

        OrderItem::create([
            'order_id' => $order->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'product_name_snapshot' => 'KALDA Heavy Knit Crew',
            'size_label_snapshot' => 'L',
            'unit_price_idr' => 750000,
            'quantity' => 1,
            'line_total_idr' => 750000,
        ]);

        $this->actingAs($admin)
            ->get("/admin/orders/{$order->id}/receipt")
            ->assertOk()
            ->assertSee('KLD-2026-9002')
            ->assertSee('Alya Putri')
            ->assertSee('KALDA Heavy Knit Crew')
            ->assertSee('JNE - REG')
            ->assertSee('Midtrans - QRIS')
            ->assertSee('LUNAS / Sudah Dibayar')
            ->assertSee('765.000');
    }

    public function test_admin_can_view_unpaid_cod_order_receipt_with_cash_reminder(): void
    {
        $this->seed();
        $admin = User::where('email', 'admin@kalda.id')->firstOrFail();

        $order = Order::create([
            'order_number' => 'KLD-2026-9003',
            'customer_name' => 'Budi Santoso',
            'customer_email' => 'budi@example.com',
            'customer_phone' => '081355667788',
            'shipping_address' => 'Jl. Asia Afrika No. 88',
            'shipping_city' => 'Kota Bandung',
            'shipping_postal_code' => '40111',
            'shipping_method' => 'regular',
            'payment_method' => 'cod',
            'payment_status' => 'unpaid',
            'status' => 'processing',
            'subtotal_idr' => 400000,
            'shipping_cost_idr' => 20000,
            'total_idr' => 420000,
        ]);

        $this->actingAs($admin)
            ->get("/admin/orders/{$order->id}/receipt")
            ->assertOk()
            ->assertSee('KLD-2026-9003')
            ->assertSee('COD (Bayar di Tempat)')
            ->assertSee('BELUM DIBAYAR — Siapkan Tunai Rp 420.000');
    }
}
