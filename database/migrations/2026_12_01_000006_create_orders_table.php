<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table): void {
            $table->id();
            $table->string('order_number', 32)->unique();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('customer_name', 140);
            $table->string('customer_email', 160);
            $table->string('customer_phone', 32);
            $table->text('shipping_address');
            $table->string('shipping_city', 100);
            $table->string('shipping_postal_code', 20);
            $table->string('shipping_method', 40);
            $table->string('payment_method', 40);
            $table->string('payment_status', 24)->default('pending');
            $table->string('status', 24)->default('pending')->index();
            $table->unsignedBigInteger('subtotal_idr');
            $table->unsignedBigInteger('shipping_cost_idr')->default(0);
            $table->unsignedBigInteger('total_idr');
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
