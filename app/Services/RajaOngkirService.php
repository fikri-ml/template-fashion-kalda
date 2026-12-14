<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class RajaOngkirService
{
    private const BASE_URL = 'https://rajaongkir.komerce.id/api/v1';

    public function __construct(
        private readonly RajaOngkirSettingsService $settingsService,
    ) {}

    public function isActive(): bool
    {
        return $this->settingsService->isActive();
    }

    /**
     * Search domestic destinations via RajaOngkir Komerce V2.
     *
     * @return array<int, array<string, mixed>>
     */
    public function searchDestination(string $keyword, ?string $apiKeyOverride = null): array
    {
        $keyword = trim($keyword);
        if (mb_strlen($keyword) < 3) {
            return [];
        }

        $settings = $this->settingsService->getStoredSettings();
        $apiKey = trim((string) ($apiKeyOverride ?: $settings['rajaongkir_api_key']));

        if ($apiKey === '') {
            throw new RuntimeException('API Key RajaOngkir belum dikonfigurasi.');
        }

        $response = Http::timeout(15)
            ->acceptJson()
            ->withHeaders([
                'key' => $apiKey,
            ])
            ->get(self::BASE_URL.'/destination/domestic-destination', [
                'search' => $keyword,
                'limit' => 20,
                'offset' => 0,
            ]);

        if (! $response->successful()) {
            $message = $response->json('meta.message')
                ?? $response->json('message')
                ?? 'Gagal mencari wilayah tujuan dari RajaOngkir.';

            throw new RuntimeException((string) $message);
        }

        $items = $response->json('data');
        if (! is_array($items)) {
            return [];
        }

        return collect($items)
            ->filter(static fn ($item) => is_array($item) && isset($item['id']))
            ->map(static function (array $item): array {
                $parts = array_filter([
                    $item['subdistrict_name'] ?? null,
                    $item['district_name'] ?? null,
                    $item['city_name'] ?? null,
                    $item['province_name'] ?? null,
                ]);

                $label = trim((string) ($item['label'] ?? ''));
                if ($label === '') {
                    $label = implode(', ', $parts);
                    if (! empty($item['zip_code'])) {
                        $label .= ' ('.$item['zip_code'].')';
                    }
                }

                return [
                    'id' => (string) $item['id'],
                    'label' => $label,
                    'province_name' => (string) ($item['province_name'] ?? ''),
                    'city_name' => (string) ($item['city_name'] ?? ''),
                    'district_name' => (string) ($item['district_name'] ?? ''),
                    'subdistrict_name' => (string) ($item['subdistrict_name'] ?? ''),
                    'zip_code' => (string) ($item['zip_code'] ?? ''),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Calculate domestic shipping costs via RajaOngkir Komerce V2, sorted cheapest first.
     *
     * @param  array<int, string>  $couriers
     * @return array<int, array<string, mixed>>
     */
    public function calculateCost(string|int $destinationId, int $weightInGrams, array $couriers = []): array
    {
        $settings = $this->settingsService->getStoredSettings();
        $apiKey = $settings['rajaongkir_api_key'];
        $originId = $settings['rajaongkir_origin_id'];

        if ($apiKey === '' || $originId === '') {
            throw new RuntimeException('Konfigurasi API Key atau Origin RajaOngkir belum lengkap.');
        }

        $activeCouriers = count($couriers) > 0 ? $couriers : $settings['rajaongkir_couriers'];
        $activeCouriers = array_values(array_filter(array_map(
            static fn ($item) => strtolower(trim((string) $item)),
            $activeCouriers
        )));

        if (count($activeCouriers) === 0) {
            throw new RuntimeException('Belum ada kurir aktif yang dipilih.');
        }

        $response = Http::timeout(20)
            ->asForm()
            ->acceptJson()
            ->withHeaders([
                'key' => $apiKey,
            ])
            ->post(self::BASE_URL.'/calculate/domestic-cost', [
                'origin' => (string) $originId,
                'destination' => (string) $destinationId,
                'weight' => max(1, $weightInGrams),
                'courier' => implode(':', $activeCouriers),
            ]);

        if (! $response->successful()) {
            $message = $response->json('meta.message')
                ?? $response->json('message')
                ?? 'Gagal menghitung ongkos kirim dari RajaOngkir.';

            throw new RuntimeException((string) $message);
        }

        $items = $response->json('data');
        if (! is_array($items)) {
            return [];
        }

        return collect($items)
            ->filter(static fn ($item) => is_array($item) && isset($item['cost']))
            ->map(static function (array $item): array {
                $code = strtoupper((string) ($item['code'] ?? ''));
                $service = (string) ($item['service'] ?? '');

                return [
                    'code' => $code,
                    'name' => (string) ($item['name'] ?? $code),
                    'service' => $service,
                    'description' => (string) ($item['description'] ?? ''),
                    'cost' => (int) $item['cost'],
                    'etd' => trim((string) ($item['etd'] ?? '')),
                ];
            })
            ->sortBy('cost')
            ->values()
            ->all();
    }
}
