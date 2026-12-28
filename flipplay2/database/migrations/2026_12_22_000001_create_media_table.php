<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('media', function (Blueprint $table) {
            $table->id();
            $table->string('title')->unique();
            $table->string('type', 30); // anime, manga, drama, light_novel
            $table->string('genre');
            $table->text('synopsis')->nullable();
            $table->decimal('rating', 3, 1)->default(0.0);
            $table->unsignedSmallInteger('release_year')->nullable();
            $table->unsignedInteger('episodes_or_chapters')->nullable();
            $table->string('status', 30)->default('ongoing'); // ongoing, completed, upcoming
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('media');
    }
};
