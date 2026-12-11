<?php

namespace App\Http\Controllers;

use App\Http\Requests\Auth\ResendRegistrationOtpRequest;
use App\Http\Requests\Auth\SendRegistrationOtpRequest;
use App\Http\Requests\Auth\StorefrontLoginRequest;
use App\Http\Requests\Auth\StorefrontRegisterRequest;
use App\Http\Requests\Auth\VerifyRegistrationOtpRequest;
use App\Services\AuthService;
use App\Services\OtpService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    public function __construct(
        private readonly AuthService $authService,
        private readonly OtpService $otpService,
    ) {}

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
            return redirect()
                ->route('admin.products.index')
                ->with('success', "Selamat datang kembali, {$user->name}.");
        }

        return back()->with('success', "Selamat datang kembali, {$user->name}.");
    }

    public function register(StorefrontRegisterRequest $request): RedirectResponse
    {
        $user = $this->authService->registerCustomer($request, $request->validated());

        return back()->with('success', "Akun berhasil dibuat. Selamat datang, {$user->name}.");
    }

    public function sendRegisterOtp(SendRegistrationOtpRequest $request): RedirectResponse
    {
        $otp = $this->otpService->sendRegistrationOtp($request->validated());

        return back()->with('success', "Kode OTP 6 digit telah dikirim ke {$otp->email}.");
    }

    public function verifyRegisterOtp(VerifyRegistrationOtpRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $user = $this->otpService->verifyRegistrationOtp(
            $request,
            (string) $validated['email'],
            (string) $validated['code'],
        );

        return back()->with('success', "Akun terverifikasi. Selamat datang, {$user->name}.");
    }

    public function resendRegisterOtp(ResendRegistrationOtpRequest $request): RedirectResponse
    {
        $otp = $this->otpService->resendRegistrationOtp((string) $request->validated()['email']);

        return back()->with('success', "Kode OTP baru telah dikirim ke {$otp->email}.");
    }

    public function logout(Request $request): RedirectResponse
    {
        $this->authService->logout($request);

        return redirect()
            ->route('home')
            ->with('success', 'Anda telah keluar dari akun.');
    }
}
