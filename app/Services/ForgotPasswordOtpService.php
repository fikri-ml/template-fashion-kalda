<?php

namespace App\Services;

use App\Mail\OtpMail;
use App\Models\Member;
use App\Models\User;
use App\Repositories\MemberRepository;
use App\Repositories\UserRepository;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class ForgotPasswordOtpService
{
    public const OTP_EXPIRY_MINUTES = 5;

    public const RESET_TOKEN_EXPIRY_MINUTES = 10;

    public const MAX_ATTEMPTS = 5;

    public const CHANNELS = ['whatsapp', 'email'];

    private const OTP_CACHE_PREFIX = 'forgot-password-otp:';

    private const TOKEN_CACHE_PREFIX = 'forgot-password-token:';

    public function __construct(
        private readonly UserRepository $userRepository,
        private readonly MemberRepository $memberRepository,
        private readonly MailSettingsService $mailSettingsService,
        private readonly FonnteService $fonnteService,
        private readonly WhatsAppSettingsService $whatsAppSettingsService,
        private readonly NotificationTemplateService $notificationTemplateService,
    ) {}

    /**
     * @return array{user_id: int, channel: string, masked_target: string, code: string, simulated: bool}
     */
    public function sendOtp(string $identifier, string $channel): array
    {
        $normalizedChannel = $this->normalizeChannel($channel);
        $user = $this->findUserByIdentifier($identifier);

        if ($user === null) {
            throw ValidationException::withMessages([
                'identifier' => 'Akun dengan email atau nomor WhatsApp tersebut tidak ditemukan.',
            ]);
        }

        $normalizedPhone = $this->normalizePhone($user->phone);

        if ($normalizedChannel === 'whatsapp' && $normalizedPhone === null) {
            throw ValidationException::withMessages([
                'otp_channel' => 'Akun ini belum memiliki nomor WhatsApp tersimpan. Silakan pilih metode kirim via Email.',
            ]);
        }

        $code = $this->generateCode();
        $expiresAt = now()->addMinutes(self::OTP_EXPIRY_MINUTES);

        $payload = [
            'user_id' => $user->id,
            'email' => $user->email,
            'phone' => $normalizedPhone,
            'channel' => $normalizedChannel,
            'code' => $code,
            'attempts' => 0,
            'expires_at' => $expiresAt->toIso8601String(),
        ];

        $this->storeOtpPayload($user->id, $payload, $expiresAt);

        try {
            $simulated = $this->dispatchOtp($normalizedChannel, $user, $normalizedPhone, $code);
        } catch (Throwable $exception) {
            Cache::forget($this->otpCacheKey($user->id));

            throw $exception;
        }

        $maskedTarget = $normalizedChannel === 'whatsapp'
            ? $this->maskPhone((string) $normalizedPhone)
            : $this->maskEmail((string) $user->email);

        return [
            'user_id' => $user->id,
            'channel' => $normalizedChannel,
            'masked_target' => $maskedTarget,
            'code' => $code,
            'simulated' => $simulated,
        ];
    }

    /**
     * @return array{reset_token: string, user_id: int}
     */
    public function verifyOtp(string $identifier, string $otp): array
    {
        $user = $this->findUserByIdentifier($identifier);

        if ($user === null) {
            throw ValidationException::withMessages([
                'otp' => 'Akun tidak ditemukan. Silakan periksa kembali email atau nomor WhatsApp Anda.',
            ]);
        }

        $payload = $this->getOtpPayload($user->id);

        if ($payload === null) {
            throw ValidationException::withMessages([
                'otp' => 'Kode OTP tidak ditemukan atau sudah digunakan. Silakan kirim ulang kode.',
            ]);
        }

        $expiresAt = Carbon::parse((string) ($payload['expires_at'] ?? ''));

        if ($expiresAt->isPast()) {
            Cache::forget($this->otpCacheKey($user->id));

            throw ValidationException::withMessages([
                'otp' => 'Kode OTP telah kedaluwarsa. Silakan klik "Kirim Ulang Kode".',
            ]);
        }

        if ((int) ($payload['attempts'] ?? 0) >= self::MAX_ATTEMPTS) {
            Cache::forget($this->otpCacheKey($user->id));

            throw ValidationException::withMessages([
                'otp' => 'Batas percobaan OTP tercapai. Silakan kirim ulang kode baru.',
            ]);
        }

        if (! hash_equals((string) $payload['code'], trim($otp))) {
            $attempts = ((int) ($payload['attempts'] ?? 0)) + 1;

            if ($attempts >= self::MAX_ATTEMPTS) {
                Cache::forget($this->otpCacheKey($user->id));

                throw ValidationException::withMessages([
                    'otp' => 'Batas percobaan OTP tercapai (5x salah). Kode OTP telah dihanguskan, silakan kirim ulang kode baru.',
                ]);
            }

            $payload['attempts'] = $attempts;
            $this->storeOtpPayload($user->id, $payload, $expiresAt);

            $remaining = self::MAX_ATTEMPTS - $attempts;

            throw ValidationException::withMessages([
                'otp' => "Kode OTP tidak sesuai. Sisa percobaan: {$remaining}.",
            ]);
        }

        Cache::forget($this->otpCacheKey($user->id));

        $resetToken = Str::random(64);
        $tokenExpiresAt = now()->addMinutes(self::RESET_TOKEN_EXPIRY_MINUTES);

        Cache::put($this->tokenCacheKey($resetToken), [
            'user_id' => $user->id,
            'expires_at' => $tokenExpiresAt->toIso8601String(),
        ], $tokenExpiresAt);

        return [
            'reset_token' => $resetToken,
            'user_id' => $user->id,
        ];
    }

    public function resetPassword(string $identifier, string $resetToken, string $password): User|Member
    {
        $user = $this->findUserByIdentifier($identifier);
        $tokenPayload = Cache::get($this->tokenCacheKey($resetToken));

        if ($user === null || ! is_array($tokenPayload)) {
            throw ValidationException::withMessages([
                'reset_token' => 'Sesi reset password tidak valid atau sudah kedaluwarsa. Silakan ulangi verifikasi OTP.',
            ]);
        }

        $expiresAt = Carbon::parse((string) ($tokenPayload['expires_at'] ?? ''));

        if ($expiresAt->isPast() || (int) ($tokenPayload['user_id'] ?? 0) !== $user->id) {
            Cache::forget($this->tokenCacheKey($resetToken));

            throw ValidationException::withMessages([
                'reset_token' => 'Sesi reset password telah kedaluwarsa. Silakan ulangi verifikasi OTP.',
            ]);
        }

        if ($user instanceof Member) {
            $this->memberRepository->updatePassword($user, $password);
        } else {
            $this->userRepository->updatePassword($user, $password);
        }

        Cache::forget($this->tokenCacheKey($resetToken));

        return $user;
    }

    private function findUserByIdentifier(string $identifier): User|Member|null
    {
        $trimmed = trim($identifier);

        if ($trimmed === '') {
            return null;
        }

        if (str_contains($trimmed, '@')) {
            $email = strtolower($trimmed);

            return $this->memberRepository->findByEmail($email)
                ?? $this->userRepository->findByEmail($email);
        }

        $variants = $this->phoneVariants($trimmed);

        return $this->memberRepository->findByPhoneVariants($variants)
            ?? $this->userRepository->findByPhoneVariants($variants);
    }

    /**
     * @return array<int, string>
     */
    private function phoneVariants(string $raw): array
    {
        $digits = preg_replace('/\D+/', '', $raw) ?? '';

        if ($digits === '') {
            return [];
        }

        $normalized62 = $this->normalizePhone($digits);
        $variants = [$digits];

        if ($normalized62 !== null) {
            $variants[] = $normalized62;
            $variants[] = '+'.$normalized62;

            if (str_starts_with($normalized62, '62')) {
                $variants[] = '0'.substr($normalized62, 2);
            }
        }

        return array_values(array_unique(array_filter($variants)));
    }

    private function dispatchOtp(string $channel, User|Member $user, ?string $phone, string $code): bool
    {
        $recipient = [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $phone,
        ];

        $result = $this->notificationTemplateService->send(
            eventKey: 'forgot_password_otp',
            recipient: $recipient,
            variables: [
                'otp' => $code,
                'expired_at' => self::OTP_EXPIRY_MINUTES.' menit',
                'expiry_minutes' => self::OTP_EXPIRY_MINUTES,
            ],
            onlyChannel: $channel === 'whatsapp' && $phone !== null ? 'whatsapp' : 'email',
            throwOnError: true,
        );

        if ($channel === 'whatsapp' && $phone !== null) {
            return (bool) ($result['whatsapp']['simulated'] ?? false);
        }

        return false;
    }

    private function dispatchWhatsAppOtp(string $phone, string $name, string $email, string $code, int $userId): bool
    {
        $settings = $this->whatsAppSettingsService->getStoredSettings();
        $isConfigured = (bool) ($settings['wa_enabled'] ?? false)
            && trim((string) ($settings['wa_api_key'] ?? '')) !== '';

        if (! $isConfigured) {
            if (app()->environment('local')) {
                Log::info('Forgot password OTP WhatsApp simulation (gateway not configured).', [
                    'phone' => $phone,
                    'code' => $code,
                ]);

                return true;
            }

            throw ValidationException::withMessages([
                'otp_channel' => 'Gateway WhatsApp belum aktif. Silakan pilih metode kirim via Email atau hubungi admin.',
            ]);
        }

        $rendered = $this->notificationTemplateService->render('forgot_password_otp', [
            'name' => $name,
            'email' => $email,
            'otp' => $code,
            'expired_at' => self::OTP_EXPIRY_MINUTES.' menit',
        ]);

        $message = $rendered['wa_text'] ?? ("Halo {$name}, kode OTP reset password KALDA Anda adalah {$code}. Kode berlaku "
            .self::OTP_EXPIRY_MINUTES.' menit. Jangan bagikan kode ini kepada siapa pun.');

        $result = $this->fonnteService->sendMessage($phone, $message, 'otp_reset', $userId);

        if ($result['success']) {
            return false;
        }

        if (app()->environment('local')) {
            Log::warning('Forgot password OTP WhatsApp delivery failed, using local simulation.', [
                'phone' => $phone,
                'reason' => $result['message'],
            ]);

            return true;
        }

        throw ValidationException::withMessages([
            'otp_channel' => 'Gagal mengirim kode OTP via WhatsApp. '.$result['message'],
        ]);
    }

    private function dispatchOtpMail(string $email, string $name, string $code): void
    {
        $this->mailSettingsService->applyRuntimeConfiguration();

        if (config('mail.default') === 'smtp') {
            $username = trim((string) config('mail.mailers.smtp.username'));
            $password = trim((string) config('mail.mailers.smtp.password'));

            if (
                $username === '' ||
                $password === '' ||
                $username === 'your-gmail@gmail.com' ||
                $password === 'your-16-char-app-password'
            ) {
                if (app()->environment('local')) {
                    Log::info('Forgot password OTP email falling back to the log mailer.', [
                        'email' => $email,
                        'host' => config('mail.mailers.smtp.host'),
                        'port' => config('mail.mailers.smtp.port'),
                    ]);

                    config(['mail.default' => 'log']);
                } else {
                    throw ValidationException::withMessages([
                        'otp_channel' => 'Konfigurasi SMTP belum lengkap. Hubungi admin atau pilih metode WhatsApp.',
                    ]);
                }
            }
        }

        $rendered = $this->notificationTemplateService->render('forgot_password_otp', [
            'name' => $name,
            'email' => $email,
            'otp' => $code,
            'expired_at' => self::OTP_EXPIRY_MINUTES.' menit',
        ]);

        try {
            Mail::to($email)->send(new OtpMail(
                $name,
                $code,
                self::OTP_EXPIRY_MINUTES,
                'password_reset',
                $rendered['email_subject'] ?? null,
                $rendered['email_body'] ?? null,
            ));
        } catch (Throwable $exception) {
            Log::error('Failed to send forgot password OTP email.', [
                'email' => $email,
                'mailer' => config('mail.default'),
                'error' => $exception->getMessage(),
            ]);

            throw ValidationException::withMessages([
                'otp_channel' => 'Gagal mengirim email OTP ke server SMTP. Periksa konfigurasi email pada Admin Settings.',
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function storeOtpPayload(int $userId, array $payload, CarbonInterface $expiresAt): void
    {
        if ($expiresAt->isPast()) {
            Cache::forget($this->otpCacheKey($userId));

            return;
        }

        Cache::put($this->otpCacheKey($userId), $payload, $expiresAt);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function getOtpPayload(int $userId): ?array
    {
        $payload = Cache::get($this->otpCacheKey($userId));

        return is_array($payload) ? $payload : null;
    }

    private function otpCacheKey(int $userId): string
    {
        return self::OTP_CACHE_PREFIX.$userId;
    }

    private function tokenCacheKey(string $resetToken): string
    {
        return self::TOKEN_CACHE_PREFIX.hash('sha256', $resetToken);
    }

    private function normalizeChannel(?string $channel): string
    {
        $value = is_string($channel) ? strtolower(trim($channel)) : '';

        return in_array($value, self::CHANNELS, true) ? $value : 'email';
    }

    private function normalizePhone(?string $phone): ?string
    {
        $digits = preg_replace('/\D+/', '', (string) $phone);

        if ($digits === null || $digits === '') {
            return null;
        }

        if (str_starts_with($digits, '0')) {
            return '62'.substr($digits, 1);
        }

        if (str_starts_with($digits, '8')) {
            return '62'.$digits;
        }

        if (str_starts_with($digits, '620')) {
            return '62'.substr($digits, 3);
        }

        return $digits;
    }

    private function maskPhone(string $normalized62): string
    {
        $display = str_starts_with($normalized62, '62')
            ? '0'.substr($normalized62, 2)
            : $normalized62;

        $len = strlen($display);
        if ($len <= 6) {
            return substr($display, 0, 2).'****';
        }

        return substr($display, 0, 4).str_repeat('*', max(4, $len - 8)).substr($display, -4);
    }

    private function maskEmail(string $email): string
    {
        $parts = explode('@', $email, 2);
        if (count($parts) !== 2) {
            return '***';
        }

        [$local, $domain] = $parts;
        $visible = substr($local, 0, min(3, strlen($local)));

        return "{$visible}***@{$domain}";
    }

    private function generateCode(): string
    {
        return (string) random_int(100000, 999999);
    }
}
