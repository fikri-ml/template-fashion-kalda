<?php

namespace App\Services;

use App\Mail\OtpMail;
use App\Models\Member;
use App\Repositories\MemberRepository;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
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

    public const CHANNELS = ['whatsapp', 'email'];

    private const CACHE_PREFIX = 'register-otp:';

    public function __construct(
        private readonly MemberRepository $memberRepository,
        private readonly MailSettingsService $mailSettingsService,
        private readonly FonnteService $fonnteService,
        private readonly WhatsAppSettingsService $whatsAppSettingsService,
        private readonly NotificationTemplateService $notificationTemplateService,
    ) {}

    /**
     * @param  array{name: string, email: string, phone?: ?string, password: string, otp_channel?: ?string}  $validated
     * @return array{email: string, phone: ?string, channel: string, code: string, simulated: bool}
     */
    public function sendRegistrationOtp(array $validated): array
    {
        $email = strtolower(trim($validated['email']));
        $name = trim($validated['name']);
        $channel = $this->normalizeChannel($validated['otp_channel'] ?? null);
        $phone = $this->normalizePhone($validated['phone'] ?? null);

        if ($channel === 'whatsapp' && $phone === null) {
            throw ValidationException::withMessages([
                'phone' => 'Nomor WhatsApp wajib diisi jika memilih pengiriman OTP via WhatsApp.',
            ]);
        }

        if ($phone !== null && $this->memberRepository->findByPhoneVariants(AuthService::phoneVariants($phone)) !== null) {
            throw ValidationException::withMessages([
                'phone' => 'Nomor WhatsApp ini sudah terdaftar. Silakan masuk menggunakan akun Anda.',
            ]);
        }

        $code = $this->generateCode();
        $expiresAt = now()->addMinutes(self::EXPIRY_MINUTES);

        $payload = $this->buildPayload($name, $email, $phone, $validated['password'], $code, $channel, $expiresAt);
        $this->storePayload($email, $payload, $expiresAt);

        try {
            $simulated = $this->dispatchOtp($channel, $email, $phone, $name, $code);
        } catch (Throwable $exception) {
            Cache::forget($this->cacheKey($email));

            throw $exception;
        }

        return [
            'email' => $email,
            'phone' => $phone,
            'channel' => $channel,
            'code' => $code,
            'simulated' => $simulated,
        ];
    }

    /**
     * @return array{email: string, phone: ?string, channel: string, code: string, simulated: bool}
     */
    public function resendRegistrationOtp(string $email): array
    {
        $normalizedEmail = strtolower(trim($email));

        if ($this->memberRepository->findByEmail($normalizedEmail) !== null) {
            throw ValidationException::withMessages([
                'email' => 'Email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.',
            ]);
        }

        $payload = $this->getPayload($normalizedEmail);

        if ($payload === null) {
            throw ValidationException::withMessages([
                'email' => 'Data pendaftaran tidak ditemukan. Silakan isi ulang form pendaftaran.',
            ]);
        }

        $code = $this->generateCode();
        $expiresAt = now()->addMinutes(self::EXPIRY_MINUTES);
        $payload['code'] = $code;
        $payload['attempts'] = 0;
        $payload['expires_at'] = $expiresAt->toIso8601String();

        $this->storePayload($normalizedEmail, $payload, $expiresAt);

        try {
            $simulated = $this->dispatchOtp(
                (string) $payload['channel'],
                $normalizedEmail,
                $payload['phone'] ?? null,
                (string) $payload['name'],
                $code,
            );
        } catch (Throwable $exception) {
            Cache::forget($this->cacheKey($normalizedEmail));

            throw $exception;
        }

        return [
            'email' => $normalizedEmail,
            'phone' => $payload['phone'] ?? null,
            'channel' => (string) $payload['channel'],
            'code' => $code,
            'simulated' => $simulated,
        ];
    }

    public function verifyRegistrationOtp(Request $request, string $email, string $code): Member
    {
        $normalizedEmail = strtolower(trim($email));
        $payload = $this->getPayload($normalizedEmail);

        if ($payload === null) {
            throw ValidationException::withMessages([
                'code' => 'Kode OTP tidak ditemukan atau sudah digunakan. Silakan kirim ulang kode.',
            ]);
        }

        $expiresAt = Carbon::parse((string) ($payload['expires_at'] ?? ''));

        if ($expiresAt->isPast()) {
            Cache::forget($this->cacheKey($normalizedEmail));

            throw ValidationException::withMessages([
                'code' => 'Kode OTP telah kedaluwarsa. Silakan klik "Kirim Ulang Kode".',
            ]);
        }

        if ((int) ($payload['attempts'] ?? 0) >= self::MAX_ATTEMPTS) {
            throw ValidationException::withMessages([
                'code' => 'Batas percobaan OTP tercapai. Silakan kirim ulang kode baru.',
            ]);
        }

        if (! hash_equals((string) $payload['code'], trim($code))) {
            $payload['attempts'] = ((int) ($payload['attempts'] ?? 0)) + 1;
            $this->storePayload($normalizedEmail, $payload, $expiresAt);

            $remaining = max(0, self::MAX_ATTEMPTS - (int) $payload['attempts']);

            throw ValidationException::withMessages([
                'code' => $remaining > 0
                    ? "Kode OTP tidak sesuai. Sisa percobaan: {$remaining}."
                    : 'Batas percobaan OTP tercapai. Silakan kirim ulang kode baru.',
            ]);
        }

        $member = DB::transaction(function () use ($payload, $normalizedEmail): Member {
            if ($this->memberRepository->findByEmail($normalizedEmail) !== null) {
                throw ValidationException::withMessages([
                    'email' => 'Email ini sudah terdaftar.',
                ]);
            }

            return $this->memberRepository->createVerified(
                (string) $payload['name'],
                $normalizedEmail,
                (string) $payload['password_hash'],
                $payload['phone'] ?? null,
            );
        });

        Cache::forget($this->cacheKey($normalizedEmail));

        Auth::guard('member')->login($member);
        $request->session()->regenerate(false);

        return $member;
    }

    /**
     * @param  array{name: string, email: string, phone: ?string, password_hash: string, code: string, attempts: int, channel: string, expires_at: string}  $payload
     * @return array{name: string, email: string, phone: ?string, password_hash: string, code: string, attempts: int, channel: string, expires_at: string}
     */
    private function buildPayload(
        string $name,
        string $email,
        ?string $phone,
        string $password,
        string $code,
        string $channel,
        CarbonInterface $expiresAt,
    ): array {
        return [
            'name' => $name,
            'email' => $email,
            'phone' => $phone,
            'password_hash' => Hash::make($password),
            'code' => $code,
            'attempts' => 0,
            'channel' => $channel,
            'expires_at' => $expiresAt->toIso8601String(),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function storePayload(string $email, array $payload, CarbonInterface $expiresAt): void
    {
        if ($expiresAt->isPast()) {
            Cache::forget($this->cacheKey($email));

            return;
        }

        Cache::put($this->cacheKey($email), $payload, $expiresAt);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function getPayload(string $email): ?array
    {
        $payload = Cache::get($this->cacheKey($email));

        return is_array($payload) ? $payload : null;
    }

    private function cacheKey(string $email): string
    {
        return self::CACHE_PREFIX.sha1($email);
    }

    private function dispatchOtp(string $channel, string $email, ?string $phone, string $name, string $code): bool
    {
        $result = $this->notificationTemplateService->send(
            eventKey: 'register_otp',
            recipient: [
                'name' => $name,
                'email' => $email,
                'phone' => $phone,
            ],
            variables: [
                'otp' => $code,
                'expired_at' => self::EXPIRY_MINUTES.' menit',
                'expiry_minutes' => self::EXPIRY_MINUTES,
            ],
            onlyChannel: $channel === 'whatsapp' && $phone !== null ? 'whatsapp' : 'email',
            throwOnError: true,
        );

        if ($channel === 'whatsapp' && $phone !== null) {
            return (bool) ($result['whatsapp']['simulated'] ?? false);
        }

        return false;
    }

    private function dispatchWhatsAppOtp(string $phone, string $name, string $email, string $code): bool
    {
        $settings = $this->whatsAppSettingsService->getStoredSettings();
        $isConfigured = (bool) ($settings['wa_enabled'] ?? false)
            && trim((string) ($settings['wa_api_key'] ?? '')) !== '';

        if (! $isConfigured) {
            if (app()->environment('local')) {
                Log::info('Registration OTP WhatsApp simulation (gateway not configured).', [
                    'phone' => $phone,
                    'code' => $code,
                ]);

                return true;
            }

            throw ValidationException::withMessages([
                'phone' => 'Gateway WhatsApp belum aktif. Aktifkan Status WhatsApp Sender dan isi Device Token Fonnte pada Admin → Settings → Whatsapp.',
            ]);
        }

        $rendered = $this->notificationTemplateService->render('register_otp', [
            'name' => $name,
            'email' => $email,
            'otp' => $code,
            'expired_at' => self::EXPIRY_MINUTES.' menit',
        ]);

        $message = $rendered['wa_text'] ?? ("Halo {$name}, kode verifikasi KALDA Anda adalah {$code}. Kode berlaku "
            .self::EXPIRY_MINUTES.' menit. Jangan bagikan kode ini kepada siapa pun.');

        $result = $this->fonnteService->sendMessage($phone, $message, 'otp_register');

        if ($result['success']) {
            return false;
        }

        if (app()->environment('local')) {
            Log::warning('Registration OTP WhatsApp delivery failed, using local simulation.', [
                'phone' => $phone,
                'reason' => $result['message'],
            ]);

            return true;
        }

        throw ValidationException::withMessages([
            'phone' => 'Gagal mengirim kode OTP via WhatsApp. '.$result['message'],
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
                    Log::info('Registration OTP email falling back to the log mailer.', [
                        'email' => $email,
                        'host' => config('mail.mailers.smtp.host'),
                        'port' => config('mail.mailers.smtp.port'),
                    ]);

                    config(['mail.default' => 'log']);
                } else {
                    Log::warning('Registration OTP blocked: SMTP credentials are not configured.', [
                        'email' => $email,
                        'host' => config('mail.mailers.smtp.host'),
                        'port' => config('mail.mailers.smtp.port'),
                        'database_config' => $this->mailSettingsService->isDatabaseEnabled(),
                    ]);

                    throw ValidationException::withMessages([
                        'email' => $this->mailSettingsService->isDatabaseEnabled()
                            ? 'Konfigurasi SMTP belum lengkap. Buka Admin → Settings → Email Configuration, isi Mail Username dan Mail Password, lalu simpan.'
                            : 'Konfigurasi SMTP belum lengkap. Isi MAIL_USERNAME dan MAIL_PASSWORD di file .env, atau aktifkan konfigurasi database pada Admin → Settings → Email Configuration.',
                    ]);
                }
            }
        }

        $rendered = $this->notificationTemplateService->render('register_otp', [
            'name' => $name,
            'email' => $email,
            'otp' => $code,
            'expired_at' => self::EXPIRY_MINUTES.' menit',
        ]);

        try {
            Mail::to($email)->send(new OtpMail(
                $name,
                $code,
                self::EXPIRY_MINUTES,
                'register',
                $rendered['email_subject'] ?? null,
                $rendered['email_body'] ?? null,
            ));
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
                || str_contains($message, 'authentication')
                || str_contains($message, 'invalid credentials');

            throw ValidationException::withMessages([
                'email' => $isAuthError
                    ? 'Autentikasi SMTP ditolak. Periksa Mail Username dan Mail Password pada Admin → Settings → Email Configuration.'
                    : 'Gagal mengirim email OTP ke server SMTP. Periksa koneksi, Mail Host, Mail Port, dan Mail Encryption pada Admin → Settings → Email Configuration.',
            ]);
        }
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

    private function generateCode(): string
    {
        return (string) random_int(100000, 999999);
    }
}
