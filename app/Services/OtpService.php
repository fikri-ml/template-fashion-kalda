<?php

namespace App\Services;

use App\Mail\RegisterOtpMail;
use App\Models\RegistrationOtp;
use App\Models\User;
use App\Repositories\OtpRepository;
use App\Repositories\UserRepository;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

class OtpService
{
    public const EXPIRY_MINUTES = 5;

    public const MAX_ATTEMPTS = 5;

    public function __construct(
        private readonly OtpRepository $otpRepository,
        private readonly UserRepository $userRepository,
    ) {}

    /**
     * @param  array{name: string, email: string, password: string}  $validated
     */
    public function sendRegistrationOtp(array $validated): RegistrationOtp
    {
        $email = strtolower(trim($validated['email']));
        $code = $this->generateCode();
        $expiresAt = now()->addMinutes(self::EXPIRY_MINUTES);

        $otp = $this->otpRepository->upsertPending(
            trim($validated['name']),
            $email,
            Hash::make($validated['password']),
            $code,
            $expiresAt,
        );

        $this->dispatchOtpMail($email, $otp->name, $code);

        return $otp;
    }

    public function resendRegistrationOtp(string $email): RegistrationOtp
    {
        $normalizedEmail = strtolower(trim($email));

        if ($this->userRepository->findByEmail($normalizedEmail) !== null) {
            throw ValidationException::withMessages([
                'email' => 'Email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.',
            ]);
        }

        $otp = $this->otpRepository->findPendingByEmail($normalizedEmail);

        if ($otp === null) {
            throw ValidationException::withMessages([
                'email' => 'Data pendaftaran tidak ditemukan. Silakan isi ulang form pendaftaran.',
            ]);
        }

        $code = $this->generateCode();
        $updated = $this->otpRepository->refreshCode($otp, $code, now()->addMinutes(self::EXPIRY_MINUTES));

        $this->dispatchOtpMail($normalizedEmail, $updated->name, $code);

        return $updated;
    }

    public function verifyRegistrationOtp(Request $request, string $email, string $code): User
    {
        $normalizedEmail = strtolower(trim($email));
        $otp = $this->otpRepository->findPendingByEmail($normalizedEmail);

        if ($otp === null) {
            throw ValidationException::withMessages([
                'code' => 'Kode OTP tidak ditemukan atau sudah digunakan. Silakan kirim ulang kode.',
            ]);
        }

        if ($otp->isExpired()) {
            throw ValidationException::withMessages([
                'code' => 'Kode OTP telah kedaluwarsa. Silakan klik "Kirim Ulang Kode".',
            ]);
        }

        if ($otp->hasExceededAttempts(self::MAX_ATTEMPTS)) {
            throw ValidationException::withMessages([
                'code' => 'Batas percobaan OTP tercapai. Silakan kirim ulang kode baru.',
            ]);
        }

        if (! hash_equals($otp->code, trim($code))) {
            $this->otpRepository->incrementAttempts($otp);
            $remaining = max(0, self::MAX_ATTEMPTS - ($otp->attempts + 1));

            throw ValidationException::withMessages([
                'code' => $remaining > 0
                    ? "Kode OTP tidak sesuai. Sisa percobaan: {$remaining}."
                    : 'Batas percobaan OTP tercapai. Silakan kirim ulang kode baru.',
            ]);
        }

        $user = DB::transaction(function () use ($otp, $normalizedEmail): User {
            if ($this->userRepository->findByEmail($normalizedEmail) !== null) {
                throw ValidationException::withMessages([
                    'email' => 'Email ini sudah terdaftar.',
                ]);
            }

            $created = $this->userRepository->createVerifiedCustomer(
                $otp->name,
                $normalizedEmail,
                $otp->password_hash,
            );

            $this->otpRepository->markVerified($otp);

            return $created;
        });

        Auth::login($user);
        $request->session()->regenerate();

        return $user;
    }

    private function dispatchOtpMail(string $email, string $name, string $code): void
    {
        if (config('mail.default') === 'smtp') {
            $username = (string) config('mail.mailers.smtp.username');
            $password = (string) config('mail.mailers.smtp.password');

            if (
                trim($username) === '' ||
                trim($password) === '' ||
                $username === 'your-gmail@gmail.com' ||
                $password === 'your-16-char-app-password'
            ) {
                Log::warning('Registration OTP blocked: Gmail SMTP credentials are not configured in .env.', [
                    'email' => $email,
                    'host' => config('mail.mailers.smtp.host'),
                    'port' => config('mail.mailers.smtp.port'),
                ]);

                throw ValidationException::withMessages([
                    'email' => 'Konfigurasi Gmail SMTP belum lengkap. Isi MAIL_USERNAME dan MAIL_PASSWORD (App Password) di file .env lalu jalankan php artisan config:clear.',
                ]);
            }
        }

        try {
            Mail::to($email)->send(new RegisterOtpMail($name, $code, self::EXPIRY_MINUTES));
        } catch (Throwable $exception) {
            Log::error('Failed to send registration OTP email.', [
                'email' => $email,
                'mailer' => config('mail.default'),
                'host' => config('mail.mailers.smtp.host'),
                'port' => config('mail.mailers.smtp.port'),
                'error' => $exception->getMessage(),
                'exception' => $exception,
            ]);

            $message = strtolower($exception->getMessage());
            $isAuthError = str_contains($message, '535')
                || str_contains($message, 'username and password not accepted')
                || str_contains($message, 'authentication');

            throw ValidationException::withMessages([
                'email' => $isAuthError
                    ? 'Autentikasi Gmail SMTP ditolak. Pastikan MAIL_USERNAME dan 16-digit Google App Password di .env sudah benar.'
                    : 'Gagal mengirim email OTP ke server SMTP. Periksa koneksi internet, port 587/465, atau detail di storage/logs/laravel.log.',
            ]);
        }
    }

    private function generateCode(): string
    {
        return (string) random_int(100000, 999999);
    }
}
