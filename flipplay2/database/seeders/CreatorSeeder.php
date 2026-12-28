<?php

namespace Database\Seeders;

use App\Models\Media;
use App\Models\User;
use Illuminate\Database\Seeder;

class CreatorSeeder extends Seeder
{
    public function run(): void
    {
        // Akun Creator dibuat melalui seeder menggunakan forceFill karena `role` tidak berada di $fillable.
        $creator = User::firstOrNew(['email' => 'creator@flipplay2.test']);
        $creator->forceFill([
            'name' => 'FlipPlay2 Creator',
            'password' => 'password123',
            'role' => 'creator',
        ])->save();

        // Akun User demo biasa.
        $user = User::firstOrNew(['email' => 'user@flipplay2.test']);
        $user->forceFill([
            'name' => 'Demo User',
            'password' => 'password123',
            'role' => 'user',
        ])->save();

        // Assign media hasil seed tanpa creator_id ke akun creator.
        Media::whereNull('creator_id')->update(['creator_id' => $creator->id]);

        $firstMedia = Media::first();
        if ($firstMedia && !$user->media()->where('media_id', $firstMedia->id)->exists()) {
            $user->media()->attach($firstMedia->id);
        }
    }
}
