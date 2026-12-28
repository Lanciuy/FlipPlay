<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MediaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $coverUrl = null;
        if ($this->cover_path) {
            $path = 'storage/' . ltrim($this->cover_path, '/');
            $root = rtrim($request->getSchemeAndHttpHost() . $request->getBasePath(), '/');
            $coverUrl = $root ? ($root . '/' . $path) : asset($path);
        }

        return [
            'id' => $this->id,
            'title' => $this->title,
            'type' => $this->type,
            'genre' => $this->genre,
            'synopsis' => $this->synopsis,
            'rating' => (float) $this->rating,
            'release_year' => $this->release_year,
            'episodes_or_chapters' => $this->episodes_or_chapters,
            'status' => $this->status,
            'cover_path' => $this->cover_path,
            'cover_url' => $coverUrl,
            'creator_id' => $this->creator_id,
            'creator' => new PublicUserResource($this->whenLoaded('creator')),
            'collectors_count' => $this->whenCounted('users'),
            'users' => PublicUserResource::collection($this->whenLoaded('users')),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
