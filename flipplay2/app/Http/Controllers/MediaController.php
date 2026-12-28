<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreMediaRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class MediaController extends Controller
{
    private function applyCatalogFilters(Request $request)
    {
        return Media::with('creator')
            ->withCount('users')
            ->search($request->query('search'))
            ->byType($request->query('type'))
            ->byStatus($request->query('status'))
            ->byGenre($request->query('genre'))
            ->minRating($request->query('min_rating'))
            ->byYear($request->query('year'))
            ->sortBy($request->query('sort'));
    }

    private function authorizeMediaOwnership(Media $media): ?JsonResponse
    {
        $authId = auth('api')->id();
        if ($media->creator_id !== null && (int) $media->creator_id !== (int) $authId) {
            return response()->json([
                'message' => 'Forbidden. Anda hanya dapat mengubah atau menghapus media yang Anda buat.',
            ], 403);
        }

        return null;
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->query('per_page', 8), 1), 50);

        $media = $this->applyCatalogFilters($request)->paginate($perPage);

        return MediaResource::collection($media);
    }

    public function studioIndex(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max((int) $request->query('per_page', 20), 1), 50);

        $media = $this->applyCatalogFilters($request)->paginate($perPage);

        return MediaResource::collection($media);
    }

    public function studioStats(): JsonResponse
    {
        $total = Media::count();
        $avgRating = $total > 0 ? round((float) Media::avg('rating'), 1) : 0.0;
        $withCover = Media::whereNotNull('cover_path')->where('cover_path', '!=', '')->count();
        $totalCollectors = DB::table('media_user')->count();

        $byTypeRaw = Media::query()
            ->select('type', DB::raw('COUNT(*) as total'))
            ->groupBy('type')
            ->pluck('total', 'type')
            ->all();

        $byType = [
            'anime' => (int) ($byTypeRaw['anime'] ?? 0),
            'film' => (int) ($byTypeRaw['film'] ?? 0),
            'manga' => (int) ($byTypeRaw['manga'] ?? 0),
            'drama' => (int) ($byTypeRaw['drama'] ?? 0),
            'light_novel' => (int) ($byTypeRaw['light_novel'] ?? 0),
        ];

        return response()->json([
            'data' => [
                'total' => $total,
                'avg_rating' => $avgRating,
                'total_collectors' => $totalCollectors,
                'with_cover' => $withCover,
                'by_type' => $byType,
            ],
        ], 200);
    }

    public function show(Media $media): MediaResource
    {
        $media->load(['users', 'creator'])->loadCount('users');

        return new MediaResource($media);
    }

    public function store(StoreMediaRequest $request): JsonResponse
    {
        $data = $request->safe()->except(['cover', 'remove_cover']);
        $data['creator_id'] = auth('api')->id();

        if ($request->hasFile('cover')) {
            $data['cover_path'] = $request->file('cover')->store('covers', 'public');
        }

        $media = Media::create($data);
        $media->load('creator')->loadCount('users');

        return (new MediaResource($media))
            ->response()
            ->setStatusCode(201);
    }

    public function update(StoreMediaRequest $request, Media $media): MediaResource|JsonResponse
    {
        if ($denied = $this->authorizeMediaOwnership($media)) {
            return $denied;
        }

        $data = $request->safe()->except(['cover', 'remove_cover']);

        if ($request->hasFile('cover')) {
            if ($media->cover_path && Storage::disk('public')->exists($media->cover_path)) {
                Storage::disk('public')->delete($media->cover_path);
            }
            $data['cover_path'] = $request->file('cover')->store('covers', 'public');
        } elseif ($request->boolean('remove_cover')) {
            if ($media->cover_path && Storage::disk('public')->exists($media->cover_path)) {
                Storage::disk('public')->delete($media->cover_path);
            }
            $data['cover_path'] = null;
        }

        $media->update($data);
        $media->load('creator')->loadCount('users');

        return new MediaResource($media);
    }

    public function destroy(Media $media): JsonResponse
    {
        if ($denied = $this->authorizeMediaOwnership($media)) {
            return $denied;
        }

        if ($media->cover_path && Storage::disk('public')->exists($media->cover_path)) {
            Storage::disk('public')->delete($media->cover_path);
        }

        $media->delete();

        return response()->json([
            'message' => 'Media berhasil dihapus.',
        ], 200);
    }
}
