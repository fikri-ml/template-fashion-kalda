<?php

namespace App\Http\Controllers;

use App\Http\Requests\Auth\StorefrontLoginRequest;
use App\Http\Requests\Auth\StorefrontRegisterRequest;
use App\Services\AuthService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    public function __construct(private readonly AuthService $authService) {}

    public function login(StorefrontLoginRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $user = $this->authService->attemptLogin(
            $request,
            (string) $validated['email'],
            (string) $validated['password'],
            (bool) ($validated['remember'] ?? false),
            $validated['role'] ?? null,
        );

        if ($user->isAdmin()) {
            return redirect()->route('admin.products.index');
        }

        return back()->with('success', "Selamat datang kembali, {$user->name}.");
    }

    public function register(StorefrontRegisterRequest $request): RedirectResponse
    {
        $user = $this->authService->registerCustomer($request, $request->validated());

        return back()->with('success', "Akun berhasil dibuat. Selamat datang, {$user->name}.");
    }

    public function logout(Request $request): RedirectResponse
    {
        $this->authService->logout($request);

        return redirect()->route('home');
    }
}
