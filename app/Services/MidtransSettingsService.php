<?php

namespace App\Services;

use App\Repositories\CmsRepository;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Throwable;

class MidtransSettingsService
{
    public const GROUP = 'midtrans';

    public const SETTING_KEYS = [
        'midtrans_active',
        'midtrans_is_production',
        'midtrans_client_key',
        'midtrans_server_key',
    ];

    public function __construct(
        private readonly CmsRepository $cmsRepository,
    ) {}

    /**
     * @return array{midtrans_active: bool, midtrans_is_production: bool, midtrans_client_key: string, midtrans_server_key: string}
     */
    public function getStoredSettings(): array
    {
        $raw = $this->getRawSettings();

        $dbClientKey = trim((string) ($raw['midtrans_client_key'] ?? ''));
        $dbServerKey = $this->decryptServerKey($raw['midtrans_server_key'] ?? null);

        $envClientKey = trim((string) env('MIDTRANS_CLIENT_KEY', ''));
        $envServerKey = trim((string) env('MIDTRANS_SERVER_KEY', ''));

        $clientKey = $dbClientKey !== '' ? $dbClientKey : $envClientKey;
        $serverKey = $dbServerKey !== '' ? $dbServerKey : $envServerKey;

        $active = array_key_exists('midtrans_active', $raw)
            ? (bool) $raw['midtrans_active']
            : ($clientKey !== '' && $serverKey !== '');

        $isProduction = array_key_exists('midtrans_is_production', $raw)
            ? (bool) $raw['midtrans_is_production']
            : (bool) env('MIDTRANS_IS_PRODUCTION', false);

        return [
            'midtrans_active' => $active,
            'midtrans_is_production' => $isProduction,
            'midtrans_client_key' => $clientKey,
            'midtrans_server_key' => $serverKey,
        ];
    }

    /**
     * Frontend-safe payload for admin settings (server key is masked).
     *
     * @return array<string, mixed>
     */
    public function getFrontendSettings(): array
    {
        $settings = $this->getStoredSettings();
        $serverKey = $settings['midtrans_server_key'];
        unset($settings['midtrans_server_key']);

        $settings['has_midtrans_server_key'] = $serverKey !== '';
        $settings['midtrans_server_key_masked'] = $this->maskSecret($serverKey);

        return $settings;
    }

    /**
     * Public configuration shared with Inertia storefront pages.
     *
     * @return array{midtrans_active: bool, midtrans_client_key: string, midtrans_is_production: bool}
     */
    public function getPublicConfig(): array
    {
        $settings = $this->getStoredSettings();
        $isActive = $settings['midtrans_active']
            && $settings['midtrans_client_key'] !== ''
            && $settings['midtrans_server_key'] !== '';

        return [
            'midtrans_active' => $isActive,
            'midtrans_client_key' => $isActive ? $settings['midtrans_client_key'] : '',
            'midtrans_is_production' => $settings['midtrans_is_production'],
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateSettings(array $data, ?int $userId = null): void
    {
        $raw = $this->getRawSettings();
        $serverKeyInput = trim((string) ($data['midtrans_server_key'] ?? ''));
        $serverKey = $raw['midtrans_server_key'] ?? null;

        if ($serverKeyInput !== '') {
            $serverKey = Crypt::encryptString($serverKeyInput);
        }

        $entries = [
            [
                'key' => 'midtrans_active',
                'group' => self::GROUP,
                'type' => 'boolean',
                'value' => (bool) ($data['midtrans_active'] ?? false),
            ],
            [
                'key' => 'midtrans_is_production',
                'group' => self::GROUP,
                'type' => 'boolean',
                'value' => (bool) ($data['midtrans_is_production'] ?? false),
            ],
            [
                'key' => 'midtrans_client_key',
                'group' => self::GROUP,
                'type' => 'string',
                'value' => trim((string) ($data['midtrans_client_key'] ?? '')),
            ],
            [
                'key' => 'midtrans_server_key',
                'group' => self::GROUP,
                'type' => 'string',
                'value' => $serverKey,
            ],
        ];

        $this->cmsRepository->upsertSettings($entries, $userId);

        Cache::forget(CmsService::SETTINGS_CACHE_KEY);
    }

    /**
     * @return array<string, mixed>
     */
    private function getRawSettings(): array
    {
        try {
            return $this->cmsRepository->getSettingsByGroup(self::GROUP);
        } catch (Throwable) {
            return [];
        }
    }

    private function decryptServerKey(mixed $stored): string
    {
        if (! is_string($stored) || trim($stored) === '') {
            return '';
        }

        try {
            return Crypt::decryptString($stored);
        } catch (Throwable) {
            return $stored;
        }
    }

    private function maskSecret(string $secret): string
    {
        if ($secret === '') {
            return '';
        }

        $len = strlen($secret);
        if ($len <= 8) {
            return str_repeat('•', $len);
        }

        return substr($secret, 0, 6).str_repeat('•', max(4, $len - 10)).substr($secret, -4);
    }
}
