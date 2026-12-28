<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('media', function (Blueprint $table) {
            $table->index('type');
            $table->index('status');
            $table->index('rating');
            $table->index('release_year');
            $table->index('created_at');
            $table->index(['type', 'status']);
        });
    }

    public function down(): void
    {
        Schema::table('media', function (Blueprint $table) {
            $table->dropIndex(['type', 'status']);
            $table->dropIndex(['created_at']);
            $table->dropIndex(['release_year']);
            $table->dropIndex(['rating']);
            $table->dropIndex(['status']);
            $table->dropIndex(['type']);
        });
    }
};
