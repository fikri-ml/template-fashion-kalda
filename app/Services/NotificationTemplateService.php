<?php

namespace App\Services;

use App\Mail\AdminDirectMail;
use App\Mail\OtpMail;
use App\Models\NotificationTemplate;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

class NotificationTemplateService
{
    public function __construct(
        private readonly FonnteService $fonnteService,
        private readonly MailSettingsService $mailSettingsService,
        private readonly WhatsAppSettingsService $whatsAppSettingsService,
    ) {}

    public function findOrRegisterEvent(string $eventKey): ?NotificationTemplate
    {
        $existing = NotificationTemplate::query()->where('key', $eventKey)->first();

        if ($existing !== null) {
            return $existing;
        }

        $definition = $this->eventDefinition($eventKey);

        if ($definition === null) {
            return null;
        }

        return NotificationTemplate::firstOrCreate(
            ['key' => $eventKey],
            $definition,
        );
    }

    /**
     * @param  array<string, scalar|null>  $variables
     * @return array{template: NotificationTemplate, wa_enabled: bool, wa_text: string, email_enabled: bool, email_subject: string, email_body: string}|null
     */
    public function render(string $eventKey, array $variables = []): ?array
    {
        $template = NotificationTemplate::query()->where('key', $eventKey)->first();

        if ($template === null) {
            return null;
        }

        $merged = [
            'app_name' => config('app.name', 'KALDA'),
            ...$variables,
        ];

        return [
            'template' => $template,
            'wa_enabled' => $template->wa_enabled,
            'wa_text' => $this->replacePlaceholders($template->wa_template, $merged),
            'email_enabled' => $template->email_enabled,
            'email_subject' => $this->replacePlaceholders($template->email_subject, $merged),
            'email_body' => $this->replacePlaceholders($template->email_template, $merged),
        ];
    }

    /**
     * @param  User|array{id?: ?int, name?: ?string, email?: ?string, phone?: ?string}  $recipient
     * @param  array<string, scalar|null>  $variables
     * @return array{
     *     template: ?NotificationTemplate,
     *     whatsapp: array{sent: bool, simulated: bool, message: string}|null,
     *     email: array{sent: bool, simulated: bool, message: string}|null
     * }
     */
    public function send(
        string $eventKey,
        User|array $recipient,
        array $variables = [],
        ?string $onlyChannel = null,
        bool $throwOnError = false,
    ): array {
        $template = $this->findOrRegisterEvent($eventKey);

        if ($template === null) {
            return ['template' => null, 'whatsapp' => null, 'email' => null];
        }

        $userId = $recipient instanceof User ? $recipient->id : ($recipient['id'] ?? null);
        $name = $recipient instanceof User ? $recipient->name : (string) ($recipient['name'] ?? '');
        $email = $recipient instanceof User ? $recipient->email : ($recipient['email'] ?? null);
        $phone = $recipient instanceof User ? $recipient->phone : ($recipient['phone'] ?? null);

        $mergedVariables = [
            'app_name' => config('app.name', 'KALDA'),
            'name' => $name,
            'email' => $email ?? '',
            ...$variables,
        ];

        $waText = $this->replacePlaceholders($template->wa_template, $mergedVariables);
        $emailSubject = $this->replacePlaceholders($template->email_subject, $mergedVariables);
        $emailBody = $this->replacePlaceholders($template->email_template, $mergedVariables);

        $results = [
            'template' => $template,
            'whatsapp' => null,
            'email' => null,
        ];

        $category = $this->resolveCategory($eventKey);
        $anySuccess = false;

        $shouldSendWa = ($onlyChannel === null || $onlyChannel === 'whatsapp')
            && ($onlyChannel === 'whatsapp' || $template->wa_enabled)
            && is_string($phone)
            && trim($phone) !== '';

        if ($shouldSendWa) {
            $waResult = $this->dispatchWhatsApp(
                phone: trim($phone),
                message: $waText,
                category: $category,
                userId: $userId,
                errorKey: $eventKey === 'forgot_password_otp' ? 'otp_channel' : 'phone',
                throwOnError: $throwOnError,
            );

            $results['whatsapp'] = $waResult;
            if ($waResult['sent']) {
                $anySuccess = true;
            }
        }

        $shouldSendEmail = ($onlyChannel === null || $onlyChannel === 'email')
            && ($onlyChannel === 'email' || $template->email_enabled)
            && is_string($email)
            && trim($email) !== '';

        if ($shouldSendEmail) {
            $emailResult = $this->dispatchEmail(
                eventKey: $eventKey,
                email: trim($email),
                name: $name,
                subject: $emailSubject,
                body: $emailBody,
                variables: $mergedVariables,
                category: $category,
                userId: $userId,
                errorKey: $eventKey === 'forgot_password_otp' ? 'otp_channel' : 'email',
                throwOnError: $throwOnError,
            );

            $results['email'] = $emailResult;
            if ($emailResult['sent']) {
                $anySuccess = true;
            }
        }

        if ($anySuccess) {
            $template->forceFill([
                'sent_count' => ($template->sent_count ?? 0) + 1,
                'last_sent_at' => now(),
            ])->save();
        }

        return $results;
    }

    /**
     * @return array{success: bool, message: string}
     */
    public function sendTest(NotificationTemplate $template, string $channel, string $target): array
    {
        $sampleVariables = ['app_name' => config('app.name', 'KALDA')];

        foreach ($template->available_variables ?? [] as $var) {
            if (is_array($var) && isset($var['key'])) {
                $sampleVariables[(string) $var['key']] = (string) ($var['sample'] ?? '');
            }
        }

        if ($channel === 'whatsapp') {
            $text = $this->replacePlaceholders($template->wa_template, $sampleVariables);
            $result = $this->fonnteService->sendMessage($target, $text, 'test');

            if ($result['success']) {
                $template->forceFill([
                    'sent_count' => ($template->sent_count ?? 0) + 1,
                    'last_sent_at' => now(),
                ])->save();
            }

            return [
                'success' => $result['success'],
                'message' => $result['message'],
            ];
        }

        $subject = '[TEST] '.$this->replacePlaceholders($template->email_subject, $sampleVariables);
        $body = $this->replacePlaceholders($template->email_template, $sampleVariables);

        try {
            $this->mailSettingsService->applyRuntimeConfiguration();

            Mail::to($target)->send(new AdminDirectMail(
                mailSubject: $subject,
                bodyText: $body,
                category: 'test',
            ));
        } catch (Throwable $exception) {
            return [
                'success' => false,
                'message' => 'Gagal mengirim email uji coba: '.$exception->getMessage(),
            ];
        }

        $template->forceFill([
            'sent_count' => ($template->sent_count ?? 0) + 1,
            'last_sent_at' => now(),
        ])->save();

        return [
            'success' => true,
            'message' => "Email uji coba berhasil dikirim ke {$target}.",
        ];
    }

    /**
     * @param  array<string, scalar|null>  $variables
     */
    public function replacePlaceholders(string $text, array $variables): string
    {
        $replacements = [];

        foreach ($variables as $key => $value) {
            $replacements['{'.$key.'}'] = (string) ($value ?? '');
        }

        return strtr($text, $replacements);
    }

    /**
     * @return array{sent: bool, simulated: bool, message: string}
     */
    private function dispatchWhatsApp(
        string $phone,
        string $message,
        string $category,
        ?int $userId,
        string $errorKey,
        bool $throwOnError,
    ): array {
        $settings = $this->whatsAppSettingsService->getStoredSettings();
        $isConfigured = (bool) ($settings['wa_enabled'] ?? false)
            && trim((string) ($settings['wa_api_key'] ?? '')) !== '';

        if (! $isConfigured) {
            if (app()->environment('local')) {
                Log::info('WhatsApp notification local simulation (gateway not configured).', [
                    'phone' => $phone,
                    'category' => $category,
                ]);

                return [
                    'sent' => true,
                    'simulated' => true,
                    'message' => 'Mode simulasi lokal.',
                ];
            }

            $errorMsg = $errorKey === 'phone'
                ? 'Gateway WhatsApp belum aktif. Aktifkan Status WhatsApp Sender dan isi Device Token Fonnte pada Admin → Settings → Whatsapp.'
                : 'Gateway WhatsApp belum aktif. Silakan pilih metode kirim via Email atau hubungi admin.';

            if ($throwOnError) {
                throw ValidationException::withMessages([$errorKey => $errorMsg]);
            }

            return ['sent' => false, 'simulated' => false, 'message' => $errorMsg];
        }

        $result = $this->fonnteService->sendMessage($phone, $message, $category, $userId);

        if ($result['success']) {
            return [
                'sent' => true,
                'simulated' => false,
                'message' => $result['message'],
            ];
        }

        if (app()->environment('local')) {
            Log::warning('WhatsApp notification delivery failed, using local simulation.', [
                'phone' => $phone,
                'reason' => $result['message'],
            ]);

            return [
                'sent' => true,
                'simulated' => true,
                'message' => 'Mode simulasi lokal.',
            ];
        }

        if ($throwOnError) {
            throw ValidationException::withMessages([
                $errorKey => 'Gagal mengirim kode OTP via WhatsApp. '.$result['message'],
            ]);
        }

        return ['sent' => false, 'simulated' => false, 'message' => $result['message']];
    }

    /**
     * @param  array<string, scalar|null>  $variables
     * @return array{sent: bool, simulated: bool, message: string}
     */
    private function dispatchEmail(
        string $eventKey,
        string $email,
        string $name,
        string $subject,
        string $body,
        array $variables,
        string $category,
        ?int $userId,
        string $errorKey,
        bool $throwOnError,
    ): array {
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
                    Log::info('Notification email falling back to the log mailer.', [
                        'email' => $email,
                        'event' => $eventKey,
                    ]);

                    config(['mail.default' => 'log']);
                } else {
                    $errorMsg = 'Konfigurasi SMTP belum lengkap. Hubungi admin atau pilih metode WhatsApp.';

                    if ($throwOnError) {
                        throw ValidationException::withMessages([$errorKey => $errorMsg]);
                    }

                    return ['sent' => false, 'simulated' => false, 'message' => $errorMsg];
                }
            }
        }

        try {
            if (in_array($eventKey, ['register_otp', 'forgot_password_otp'], true)) {
                $purpose = $eventKey === 'forgot_password_otp' ? 'password_reset' : 'register';
                $code = (string) ($variables['otp'] ?? '');
                $expiryMinutes = (int) ($variables['expiry_minutes'] ?? 5);

                Mail::to($email)->send(new OtpMail(
                    $name,
                    $code,
                    $expiryMinutes,
                    $purpose,
                    $subject,
                    $body,
                ));
            } else {
                Mail::to($email)->send(new AdminDirectMail(
                    mailSubject: $subject,
                    bodyText: $body,
                    category: $category,
                    targetUserId: $userId,
                ));
            }
        } catch (Throwable $exception) {
            Log::error('Failed to send notification email.', [
                'email' => $email,
                'event' => $eventKey,
                'error' => $exception->getMessage(),
            ]);

            if ($throwOnError) {
                throw ValidationException::withMessages([
                    $errorKey => 'Gagal mengirim email OTP ke server SMTP. Periksa konfigurasi email pada Admin Settings.',
                ]);
            }

            return [
                'sent' => false,
                'simulated' => false,
                'message' => 'Gagal mengirim email: '.$exception->getMessage(),
            ];
        }

        return [
            'sent' => true,
            'simulated' => false,
            'message' => "Email berhasil dikirim ke {$email}.",
        ];
    }

    private function resolveCategory(string $eventKey): string
    {
        return match ($eventKey) {
            'register_otp' => 'otp_register',
            'forgot_password_otp' => 'otp_reset',
            'order_created', 'payment_reminder', 'payment_success', 'order_cancelled' => 'order_notification',
            default => 'manual',
        };
    }

    /**
     * @return array<string, mixed>|null
     */
    private function eventDefinition(string $eventKey): ?array
    {
        $definitions = [
            'register_otp' => [
                'name' => 'Aktivasi Pendaftaran dengan OTP',
                'description' => 'Dikirim saat pelanggan baru mendaftar akun dan memerlukan verifikasi OTP 6 digit.',
                'icon' => 'user-plus',
                'wa_enabled' => true,
                'wa_template' => "Halo *{name}*,\n\nSelamat datang di *{app_name}*.\nGunakan kode OTP berikut untuk menyelesaikan pendaftaran akun ({email}):\n\n*{otp}*\n\nKode berlaku selama _{expired_at}_. Jangan bagikan kode ini kepada siapa pun.",
                'email_enabled' => true,
                'email_subject' => 'KALDA — Kode Verifikasi Registrasi',
                'email_template' => "Halo {name},\n\nGunakan kode verifikasi 6 digit berikut untuk menyelesaikan pendaftaran akun Member Archive Anda ({email}):\n\n{otp}\n\nKode ini berlaku selama {expired_at}. Jangan bagikan kode ini kepada siapa pun.",
                'available_variables' => [
                    ['key' => 'name', 'label' => 'Nama Pelanggan', 'sample' => 'Nadia Kusuma'],
                    ['key' => 'email', 'label' => 'Email Pelanggan', 'sample' => 'nadia@example.com'],
                    ['key' => 'otp', 'label' => 'Kode OTP 6 Digit', 'sample' => '482910'],
                    ['key' => 'app_name', 'label' => 'Nama Studio', 'sample' => 'KALDA'],
                    ['key' => 'expired_at', 'label' => 'Masa Berlaku', 'sample' => '5 menit'],
                ],
            ],
            'forgot_password_otp' => [
                'name' => 'Lupa Kata Sandi (Forgot Password)',
                'description' => 'Dikirim saat pengguna meminta kode verifikasi OTP untuk mengatur ulang password.',
                'icon' => 'key-round',
                'wa_enabled' => true,
                'wa_template' => "Halo *{name}*,\n\nKami menerima permintaan reset password untuk akun *{app_name}* ({email}).\nKode OTP Anda: *{otp}*\n\nKode berlaku selama _{expired_at}_. Abaikan pesan ini jika Anda tidak merasa meminta reset password.",
                'email_enabled' => true,
                'email_subject' => 'KALDA — Kode Verifikasi Reset Password',
                'email_template' => "Halo {name},\n\nGunakan kode verifikasi 6 digit berikut untuk mengatur ulang kata sandi akun Member Archive Anda ({email}):\n\n{otp}\n\nKode ini berlaku selama {expired_at}. Jangan bagikan kode ini kepada siapa pun.",
                'available_variables' => [
                    ['key' => 'name', 'label' => 'Nama Pengguna', 'sample' => 'Ferdi Hardiansyah'],
                    ['key' => 'email', 'label' => 'Email Pengguna', 'sample' => 'ferdi@example.com'],
                    ['key' => 'otp', 'label' => 'Kode OTP 6 Digit', 'sample' => '739104'],
                    ['key' => 'app_name', 'label' => 'Nama Studio', 'sample' => 'KALDA'],
                    ['key' => 'expired_at', 'label' => 'Masa Berlaku', 'sample' => '5 menit'],
                ],
            ],
            'security_otp' => [
                'name' => 'Pesan Kode OTP Keamanan',
                'description' => 'Dikirim untuk verifikasi keamanan tambahan saat perubahan data sensitif.',
                'icon' => 'shield-check',
                'wa_enabled' => true,
                'wa_template' => "Halo *{name}*,\n\nUntuk melanjutkan aksi *{action_name}* di *{app_name}*, masukkan kode keamanan:\n\n*{otp}*\n\nBerlaku _{expired_at}_. Jangan berikan kode kepada siapa pun.",
                'email_enabled' => true,
                'email_subject' => 'KALDA — Kode Keamanan Verifikasi ({action_name})',
                'email_template' => "Halo {name},\n\nUntuk melanjutkan aksi {action_name} pada akun {app_name} Anda, gunakan kode keamanan berikut:\n\n{otp}\n\nKode ini berlaku selama {expired_at}.",
                'available_variables' => [
                    ['key' => 'name', 'label' => 'Nama Pengguna', 'sample' => 'Arief Pratama'],
                    ['key' => 'otp', 'label' => 'Kode OTP 6 Digit', 'sample' => '519283'],
                    ['key' => 'action_name', 'label' => 'Nama Aksi Keamanan', 'sample' => 'Ubah Nomor WhatsApp'],
                    ['key' => 'app_name', 'label' => 'Nama Studio', 'sample' => 'KALDA'],
                    ['key' => 'expired_at', 'label' => 'Masa Berlaku', 'sample' => '5 menit'],
                ],
            ],
            'user_invitation' => [
                'name' => 'Undangan Pengguna / Admin Baru',
                'description' => 'Dikirim saat akun pengguna atau administrator baru dibuat dan diundang ke studio.',
                'icon' => 'mail-plus',
                'wa_enabled' => true,
                'wa_template' => "Halo *{name}*,\n\nAnda telah diundang bergabung di *{app_name}* sebagai _{role}_.\n\nEmail: {email}\nPassword Sementara: *{password}*\nLogin: {login_url}",
                'email_enabled' => true,
                'email_subject' => 'Undangan Akun {role} — {app_name}',
                'email_template' => "Halo {name},\n\nAkun {role} Anda di {app_name} telah siap digunakan.\n\nEmail: {email}\nPassword Sementara: {password}\nTautan Masuk: {login_url}\n\nSegera ubah password Anda setelah berhasil masuk.",
                'available_variables' => [
                    ['key' => 'name', 'label' => 'Nama Pengguna', 'sample' => 'Raka Studio'],
                    ['key' => 'email', 'label' => 'Email Login', 'sample' => 'raka@kalda.id'],
                    ['key' => 'password', 'label' => 'Password Sementara', 'sample' => 'Kalda2026!'],
                    ['key' => 'role', 'label' => 'Peran Akun', 'sample' => 'Admin'],
                    ['key' => 'login_url', 'label' => 'URL Halaman Login', 'sample' => 'https://kalda.id/admin/login'],
                    ['key' => 'app_name', 'label' => 'Nama Studio', 'sample' => 'KALDA'],
                ],
            ],
            'order_created' => [
                'name' => 'Komitmen Pembayaran / Pesanan Dibuat',
                'description' => 'Dikirim otomatis setelah pelanggan menyelesaikan checkout pesanan baru.',
                'icon' => 'shopping-bag',
                'wa_enabled' => true,
                'wa_template' => "Halo *{name}*,\n\nTerima kasih telah berbelanja di *{app_name}*.\nPesanan *{order_number}* sebesar *{total_amount}* ({payment_method}) telah kami terima.\n\nPantau status pesanan Anda di:\n{order_url}",
                'email_enabled' => true,
                'email_subject' => 'KALDA — Konfirmasi Pesanan {order_number}',
                'email_template' => "Halo {name},\n\nPesanan Anda {order_number} di {app_name} telah berhasil dibuat.\n\nTotal Tagihan: {total_amount}\nMetode Pembayaran: {payment_method}\nDetail Pesanan: {order_url}",
                'available_variables' => [
                    ['key' => 'name', 'label' => 'Nama Pelanggan', 'sample' => 'Arief Pratama'],
                    ['key' => 'order_number', 'label' => 'Nomor Pesanan', 'sample' => 'KLD-20261211-AB12'],
                    ['key' => 'total_amount', 'label' => 'Total Tagihan', 'sample' => 'Rp 1.890.000'],
                    ['key' => 'payment_method', 'label' => 'Metode Pembayaran', 'sample' => 'BCA Virtual Account'],
                    ['key' => 'order_url', 'label' => 'Link Detail Pesanan', 'sample' => 'https://kalda.id/orders/KLD-20261211-AB12'],
                    ['key' => 'app_name', 'label' => 'Nama Studio', 'sample' => 'KALDA'],
                ],
            ],
            'payment_reminder' => [
                'name' => 'Pengingat Pembayaran Pesanan',
                'description' => 'Dikirim untuk mengingatkan pelanggan agar segera menyelesaikan pembayaran.',
                'icon' => 'clock',
                'wa_enabled' => true,
                'wa_template' => "Halo *{name}*,\n\nPengingat pembayaran untuk pesanan *{order_number}* sebesar *{total_amount}* di *{app_name}*.\nMohon selesaikan sebelum _{expired_at}_.\n\nDetail: {order_url}",
                'email_enabled' => true,
                'email_subject' => 'KALDA — Pengingat Pembayaran {order_number}',
                'email_template' => "Halo {name},\n\nPesanan Anda {order_number} sebesar {total_amount} masih menunggu pembayaran.\nSilakan selesaikan pembayaran sebelum {expired_at}.\n\nDetail pesanan: {order_url}",
                'available_variables' => [
                    ['key' => 'name', 'label' => 'Nama Pelanggan', 'sample' => 'Arief Pratama'],
                    ['key' => 'order_number', 'label' => 'Nomor Pesanan', 'sample' => 'KLD-20261211-AB12'],
                    ['key' => 'total_amount', 'label' => 'Total Tagihan', 'sample' => 'Rp 1.890.000'],
                    ['key' => 'expired_at', 'label' => 'Batas Waktu Bayar', 'sample' => '12 Des 2026, 23:59 WIB'],
                    ['key' => 'order_url', 'label' => 'Link Detail Pesanan', 'sample' => 'https://kalda.id/orders/KLD-20261211-AB12'],
                    ['key' => 'app_name', 'label' => 'Nama Studio', 'sample' => 'KALDA'],
                ],
            ],
            'payment_success' => [
                'name' => 'Pembayaran Berhasil & Pesanan Diproses',
                'description' => 'Dikirim saat status pembayaran pesanan terkonfirmasi lunas (paid).',
                'icon' => 'check-circle',
                'wa_enabled' => true,
                'wa_template' => "Halo *{name}*,\n\nPembayaran untuk pesanan *{order_number}* sebesar *{total_amount}* telah kami terima.\nTim *{app_name}* sedang menyiapkan paket Anda untuk pengiriman.",
                'email_enabled' => true,
                'email_subject' => 'KALDA — Pembayaran Diterima ({order_number})',
                'email_template' => "Halo {name},\n\nTerima kasih! Pembayaran Anda untuk pesanan {order_number} sebesar {total_amount} telah terkonfirmasi.\nTim {app_name} sedang memproses pesanan Anda.",
                'available_variables' => [
                    ['key' => 'name', 'label' => 'Nama Pelanggan', 'sample' => 'Arief Pratama'],
                    ['key' => 'order_number', 'label' => 'Nomor Pesanan', 'sample' => 'KLD-20261211-AB12'],
                    ['key' => 'total_amount', 'label' => 'Total Pembayaran', 'sample' => 'Rp 1.890.000'],
                    ['key' => 'app_name', 'label' => 'Nama Studio', 'sample' => 'KALDA'],
                ],
            ],
            'order_cancelled' => [
                'name' => 'Pembatalan Pesanan (Cancel)',
                'description' => 'Dikirim saat pesanan dibatalkan dan stok item dikembalikan ke katalog.',
                'icon' => 'x-circle',
                'wa_enabled' => true,
                'wa_template' => "Halo *{name}*,\n\nPesanan *{order_number}* di *{app_name}* telah dibatalkan.\nAlasan: _{cancel_reason}_\n\nHubungi tim kami jika Anda membutuhkan bantuan lebih lanjut.",
                'email_enabled' => true,
                'email_subject' => 'KALDA — Pembatalan Pesanan {order_number}',
                'email_template' => "Halo {name},\n\nKami informasikan bahwa pesanan {order_number} di {app_name} telah dibatalkan.\nAlasan pembatalan: {cancel_reason}\n\nJika ada pertanyaan, silakan balas email ini.",
                'available_variables' => [
                    ['key' => 'name', 'label' => 'Nama Pelanggan', 'sample' => 'Arief Pratama'],
                    ['key' => 'order_number', 'label' => 'Nomor Pesanan', 'sample' => 'KLD-20261211-AB12'],
                    ['key' => 'cancel_reason', 'label' => 'Alasan Pembatalan', 'sample' => 'Batas waktu pembayaran telah berakhir'],
                    ['key' => 'app_name', 'label' => 'Nama Studio', 'sample' => 'KALDA'],
                ],
            ],
        ];

        return $definitions[$eventKey] ?? null;
    }
}
