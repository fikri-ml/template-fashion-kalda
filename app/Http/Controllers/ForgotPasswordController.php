<?php

namespace App\Http\Controllers;

use App\Http\Requests\Auth\ResetForgotPasswordRequest;
use App\Http\Requests\Auth\SendForgotPasswordOtpRequest;
use App\Http\Requests\Auth\VerifyForgotPasswordOtpRequest;
use App\Services\ForgotPasswordOtpService;
use Illuminate\Http\RedirectResponse;

class ForgotPasswordController extends Controller
{
    public function __construct(
        private readonly ForgotPasswordOtpService $forgotPasswordOtpService,
    ) {}

    public function sendOtp(SendForgotPasswordOtpRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $result = $this->forgotPasswordOtpService->sendOtp(
            (string) $validated['identifier'],
            (string) $validated['otp_channel'],
        );

        $channelLabel = $result['channel'] === 'whatsapp' ? 'WhatsApp' : 'Email';

        $message = $result['simulated']
            ? "Mode simulasi lokal. Kode OTP reset password Anda: {$result['code']} (tujuan {$channelLabel} {$result['masked_target']})."
            : "Kode OTP 6 digit telah dikirim ke {$channelLabel} {$result['masked_target']}.";

        return back()
            ->with('success', $message)
            ->with('forgot_password', [
                'step' => 'otp',
                'channel' => $result['channel'],
                'masked_target' => $result['masked_target'],
            ]);
    }

    public function verifyOtp(VerifyForgotPasswordOtpRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $result = $this->forgotPasswordOtpService->verifyOtp(
            (string) $validated['identifier'],
            (string) $validated['otp'],
        );

        return back()
            ->with('success', 'Kode OTP terverifikasi. Silakan buat password baru Anda.')
            ->with('forgot_password', [
                'step' => 'reset',
                'reset_token' => $result['reset_token'],
            ]);
    }

    public function reset(ResetForgotPasswordRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $this->forgotPasswordOtpService->resetPassword(
            (string) $validated['identifier'],
            (string) $validated['reset_token'],
            (string) $validated['password'],
        );

        return back()
            ->with('success', 'Password berhasil diperbarui. Silakan masuk dengan password baru Anda.')
            ->with('forgot_password', [
                'step' => 'done',
            ]);
    }
}
