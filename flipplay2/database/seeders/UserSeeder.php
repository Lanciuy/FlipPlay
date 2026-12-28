<?php

namespace Database\Seeders;

use App\Models\Media;
use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $user = User::updateOrCreate(
            ['email' => 'user@flipplay2.test'],
            [
                'name' => 'Demo User',
                'password' => 'password123',
            ]
        );

        $firstMedia = Media::first();
        if ($firstMedia && !$user->media()->where('media_id', $firstMedia->id)->exists()) {
            $user->media()->attach($firstMedia->id);
        }
    }
}
