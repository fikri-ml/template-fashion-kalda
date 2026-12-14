<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            if (! Schema::hasColumn('products', 'weight')) {
                $table->unsignedInteger('weight')->nullable()->default(300)->after('price_idr');
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'shipping_courier')) {
                $table->string('shipping_courier', 50)->nullable()->after('shipping_method');
            }
            if (! Schema::hasColumn('orders', 'shipping_service')) {
                $table->string('shipping_service', 100)->nullable()->after('shipping_courier');
            }
            if (! Schema::hasColumn('orders', 'shipping_etd')) {
                $table->string('shipping_etd', 50)->nullable()->after('shipping_service');
            }
            if (! Schema::hasColumn('orders', 'shipping_cost')) {
                $table->unsignedInteger('shipping_cost')->default(0)->after('shipping_etd');
            }
            if (! Schema::hasColumn('orders', 'shipping_destination')) {
                $table->text('shipping_destination')->nullable()->after('shipping_cost');
            }
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            if (Schema::hasColumn('products', 'weight')) {
                $table->dropColumn('weight');
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            $columns = array_filter([
                Schema::hasColumn('orders', 'shipping_courier') ? 'shipping_courier' : null,
                Schema::hasColumn('orders', 'shipping_service') ? 'shipping_service' : null,
                Schema::hasColumn('orders', 'shipping_etd') ? 'shipping_etd' : null,
                Schema::hasColumn('orders', 'shipping_cost') ? 'shipping_cost' : null,
                Schema::hasColumn('orders', 'shipping_destination') ? 'shipping_destination' : null,
            ]);

            if (count($columns) > 0) {
                $table->dropColumn($columns);
            }
        });
    }
};
