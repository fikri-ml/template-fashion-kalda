<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('product_variants', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->string('size_label', 16);
            $table->unsignedInteger('stock')->default(0);
            $table->unsignedBigInteger('price_override_idr')->nullable();
            $table->boolean('is_available')->default(true);
            $table->timestamps();

            $table->unique(['product_id', 'size_label']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('product_variants');
    }
};
