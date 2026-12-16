<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('users', 'phone')) {
            Schema::table('users', function (Blueprint $table): void {
                $table->string('phone', 32)->nullable()->unique()->after('email');
            });

            return;
        }

        DB::table('users')->where('phone', '')->update(['phone' => null]);

        if (! Schema::hasIndex('users', 'users_phone_unique')) {
            Schema::table('users', function (Blueprint $table): void {
                $table->unique('phone');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'phone') && Schema::hasIndex('users', 'users_phone_unique')) {
            Schema::table('users', function (Blueprint $table): void {
                $table->dropUnique('users_phone_unique');
            });
        }
    }
};
