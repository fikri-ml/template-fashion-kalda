<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('message_logs');
        Schema::dropIfExists('contact_messages');
    }

    public function down(): void
    {
        // Legacy tables intentionally dropped.
    }
};
