<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\UserCollectionController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// PUBLIC ROUTES (Tanpa Autentikasi)
// =========================================================================
Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:15,1');
    Route::post('refresh', [AuthController::class, 'refresh'])->middleware('throttle:30,1');
});

Route::apiResource('media', MediaController::class)
    ->parameters(['media' => 'media'])
    ->only(['index', 'show']);

// =========================================================================
// PROTECTED ROUTES (Wajib Token JWT Valid)
// =========================================================================
Route::middleware('auth:api')->group(function () {
    // Auth endpoints untuk pengguna yang sedang login
    Route::prefix('auth')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
    });

    // Koleksi pribadi pengguna yang sedang login
    Route::get('collection', [UserCollectionController::class, 'myCollection']);
    Route::post('collection', [UserCollectionController::class, 'attachMine']);
    Route::delete('collection/{media}', [UserCollectionController::class, 'detachMine']);

    // Kompatibilitas endpoint koleksi Modul 4 (dilindungi auth & kepemilikan)
    Route::get('users/{user}/collection', [UserCollectionController::class, 'index']);
    Route::post('users/{user}/collection', [UserCollectionController::class, 'attach']);
    Route::delete('users/{user}/collection/{media}', [UserCollectionController::class, 'detach']);

    // =====================================================================
    // CREATOR STUDIO ROUTES (Wajib JWT + Role 'creator')
    // =====================================================================
    Route::middleware('role:creator')->group(function () {
        Route::prefix('creator')->group(function () {
            Route::get('stats', [MediaController::class, 'studioStats']);
            Route::get('media', [MediaController::class, 'studioIndex']);
            Route::post('media', [MediaController::class, 'store']);
            Route::get('media/{media}', [MediaController::class, 'show']);
            Route::match(['put', 'patch'], 'media/{media}', [MediaController::class, 'update']);
            Route::delete('media/{media}', [MediaController::class, 'destroy']);
        });

        // Endpoint write /api/media juga wajib role creator
        Route::apiResource('media', MediaController::class)
            ->parameters(['media' => 'media'])
            ->except(['index', 'show']);
    });
});
