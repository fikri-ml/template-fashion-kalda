<?php

namespace App\Services;

use App\Repositories\CmsRepository;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Throwable;

class WhatsAppSettingsService
{
    public const GROUP = 'whatsapp';

    public const DEVICE_STATUSES = ['connected', 'disconnected', 'unchecked'];

    public const SETTING_KEYS = [
        'wa_enabled',
        'wa_sender_number',
        'wa_api_key',
        'wa_device_status',
    ];

    public function __construct(
        private readonly CmsRepository $cmsRepository,
    ) {}

    /**
     * @return array{wa_enabled: bool, wa_sender_number: string, wa_api_key: string, wa_device_status: string}
     */
    public function getStoredSettings(): array
    {
        $raw = $this->getRawSettings();
        $deviceStatus = (string) ($raw['wa_device_status'] ?? '');

        return [
            'wa_enabled' => (bool) ($raw['wa_enabled'] ?? false),
            'wa_sender_number' => (string) ($raw['wa_sender_number'] ?? ''),
            'wa_api_key' => $this->decryptApiKey($raw['wa_api_key'] ?? null),
            'wa_device_status' => in_array($deviceStatus, self::DEVICE_STATUSES, true)
                ? $deviceStatus
                : 'unchecked',
        ];
    }

    /**
     * Frontend-safe payload. The Fonnte device token is never serialized; only
     * a boolean flag tells the dashboard whether a token is already configured.
     *
     * @return array<string, mixed>
     */
    public function getFrontendSettings(): array
    {
        $settings = $this->getStoredSettings();
        unset($settings['wa_api_key']);

        $settings['has_wa_api_key'] = $this->hasApiKey();

        return $settings;
    }

    public function getApiKey(): string
    {
        return $this->getStoredSettings()['wa_api_key'];
    }

    public function hasApiKey(): bool
    {
        return trim((string) ($this->getRawSettings()['wa_api_key'] ?? '')) !== '';
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateSettings(array $data, ?int $userId = null): void
    {
        $raw = $this->getRawSettings();
        $apiKeyInput = trim((string) ($data['wa_api_key'] ?? ''));
        $currentApiKey = $this->decryptApiKey($raw['wa_api_key'] ?? null);

        $apiKey = $raw['wa_api_key'] ?? null;
        $deviceStatus = $this->normalizeDeviceStatus($raw['wa_device_status'] ?? null);

        if ($apiKeyInput !== '') {
            $apiKey = Crypt::encryptString($apiKeyInput);

            if ($apiKeyInput !== $currentApiKey) {
                // A different token belongs to another device until it is checked.
                $deviceStatus = 'unchecked';
            }
        }

        $entries = [
            ['key' => 'wa_enabled', 'group' => self::GROUP, 'type' => 'boolean', 'value' => (bool) ($data['wa_enabled'] ?? false)],
            ['key' => 'wa_sender_number', 'group' => self::GROUP, 'type' => 'string', 'value' => trim((string) ($data['wa_sender_number'] ?? ''))],
            ['key' => 'wa_api_key', 'group' => self::GROUP, 'type' => 'string', 'value' => $apiKey],
            ['key' => 'wa_device_status', 'group' => self::GROUP, 'type' => 'string', 'value' => $deviceStatus],
        ];

        $this->cmsRepository->upsertSettings($entries, $userId);
        Cache::forget(CmsService::SETTINGS_CACHE_KEY);
    }

    public function updateDeviceStatus(string $status): void
    {
        $deviceStatus = in_array($status, self::DEVICE_STATUSES, true) ? $status : 'unchecked';

        $this->cmsRepository->upsertSettings([
            ['key' => 'wa_device_status', 'group' => self::GROUP, 'type' => 'string', 'value' => $deviceStatus],
        ]);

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
            // The settings table may not exist yet (fresh install, migrations).
            return [];
        }
    }

    private function normalizeDeviceStatus(mixed $value): string
    {
        $status = is_string($value) ? strtolower(trim($value)) : '';

        return in_array($status, self::DEVICE_STATUSES, true) ? $status : 'unchecked';
    }

    private function decryptApiKey(mixed $value): string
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
