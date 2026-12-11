<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notification_templates', function (Blueprint $table): void {
            $table->id();
            $table->string('key', 80)->unique();
            $table->string('name', 160);
            $table->string('description', 255);
            $table->string('icon', 40)->default('bell');
            $table->boolean('wa_enabled')->default(true);
            $table->text('wa_template');
            $table->boolean('email_enabled')->default(true);
            $table->string('email_subject', 255);
            $table->text('email_template');
            $table->json('available_variables');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_templates');
    }
};
