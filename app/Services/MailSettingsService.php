<?php

namespace App\Services;

use App\Repositories\CmsRepository;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Throwable;

class MailSettingsService
{
    public const GROUP = 'mail';

    public const PRESETS = ['gmail', 'google_workspace', 'mailtrap', 'cpanel', 'microsoft365', 'custom'];

    public const MAILERS = ['smtp', 'sendmail', 'log'];

    public const ENCRYPTIONS = ['tls', 'ssl'];

    public const SETTING_KEYS = [
        'mail_use_database',
        'mail_preset',
        'mail_mailer',
        'mail_host',
        'mail_port',
        'mail_encryption',
        'mail_username',
        'mail_password',
        'mail_from_address',
        'mail_from_name',
    ];

    public function __construct(
        private readonly CmsRepository $cmsRepository,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function getStoredSettings(): array
    {
        return $this->normalize($this->getRawSettings());
    }

    /**
     * Frontend-safe payload. The SMTP password is never serialized; only a
     * boolean flag tells the dashboard whether one is already configured.
     *
     * @return array<string, mixed>
     */
    public function getFrontendSettings(): array
    {
        $settings = $this->getStoredSettings();
        unset($settings['mail_password']);

        $settings['has_mail_password'] = $this->hasPassword();

        return $settings;
    }

    public function isDatabaseEnabled(): bool
    {
        return (bool) ($this->getRawSettings()['mail_use_database'] ?? false);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateSettings(array $data, ?int $userId = null): void
    {
        $raw = $this->getRawSettings();
        $passwordInput = trim((string) ($data['mail_password'] ?? ''));

        $password = $raw['mail_password'] ?? null;

        if ($passwordInput !== '') {
            $password = Crypt::encryptString($passwordInput);
        }

        $entries = [
            ['key' => 'mail_use_database', 'group' => self::GROUP, 'type' => 'boolean', 'value' => (bool) ($data['mail_use_database'] ?? false)],
            ['key' => 'mail_preset', 'group' => self::GROUP, 'type' => 'string', 'value' => (string) ($data['mail_preset'] ?? 'custom')],
            ['key' => 'mail_mailer', 'group' => self::GROUP, 'type' => 'string', 'value' => (string) ($data['mail_mailer'] ?? 'smtp')],
            ['key' => 'mail_host', 'group' => self::GROUP, 'type' => 'string', 'value' => trim((string) ($data['mail_host'] ?? ''))],
            ['key' => 'mail_port', 'group' => self::GROUP, 'type' => 'integer', 'value' => (int) ($data['mail_port'] ?? 587)],
            ['key' => 'mail_encryption', 'group' => self::GROUP, 'type' => 'string', 'value' => $this->normalizeEncryption($data['mail_encryption'] ?? null)],
            ['key' => 'mail_username', 'group' => self::GROUP, 'type' => 'string', 'value' => trim((string) ($data['mail_username'] ?? ''))],
            ['key' => 'mail_password', 'group' => self::GROUP, 'type' => 'string', 'value' => $password],
            ['key' => 'mail_from_address', 'group' => self::GROUP, 'type' => 'string', 'value' => trim((string) ($data['mail_from_address'] ?? ''))],
            ['key' => 'mail_from_name', 'group' => self::GROUP, 'type' => 'string', 'value' => trim((string) ($data['mail_from_name'] ?? ''))],
        ];

        $this->cmsRepository->upsertSettings($entries, $userId);
        Cache::forget(CmsService::SETTINGS_CACHE_KEY);
    }

    /**
     * Override the mail runtime configuration with the dashboard credentials.
     * Existing .env credentials stay untouched and remain the fallback when a
     * username or password is not stored in the database.
     */
    public function applyRuntimeConfiguration(): void
    {
        $settings = $this->getStoredSettings();

        if (! $settings['mail_use_database']) {
            return;
        }

        if (trim((string) $settings['mail_host']) === '') {
            return;
        }

        $currentSmtp = (array) config('mail.mailers.smtp', []);
        $currentFromAddress = (string) config('mail.from.address', '');

        $username = trim((string) $settings['mail_username']);
        $password = (string) $settings['mail_password'];

        config([
            'mail.default' => $settings['mail_mailer'],
            'mail.mailers.smtp.transport' => 'smtp',
            'mail.mailers.smtp.host' => $settings['mail_host'],
            'mail.mailers.smtp.port' => $settings['mail_port'],
            'mail.mailers.smtp.username' => $username !== '' ? $username : ($currentSmtp['username'] ?? null),
            'mail.mailers.smtp.password' => $password !== '' ? $password : ($currentSmtp['password'] ?? null),
            'mail.mailers.smtp.scheme' => $settings['mail_encryption'] === 'ssl' ? 'smtps' : 'smtp',
            'mail.mailers.smtp.encryption' => $settings['mail_encryption'],
            'mail.from.address' => $settings['mail_from_address'] !== '' ? $settings['mail_from_address'] : $currentFromAddress,
            'mail.from.name' => $settings['mail_from_name'],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function getRawSettings(): array
    {
        try {
            return $this->cmsRepository->getSettingsByGroup(self::GROUP);
        } catch (Throwable) {
            // The settings table may not exist yet (fresh install, migrations).
            return [];
        }
    }

    /**
     * @param  array<string, mixed>  $raw
     * @return array<string, mixed>
     */
    private function normalize(array $raw): array
    {
        $defaultPort = (int) config('mail.mailers.smtp.port', 587);
        $defaultMailer = (string) config('mail.default', 'smtp');

        return [
            'mail_use_database' => (bool) ($raw['mail_use_database'] ?? false),
            'mail_preset' => in_array($raw['mail_preset'] ?? null, self::PRESETS, true)
                ? (string) $raw['mail_preset']
                : 'custom',
            'mail_mailer' => in_array($raw['mail_mailer'] ?? null, self::MAILERS, true)
                ? (string) $raw['mail_mailer']
                : (in_array($defaultMailer, self::MAILERS, true) ? $defaultMailer : 'smtp'),
            'mail_host' => (string) ($raw['mail_host'] ?? config('mail.mailers.smtp.host', '')),
            'mail_port' => (int) ($raw['mail_port'] ?? $defaultPort),
            'mail_encryption' => array_key_exists('mail_encryption', $raw)
                ? $this->normalizeEncryption($raw['mail_encryption'])
                : ($defaultPort === 465 ? 'ssl' : 'tls'),
            'mail_username' => (string) ($raw['mail_username'] ?? config('mail.mailers.smtp.username', '')),
            'mail_password' => $this->decryptPassword($raw['mail_password'] ?? null),
            'mail_from_address' => (string) ($raw['mail_from_address'] ?? config('mail.from.address', '')),
            'mail_from_name' => (string) ($raw['mail_from_name'] ?? config('mail.from.name', '')),
        ];
    }

    private function hasPassword(): bool
    {
        $raw = $this->getRawSettings();

        if (trim((string) ($raw['mail_password'] ?? '')) !== '') {
            return true;
        }

        return trim((string) config('mail.mailers.smtp.password')) !== '';
    }

    private function normalizeEncryption(mixed $value): ?string
    {
        $encryption = is_string($value) ? strtolower(trim($value)) : '';

        return in_array($encryption, self::ENCRYPTIONS, true) ? $encryption : null;
    }

    private function decryptPassword(mixed $value): string
    {
        $stored = is_string($value) ? $value : '';

        if ($stored === '') {
            return '';
        }

        try {
            return Crypt::decryptString($stored);
        } catch (Throwable) {
            // Keep manual/legacy plaintext values readable.
            return $stored;
        }
    }
}
