<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->string('tracking_number', 100)->nullable()->after('payment_status');
            $table->timestamp('shipped_at')->nullable()->after('status');
            $table->timestamp('cancelled_at')->nullable()->after('shipped_at');
            $table->timestamp('stock_restored_at')->nullable()->after('cancelled_at');
            $table->text('admin_notes')->nullable()->after('notes');
        });

        Schema::table('products', function (Blueprint $table): void {
            $table->foreignId('primary_media_id')
                ->nullable()
                ->after('primary_image')
                ->constrained('media_assets')
                ->nullOnDelete();
        });

        Schema::table('looks', function (Blueprint $table): void {
            $table->foreignId('hero_media_id')
                ->nullable()
                ->after('hero_image')
                ->constrained('media_assets')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('looks', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('hero_media_id');
        });

        Schema::table('products', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('primary_media_id');
        });

        Schema::table('orders', function (Blueprint $table): void {
            $table->dropColumn([
                'tracking_number',
                'shipped_at',
                'cancelled_at',
                'stock_restored_at',
                'admin_notes',
            ]);
        });
    }
};
