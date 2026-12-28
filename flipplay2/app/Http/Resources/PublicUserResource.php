<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Resource publik non-sensitif untuk relasi creator & kolektor pada endpoint katalog.
 * Sengaja tidak mengekspos `email` untuk mencegah kebocoran PII pada endpoint publik.
 */
class PublicUserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'role' => $this->role,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
