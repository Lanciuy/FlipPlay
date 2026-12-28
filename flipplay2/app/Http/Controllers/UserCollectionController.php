<?php

namespace App\Http\Controllers;

use App\Http\Requests\CollectionRequest;
use App\Http\Resources\UserResource;
use App\Models\Media;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class UserCollectionController extends Controller
{
    private function authorizeUserAccess(User $user): ?JsonResponse
    {
        $authUser = auth('api')->user();

        if (!$authUser) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if ($authUser->id !== $user->id && $authUser->role !== 'creator') {
            return response()->json([
                'message' => 'Forbidden. Anda hanya dapat mengakses koleksi milik sendiri.',
            ], 403);
        }

        return null;
    }

    public function myCollection(): UserResource
    {
        /** @var User $user */
        $user = auth('api')->user();
        $user->load('media');

        return new UserResource($user);
    }

    public function attachMine(CollectionRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = auth('api')->user();

        return $this->attachMedia($user, (int) $request->validated('media_id'));
    }

    public function detachMine(Media $media): JsonResponse
    {
        /** @var User $user */
        $user = auth('api')->user();

        return $this->detachMedia($user, $media);
    }

    public function index(User $user): UserResource|JsonResponse
    {
        if ($denied = $this->authorizeUserAccess($user)) {
            return $denied;
        }

        $user->load('media');

        return new UserResource($user);
    }

    public function attach(CollectionRequest $request, User $user): JsonResponse
    {
        if ($denied = $this->authorizeUserAccess($user)) {
            return $denied;
        }

        return $this->attachMedia($user, (int) $request->validated('media_id'));
    }

    public function detach(User $user, Media $media): JsonResponse
    {
        if ($denied = $this->authorizeUserAccess($user)) {
            return $denied;
        }

        return $this->detachMedia($user, $media);
    }

    private function attachMedia(User $user, int $mediaId): JsonResponse
    {
        if ($user->media()->where('media_id', $mediaId)->exists()) {
            return response()->json([
                'message' => 'Media sudah ada di koleksi pengguna ini.',
            ], 409);
        }

        $user->media()->attach($mediaId);
        $user->load('media');

        return response()->json([
            'message' => 'Media berhasil ditambahkan ke koleksi.',
            'data' => new UserResource($user),
        ], 201);
    }

    private function detachMedia(User $user, Media $media): JsonResponse
    {
        if (!$user->media()->where('media_id', $media->id)->exists()) {
            return response()->json([
                'message' => 'Media tidak ditemukan di koleksi pengguna ini.',
            ], 404);
        }

        $user->media()->detach($media->id);

        return response()->json([
            'message' => 'Media berhasil dihapus dari koleksi.',
        ], 200);
    }
}
