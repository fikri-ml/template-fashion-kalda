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

        $member = $this->authService->attemptLogin(
            $request,
            (string) $validated['email'],
            (string) $validated['password'],
            (bool) ($validated['remember'] ?? false),
        );

        $intended = $request->session()->pull('url.intended');
        if (is_string($intended) && $intended !== '') {
            return redirect()
                ->to($intended)
                ->with('success', "Selamat datang kembali, {$member->name}.");
        }

        return back()->with('success', "Selamat datang kembali, {$member->name}.");
    }

    public function register(StorefrontRegisterRequest $request): RedirectResponse
    {
        $user = $this->authService->registerCustomer($request, $request->validated());

        $intended = $request->session()->pull('url.intended');
        if (is_string($intended) && $intended !== '') {
            return redirect()
                ->to($intended)
                ->with('success', "Akun berhasil dibuat. Selamat datang, {$user->name}.");
        }

        return back()->with('success', "Akun berhasil dibuat. Selamat datang, {$user->name}.");
    }

    public function sendRegisterOtp(SendRegistrationOtpRequest $request): RedirectResponse
    {
        $otp = $this->otpService->sendRegistrationOtp($request->validated());

        return back()->with('success', $this->otpDeliveryMessage($otp, false));
    }

    public function verifyRegisterOtp(VerifyRegistrationOtpRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $user = $this->otpService->verifyRegistrationOtp(
            $request,
            (string) $validated['email'],
            (string) $validated['code'],
        );

        $intended = $request->session()->pull('url.intended');
        if (is_string($intended) && $intended !== '') {
            return redirect()
                ->to($intended)
                ->with('success', "Akun berhasil dibuat. Selamat datang, {$user->name}.");
        }

        return back()->with('success', "Akun berhasil dibuat. Selamat datang, {$user->name}.");
    }

    public function resendRegisterOtp(ResendRegistrationOtpRequest $request): RedirectResponse
    {
        $otp = $this->otpService->resendRegistrationOtp((string) $request->validated()['email']);

        return back()->with('success', $this->otpDeliveryMessage($otp, true));
    }

    /**
     * @param  array{email: string, phone: ?string, channel: string, code: string, simulated: bool}  $otp
     */
    private function otpDeliveryMessage(array $otp, bool $isResend): string
    {
        $destination = $otp['channel'] === 'whatsapp'
            ? 'WhatsApp '.$otp['phone']
            : 'email '.$otp['email'];

        if ($otp['simulated']) {
            $prefix = $isResend ? 'Mode simulasi lokal (kode baru).' : 'Mode simulasi lokal.';

            return "{$prefix} Kode OTP Anda: {$otp['code']} — pengiriman via {$destination} belum aktif.";
        }

        $prefix = $isResend ? 'Kode OTP baru' : 'Kode OTP 6 digit';

        return "{$prefix} telah dikirim ke {$destination}.";
    }

    public function logout(Request $request): RedirectResponse
    {
        $this->authService->logout($request);

        return redirect()
            ->route('home')
            ->with('success', 'Anda telah keluar dari akun.');
    }
}
