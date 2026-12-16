<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\MidtransService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Throwable;

class PaymentController extends Controller
{
    public function __construct(
        private readonly MidtransService $midtransService,
    ) {}

    public function notification(Request $request): JsonResponse
    {
        $orderId = (string) $request->input('order_id', '');
        $statusCode = (string) $request->input('status_code', '');
        $grossAmount = (string) $request->input('gross_amount', '');
        $signatureKey = (string) $request->input('signature_key', '');

        if (! $this->midtransService->verifySignature($orderId, $statusCode, $grossAmount, $signatureKey)) {
            return response()->json(['message' => 'Invalid signature.'], 403);
        }

        $baseOrderNumber = preg_replace('/-R\d+$/', '', $orderId) ?? $orderId;
        $order = Order::query()
            ->where('order_number', $orderId)
            ->orWhere('order_number', $baseOrderNumber)
            ->first();

        if ($order === null) {
            return response()->json(['message' => 'Order not found.'], 404);
        }

        $this->midtransService->applyStatusPayload($order, $request->all());

        return response()->json(['message' => 'Notification processed.']);
    }

    public function verifyOrderPayment(Request $request, string $orderNumber): RedirectResponse
    {
        $order = Order::query()
            ->where('order_number', $orderNumber)
            ->orWhere('id', ctype_digit($orderNumber) ? (int) $orderNumber : 0)
            ->firstOrFail();

        if ($order->member_id !== null || $order->user_id !== null) {
            $member = $request->user('member');
            $admin = $request->user('web');
            abort_unless(
                ($member !== null && $member->id === $order->member_id)
                || ($admin !== null && $admin->isAdmin()),
                404,
            );
        }

        $result = $this->midtransService->syncOrderStatus($order);

        return back()->with($result['success'] ? 'success' : 'info', $result['message']);
    }

    public function createSnapToken(Request $request, string $orderNumber): JsonResponse
    {
        $order = Order::query()
            ->where('order_number', $orderNumber)
            ->orWhere('id', ctype_digit($orderNumber) ? (int) $orderNumber : 0)
            ->firstOrFail();

        if ($order->member_id !== null || $order->user_id !== null) {
            $member = $request->user('member');
            $admin = $request->user('web');
            abort_unless(
                ($member !== null && $member->id === $order->member_id)
                || ($admin !== null && $admin->isAdmin()),
                404,
            );
        }

        if ($order->payment_method === 'cod') {
            return response()->json(['message' => 'Pesanan COD tidak menggunakan Midtrans.'], 422);
        }

        if (strtolower((string) $order->payment_status) === 'paid') {
            return response()->json(['message' => 'Pesanan ini sudah dibayar.'], 422);
        }

        try {
            $snapToken = $this->midtransService->createSnapTransaction($order, $order->snap_token !== null);

            return response()->json([
                'snap_token' => $snapToken,
            ]);
        } catch (Throwable $exception) {
            return response()->json([
                'message' => $exception->getMessage() ?: 'Gagal membuat Snap Token Midtrans.',
            ], 422);
        }
    }
}
