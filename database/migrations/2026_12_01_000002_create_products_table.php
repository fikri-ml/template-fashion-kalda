<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table): void {
            $table->id();
            $table->string('sku', 64)->unique();
            $table->string('name', 160);
            $table->string('slug', 180)->unique();
            $table->string('category', 60)->index();
            $table->string('eyebrow', 80);
            $table->text('description')->nullable();
            $table->unsignedBigInteger('price_idr');
            $table->string('primary_image', 255);
            $table->json('gallery_images');
            $table->boolean('is_featured_sneaker')->default(false)->index();
            $table->boolean('is_active')->default(true)->index();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
