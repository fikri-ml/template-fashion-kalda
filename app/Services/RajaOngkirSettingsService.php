<?php

namespace App\Services;

use App\Repositories\CmsRepository;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Throwable;

class RajaOngkirSettingsService
{
    public const GROUP = 'rajaongkir';

    public const AVAILABLE_COURIERS = [
        'jne',
        'jnt',
        'sicepat',
        'pos',
        'tiki',
        'anteraja',
    ];

    public const SETTING_KEYS = [
        'rajaongkir_active',
        'rajaongkir_api_key',
        'rajaongkir_origin_id',
        'rajaongkir_origin_label',
        'rajaongkir_couriers',
        'default_product_weight',
    ];

    public function __construct(
        private readonly CmsRepository $cmsRepository,
    ) {}

    /**
     * @return array{
     *     rajaongkir_active: bool,
     *     rajaongkir_api_key: string,
     *     rajaongkir_origin_id: string,
     *     rajaongkir_origin_label: string,
     *     rajaongkir_couriers: array<int, string>,
     *     default_product_weight: int
     * }
     */
    public function getStoredSettings(): array
    {
        $raw = $this->getRawSettings();

        $couriers = $raw['rajaongkir_couriers'] ?? ['jne', 'jnt', 'sicepat'];
        if (! is_array($couriers)) {
            $decoded = json_decode((string) $couriers, true);
            $couriers = is_array($decoded) ? $decoded : ['jne', 'jnt', 'sicepat'];
        }

        $couriers = array_values(array_intersect(
            self::AVAILABLE_COURIERS,
            array_map(static fn ($item) => strtolower(trim((string) $item)), $couriers)
        ));

        $defaultWeight = (int) ($raw['default_product_weight'] ?? 300);

        return [
            'rajaongkir_active' => (bool) ($raw['rajaongkir_active'] ?? false),
            'rajaongkir_api_key' => $this->decryptApiKey($raw['rajaongkir_api_key'] ?? null),
            'rajaongkir_origin_id' => trim((string) ($raw['rajaongkir_origin_id'] ?? '')),
            'rajaongkir_origin_label' => trim((string) ($raw['rajaongkir_origin_label'] ?? '')),
            'rajaongkir_couriers' => $couriers,
            'default_product_weight' => $defaultWeight > 0 ? $defaultWeight : 300,
        ];
    }

    /**
     * Frontend-safe payload for admin settings (API key is masked).
     *
     * @return array<string, mixed>
     */
    public function getFrontendSettings(): array
    {
        $settings = $this->getStoredSettings();
        $apiKey = $settings['rajaongkir_api_key'];
        unset($settings['rajaongkir_api_key']);

        $settings['has_rajaongkir_api_key'] = $apiKey !== '';
        $settings['rajaongkir_api_key_masked'] = $this->maskSecret($apiKey);

        return $settings;
    }

    public function isActive(): bool
    {
        $settings = $this->getStoredSettings();

        return $settings['rajaongkir_active']
            && $settings['rajaongkir_api_key'] !== ''
            && $settings['rajaongkir_origin_id'] !== ''
            && count($settings['rajaongkir_couriers']) > 0;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateSettings(array $data, ?int $userId = null): void
    {
        $raw = $this->getRawSettings();
        $apiKeyInput = trim((string) ($data['rajaongkir_api_key'] ?? ''));
        $apiKey = $raw['rajaongkir_api_key'] ?? null;

        if ($apiKeyInput !== '') {
            $apiKey = Crypt::encryptString($apiKeyInput);
        }

        $couriersInput = $data['rajaongkir_couriers'] ?? [];
        if (! is_array($couriersInput)) {
            $couriersInput = [];
        }

        $couriers = array_values(array_intersect(
            self::AVAILABLE_COURIERS,
            array_map(static fn ($item) => strtolower(trim((string) $item)), $couriersInput)
        ));

        $defaultWeight = max(1, (int) ($data['default_product_weight'] ?? 300));

        $entries = [
            [
                'key' => 'rajaongkir_active',
                'group' => self::GROUP,
                'type' => 'boolean',
                'value' => (bool) ($data['rajaongkir_active'] ?? false),
            ],
            [
                'key' => 'rajaongkir_origin_id',
                'group' => self::GROUP,
                'type' => 'string',
                'value' => trim((string) ($data['rajaongkir_origin_id'] ?? '')),
            ],
            [
                'key' => 'rajaongkir_origin_label',
                'group' => self::GROUP,
                'type' => 'string',
                'value' => trim((string) ($data['rajaongkir_origin_label'] ?? '')),
            ],
            [
                'key' => 'rajaongkir_couriers',
                'group' => self::GROUP,
                'type' => 'json',
                'value' => $couriers,
            ],
            [
                'key' => 'default_product_weight',
                'group' => self::GROUP,
                'type' => 'integer',
                'value' => $defaultWeight,
            ],
        ];

        if ($apiKey !== null) {
            $entries[] = [
                'key' => 'rajaongkir_api_key',
                'group' => self::GROUP,
                'type' => 'string',
                'value' => $apiKey,
            ];
        }

        $this->cmsRepository->upsertSettings($entries, $userId);
        Cache::forget(CmsService::SETTINGS_CACHE_KEY);
    }

    /**
     * @return array<string, mixed>
     */
    private function getRawSettings(): array
    {
        return $this->cmsRepository->getSettingsByGroup(self::GROUP);
    }

    private function decryptApiKey(mixed $value): string
    {
        if (! is_string($value) || trim($value) === '') {
            return '';
        }

        try {
            return trim(Crypt::decryptString($value));
        } catch (Throwable) {
            return trim($value);
        }
    }

    private function maskSecret(string $secret): string
    {
        if ($secret === '') {
            return '';
        }

        $length = strlen($secret);
        if ($length <= 8) {
            return str_repeat('•', $length);
        }

        return substr($secret, 0, 4).str_repeat('•', max(4, $length - 8)).substr($secret, -4);
    }
}
