<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('notification_templates', function (Blueprint $table): void {
            $table->unsignedInteger('sent_count')->default(0)->after('available_variables');
            $table->timestamp('last_sent_at')->nullable()->after('sent_count');
        });
    }

    public function down(): void
    {
        Schema::table('notification_templates', function (Blueprint $table): void {
            $table->dropColumn(['sent_count', 'last_sent_at']);
        });
    }
};
