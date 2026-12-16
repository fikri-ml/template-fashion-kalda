<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class MidtransService
{
    public const SANDBOX_SNAP_URL = 'https://app.sandbox.midtrans.com/snap/v1/transactions';

    public const PRODUCTION_SNAP_URL = 'https://app.midtrans.com/snap/v1/transactions';

    public const SANDBOX_API_BASE = 'https://api.sandbox.midtrans.com';

    public const PRODUCTION_API_BASE = 'https://api.midtrans.com';

    public function __construct(
        private readonly MidtransSettingsService $midtransSettingsService,
    ) {}

    public function isActive(): bool
    {
        $settings = $this->midtransSettingsService->getStoredSettings();

        return $settings['midtrans_active']
            && $settings['midtrans_client_key'] !== ''
            && $settings['midtrans_server_key'] !== '';
    }

    public function createSnapTransaction(Order $order, bool $forceUniqueOrderId = false): string
    {
        $settings = $this->midtransSettingsService->getStoredSettings();
        $serverKey = $settings['midtrans_server_key'];

        if ($serverKey === '') {
            throw new RuntimeException('Midtrans Server Key belum diatur.');
        }

        $endpoint = $settings['midtrans_is_production']
            ? self::PRODUCTION_SNAP_URL
            : self::SANDBOX_SNAP_URL;

        $order->loadMissing('items');

        $grossAmount = (int) round((float) $order->total_idr);

        $itemDetails = $order->items->map(fn ($item): array => [
            'id' => (string) ($item->product_variant_id ?? $item->id),
            'price' => (int) round((float) $item->unit_price_idr),
            'quantity' => max(1, (int) $item->quantity),
            'name' => mb_substr((string) $item->product_name_snapshot.' ('.$item->size_label_snapshot.')', 0, 50),
        ])->values()->all();

        $shippingCost = (int) round((float) $order->shipping_cost_idr);
        if ($shippingCost > 0) {
            $itemDetails[] = [
                'id' => 'SHIPPING',
                'price' => $shippingCost,
                'quantity' => 1,
                'name' => 'Shipping Cost',
            ];
        }

        $itemsSum = array_reduce(
            $itemDetails,
            static fn (int $carry, array $row): int => $carry + ($row['price'] * $row['quantity']),
            0,
        );

        $rawEmail = trim((string) $order->customer_email);
        $customerEmail = filter_var($rawEmail, FILTER_VALIDATE_EMAIL) !== false
            ? $rawEmail
            : 'member-'.($order->member_id ?: $order->id).'@kalda.local';

        $customerName = trim((string) $order->customer_name) ?: 'KALDA Member';
        $customerPhone = trim((string) $order->customer_phone) ?: '080000000000';

        $midtransOrderId = $forceUniqueOrderId
            ? $order->order_number.'-R'.now()->timestamp
            : $order->order_number;

        $payload = [
            'transaction_details' => [
                'order_id' => $midtransOrderId,
                'gross_amount' => $grossAmount,
            ],
            'customer_details' => [
                'first_name' => $customerName,
                'email' => $customerEmail,
                'phone' => $customerPhone,
                'shipping_address' => [
                    'first_name' => $customerName,
                    'phone' => $customerPhone,
                    'address' => trim((string) $order->shipping_address),
                    'city' => trim((string) $order->shipping_city),
                    'postal_code' => trim((string) $order->shipping_postal_code),
                    'country_code' => 'IDN',
                ],
            ],
        ];

        if ($itemDetails !== [] && $itemsSum === $grossAmount) {
            $payload['item_details'] = $itemDetails;
        }

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->timeout(20)
            ->post($endpoint, $payload);

        if ($response->failed()) {
            $message = $response->json('error_messages.0')
                ?? $response->json('status_message')
                ?? 'Gagal membuat transaksi Midtrans Snap.';

            throw new RuntimeException((string) $message);
        }

        $snapToken = trim((string) $response->json('token', ''));

        if ($snapToken === '') {
            throw new RuntimeException('Midtrans tidak mengembalikan snap_token.');
        }

        $order->forceFill([
            'snap_token' => $snapToken,
            'payment_status' => 'unpaid',
        ])->save();

        return $snapToken;
    }

    public function verifySignature(
        string $orderId,
        string $statusCode,
        string $grossAmount,
        string $signatureKey,
    ): bool {
        $serverKey = $this->midtransSettingsService->getStoredSettings()['midtrans_server_key'];

        if ($serverKey === '' || $signatureKey === '') {
            return false;
        }

        $expected = hash('sha512', $orderId.$statusCode.$grossAmount.$serverKey);

        return hash_equals($expected, $signatureKey);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function applyStatusPayload(Order $order, array $payload): Order
    {
        $transactionStatus = strtolower((string) ($payload['transaction_status'] ?? ''));
        $fraudStatus = strtolower((string) ($payload['fraud_status'] ?? ''));
        $formattedType = $this->formatPaymentType($payload);

        $updates = [
            'payment_type' => $formattedType !== '' ? $formattedType : $order->payment_type,
        ];

        if ($transactionStatus === 'settlement' || ($transactionStatus === 'capture' && ($fraudStatus === '' || $fraudStatus === 'accept'))) {
            $updates['payment_status'] = 'paid';
            $updates['paid_at'] = $order->paid_at ?? now();

            if ($order->status === 'pending') {
                $updates['status'] = 'confirmed';
            }
        } elseif ($transactionStatus === 'pending') {
            $updates['payment_status'] = 'unpaid';
        } elseif ($transactionStatus === 'expire') {
            $updates['payment_status'] = 'expired';
        } elseif (in_array($transactionStatus, ['deny', 'cancel'], true)) {
            $updates['payment_status'] = 'failed';
        } elseif (in_array($transactionStatus, ['refund', 'partial_refund'], true)) {
            $updates['payment_status'] = 'refunded';
        }

        $order->forceFill($updates)->save();

        return $order->fresh() ?? $order;
    }

    /**
     * @return array{success: bool, message: string, order: Order}
     */
    public function syncOrderStatus(Order $order): array
    {
        $settings = $this->midtransSettingsService->getStoredSettings();
        $serverKey = $settings['midtrans_server_key'];

        if ($serverKey === '') {
            return [
                'success' => false,
                'message' => 'Midtrans Server Key belum diatur.',
                'order' => $order,
            ];
        }

        $apiBase = $settings['midtrans_is_production']
            ? self::PRODUCTION_API_BASE
            : self::SANDBOX_API_BASE;

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->timeout(20)
            ->get("{$apiBase}/v2/{$order->order_number}/status");

        if ($response->failed()) {
            $message = $response->json('status_message') ?? 'Transaksi belum ditemukan di Midtrans.';

            return [
                'success' => false,
                'message' => (string) $message,
                'order' => $order,
            ];
        }

        $data = $response->json();
        $updated = $this->applyStatusPayload($order, is_array($data) ? $data : []);

        return [
            'success' => true,
            'message' => $updated->payment_status === 'paid'
                ? 'Pembayaran terkonfirmasi lunas.'
                : 'Status pembayaran diperbarui.',
            'order' => $updated,
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function formatPaymentType(array $payload): string
    {
        $rawType = strtolower(trim((string) ($payload['payment_type'] ?? '')));

        if ($rawType === '') {
            return '';
        }

        if ($rawType === 'bank_transfer') {
            $bank = strtoupper((string) ($payload['va_numbers'][0]['bank'] ?? ''));

            return $bank !== '' ? "{$bank} Virtual Account" : 'bank_transfer';
        }

        return match ($rawType) {
            'qris' => 'QRIS',
            'gopay' => 'GoPay',
            'shopeepay' => 'ShopeePay',
            'credit_card' => 'Kartu Kredit',
            'echannel' => 'Mandiri Bill',
            'permata' => 'Permata Virtual Account',
            'cstore' => 'Convenience Store',
            default => $rawType,
        };
    }
}
