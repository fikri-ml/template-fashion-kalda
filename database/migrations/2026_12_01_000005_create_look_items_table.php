<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('look_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('look_id')->constrained('looks')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->foreignId('default_variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
            $table->decimal('pin_x', 5, 2)->default(50.00);
            $table->decimal('pin_y', 5, 2)->default(50.00);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->unique(['look_id', 'product_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('look_items');
    }
};
