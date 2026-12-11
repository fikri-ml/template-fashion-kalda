<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Throwable;

class FonnteService
{
    public const BASE_URL = 'https://api.fonnte.com';

    public function __construct(
        private readonly WhatsAppSettingsService $whatsAppSettingsService,
    ) {}

    /**
     * Send a WhatsApp message through the Fonnte gateway.
     *
     * @return array{success: bool, message: string, data: array<string, mixed>}
     */
    public function sendMessage(string $target, string $message, string $category = 'manual', ?int $userId = null): array
    {
        $target = trim($target);

        if ($target === '') {
            return $this->failure('Nomor tujuan WhatsApp wajib diisi.');
        }

        $token = $this->apiKey();

        if ($token === '') {
            return $this->failure('Device Token Fonnte belum diatur. Simpan token pada Edit Settings terlebih dahulu.');
        }

        try {
            $response = $this->client($token)->post(self::BASE_URL.'/send', [
                'target' => $target,
                'message' => $message,
                'countryCode' => '62',
            ]);
        } catch (ConnectionException $exception) {
            return $this->failure('Tidak dapat terhubung ke server Fonnte. '.$exception->getMessage());
        } catch (Throwable $exception) {
            return $this->failure('Gagal mengirim pesan WhatsApp. '.$exception->getMessage());
        }

        $data = $this->jsonPayload($response);
        $success = $this->isSuccessful($response, $data);

        return [
            'success' => $success,
            'message' => $this->responseMessage(
                $response,
                $data,
                $success ? 'Pesan WhatsApp berhasil dikirim melalui Fonnte.' : 'Fonnte menolak permintaan pengiriman pesan.',
            ),
            'data' => $data,
        ];
    }

    /**
     * Read the connected device status from Fonnte and persist it locally.
     *
     * @return array{success: bool, message: string, status: string, data: array<string, mixed>}
     */
    public function checkDeviceStatus(): array
    {
        $token = $this->apiKey();

        if ($token === '') {
            return [
                'success' => false,
                'message' => 'Device Token Fonnte belum diatur. Simpan token pada Edit Settings terlebih dahulu.',
                'status' => $this->whatsAppSettingsService->getStoredSettings()['wa_device_status'],
                'data' => [],
            ];
        }

        try {
            $response = $this->client($token)->post(self::BASE_URL.'/device');
        } catch (ConnectionException $exception) {
            return $this->statusFailure('Tidak dapat terhubung ke server Fonnte. '.$exception->getMessage());
        } catch (Throwable $exception) {
            return $this->statusFailure('Gagal memeriksa status device WhatsApp. '.$exception->getMessage());
        }

        $data = $this->jsonPayload($response);
        $deviceStatus = strtolower(trim((string) ($data['device_status'] ?? '')));

        if ($deviceStatus === 'connect') {
            $this->whatsAppSettingsService->updateDeviceStatus('connected');

            return [
                'success' => true,
                'message' => 'WhatsApp device terhubung ke Fonnte.',
                'status' => 'connected',
                'data' => $data,
            ];
        }

        if ($deviceStatus === 'disconnect') {
            $this->whatsAppSettingsService->updateDeviceStatus('disconnected');

            return [
                'success' => true,
                'message' => 'WhatsApp device terputus. Pindai ulang QR Code untuk menghubungkan kembali.',
                'status' => 'disconnected',
                'data' => $data,
            ];
        }

        return $this->statusFailure(
            $this->responseMessage($response, $data, 'Status device WhatsApp tidak dapat dibaca dari Fonnte.'),
        );
    }

    /**
     * Request a fresh WhatsApp pairing QR Code from Fonnte.
     *
     * @return array{success: bool, message: string, qr: ?string, data: array<string, mixed>}
     */
    public function getQrCode(): array
    {
        $token = $this->apiKey();

        if ($token === '') {
            return [
                'success' => false,
                'message' => 'Device Token Fonnte belum diatur. Simpan token pada Edit Settings terlebih dahulu.',
                'qr' => null,
                'data' => [],
            ];
        }

        try {
            $response = $this->client($token)->post(self::BASE_URL.'/qr', [
                'type' => 'qr',
            ]);
        } catch (ConnectionException $exception) {
            return $this->qrFailure('Tidak dapat terhubung ke server Fonnte. '.$exception->getMessage());
        } catch (Throwable $exception) {
            return $this->qrFailure('Gagal mengambil QR Code WhatsApp. '.$exception->getMessage());
        }

        $data = $this->jsonPayload($response);
        $qr = $data['url'] ?? $data['qr'] ?? $data['code'] ?? null;
        $qr = is_string($qr) ? trim($qr) : '';

        if ($qr !== '') {
            return [
                'success' => true,
                'message' => 'QR Code berhasil dimuat. Pindai melalui aplikasi WhatsApp.',
                'qr' => $this->normalizeQrPayload($qr),
                'data' => $data,
            ];
        }

        return $this->qrFailure(
            $this->responseMessage($response, $data, 'QR Code tidak tersedia. Pastikan device belum terhubung.'),
        );
    }

    private function client(string $token): PendingRequest
    {
        return Http::withHeaders(['Authorization' => $token])
            ->acceptJson()
            ->timeout(20);
    }

    private function apiKey(): string
    {
        return trim((string) $this->whatsAppSettingsService->getStoredSettings()['wa_api_key']);
    }

    /**
     * @return array<string, mixed>
     */
    private function jsonPayload(Response $response): array
    {
        $data = $response->json();

        return is_array($data) ? $data : [];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function isSuccessful(Response $response, array $data): bool
    {
        $status = $data['status'] ?? $data['Status'] ?? null;

        if ($status !== null) {
            return filter_var($status, FILTER_VALIDATE_BOOLEAN);
        }

        return $response->successful();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function responseMessage(Response $response, array $data, string $fallback): string
    {
        foreach (['detail', 'reason', 'message'] as $key) {
            $value = $data[$key] ?? null;

            if (is_string($value) && trim($value) !== '') {
                return trim($value);
            }
        }

        if ($response->failed()) {
            return $fallback.' (HTTP '.$response->status().')';
        }

        return $fallback;
    }

    private function normalizeQrPayload(string $qr): string
    {
        if (str_starts_with($qr, 'data:')) {
            return $qr;
        }

        if (str_starts_with($qr, 'http://') || str_starts_with($qr, 'https://')) {
            return $qr;
        }

        return 'data:image/png;base64,'.$qr;
    }

    /**
     * @return array{success: bool, message: string, data: array<string, mixed>}
     */
    private function failure(string $message): array
    {
        return ['success' => false, 'message' => $message, 'data' => []];
    }

    /**
     * @return array{success: bool, message: string, status: string, data: array<string, mixed>}
     */
    private function statusFailure(string $message): array
    {
        return [
            'success' => false,
            'message' => $message,
            'status' => $this->whatsAppSettingsService->getStoredSettings()['wa_device_status'],
            'data' => [],
        ];
    }

    /**
     * @return array{success: bool, message: string, qr: ?string, data: array<string, mixed>}
     */
    private function qrFailure(string $message): array
    {
        return ['success' => false, 'message' => $message, 'qr' => null, 'data' => []];
    }
}
