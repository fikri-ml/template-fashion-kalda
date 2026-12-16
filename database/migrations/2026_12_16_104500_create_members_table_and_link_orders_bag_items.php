<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('members')) {
            Schema::create('members', function (Blueprint $table): void {
                $table->id();
                $table->string('name');
                $table->string('email')->nullable()->unique();
                $table->string('phone', 32)->nullable()->unique();
                $table->timestamp('email_verified_at')->nullable();
                $table->string('password');
                $table->text('address')->nullable();
                $table->rememberToken();
                $table->timestamps();
            });
        }

        if (! Schema::hasColumn('orders', 'member_id')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->foreignId('member_id')
                    ->nullable()
                    ->after('user_id')
                    ->constrained('members')
                    ->nullOnDelete();
            });
        }

        if (! Schema::hasColumn('bag_items', 'member_id')) {
            Schema::table('bag_items', function (Blueprint $table): void {
                $table->foreignId('member_id')
                    ->nullable()
                    ->after('user_id')
                    ->constrained('members')
                    ->cascadeOnDelete();
                $table->unique(['member_id', 'product_variant_id']);
            });
        }

        Schema::table('bag_items', function (Blueprint $table): void {
            $table->unsignedBigInteger('user_id')->nullable()->change();
        });

        $nonAdminUsers = DB::table('users')
            ->where('role', '!=', 'admin')
            ->get();

        foreach ($nonAdminUsers as $legacyUser) {
            $existingMemberId = DB::table('members')
                ->where(function ($query) use ($legacyUser): void {
                    if ($legacyUser->email !== null) {
                        $query->where('email', $legacyUser->email);
                    }
                    if ($legacyUser->phone !== null) {
                        $query->orWhere('phone', $legacyUser->phone);
                    }
                })
                ->value('id');

            $memberId = $existingMemberId ?: DB::table('members')->insertGetId([
                'name' => $legacyUser->name,
                'email' => $legacyUser->email,
                'phone' => $legacyUser->phone,
                'email_verified_at' => $legacyUser->email_verified_at,
                'password' => $legacyUser->password,
                'address' => null,
                'remember_token' => $legacyUser->remember_token,
                'created_at' => $legacyUser->created_at ?? now(),
                'updated_at' => $legacyUser->updated_at ?? now(),
            ]);

            DB::table('orders')
                ->where('user_id', $legacyUser->id)
                ->update([
                    'member_id' => $memberId,
                    'user_id' => null,
                ]);

            DB::table('bag_items')
                ->where('user_id', $legacyUser->id)
                ->update([
                    'member_id' => $memberId,
                    'user_id' => null,
                ]);

            DB::table('users')->where('id', $legacyUser->id)->delete();
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('bag_items', 'member_id')) {
            Schema::table('bag_items', function (Blueprint $table): void {
                $table->dropForeign(['member_id']);
                $table->dropUnique(['member_id', 'product_variant_id']);
                $table->dropColumn('member_id');
            });
        }

        if (Schema::hasColumn('orders', 'member_id')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->dropForeign(['member_id']);
                $table->dropColumn('member_id');
            });
        }

        Schema::dropIfExists('members');
    }
};
