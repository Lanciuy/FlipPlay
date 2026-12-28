<?php

namespace App\Http\Controllers;

use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use PHPOpenSourceSaver\JWTAuth\Exceptions\JWTException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        // Sengaja tidak membaca field `role` dari request agar role selalu default 'user'.
        $user = User::create([
            'name' => $request->validated('name'),
            'email' => $request->validated('email'),
            'password' => $request->validated('password'),
        ]);

        // Refresh agar nilai default kolom `role` dari database ikut muncul di respons.
        $user->refresh();

        return response()->json([
            'message' => 'User registered successfully',
            'user' => new UserResource($user),
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->only('email', 'password');

        $token = auth('api')->attempt($credentials);

        if (!$token) {
            return response()->json([
                'message' => 'Email atau password salah.',
            ], 401);
        }

        return response()->json([
            'message' => 'Login successfully',
            'user' => new UserResource(auth('api')->user()),
            'token' => $token,
            'expires_in' => auth('api')->getTTL() * 60,
        ], 200);
    }

    public function refresh(): JsonResponse
    {
        try {
            $newToken = auth('api')->refresh();
            $user = auth('api')->setToken($newToken)->user();

            if (!$user) {
                return response()->json([
                    'message' => 'Token tidak dapat diperbarui. Silakan login kembali.',
                ], 401);
            }

            return response()->json([
                'message' => 'Token refreshed successfully',
                'user' => new UserResource($user),
                'token' => $newToken,
                'expires_in' => auth('api')->getTTL() * 60,
            ], 200);
        } catch (JWTException) {
            return response()->json([
                'message' => 'Token tidak dapat diperbarui. Silakan login kembali.',
            ], 401);
        }
    }

    public function me(): JsonResponse
    {
        return response()->json([
            'user' => new UserResource(auth('api')->user()),
        ], 200);
    }

    public function logout(): JsonResponse
    {
        auth('api')->logout();

        return response()->json([
            'message' => 'Successfully logged out',
        ], 200);
    }
}
