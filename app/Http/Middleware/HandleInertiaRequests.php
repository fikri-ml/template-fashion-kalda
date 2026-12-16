<?php

namespace App\Http\Middleware;

use App\Services\BagService;
use App\Services\CmsService;
use App\Services\MidtransSettingsService;
use App\Services\RajaOngkirSettingsService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    private ?string $flashId = null;

    public function __construct(
        private readonly BagService $bagService,
        private readonly CmsService $cmsService,
        private readonly MidtransSettingsService $midtransSettingsService,
        private readonly RajaOngkirSettingsService $rajaOngkirSettingsService,
    ) {}

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'admin' => fn () => $request->user('web') ? [
                    'id' => $request->user('web')->id,
                    'name' => $request->user('web')->name,
                    'email' => $request->user('web')->email,
                    'role' => $request->user('web')->role,
                ] : null,
                'user' => fn () => $request->user('web') ? [
                    'id' => $request->user('web')->id,
                    'name' => $request->user('web')->name,
                    'email' => $request->user('web')->email,
                    'role' => $request->user('web')->role,
                ] : null,
                'member' => fn () => $request->user('member') ? [
                    'id' => $request->user('member')->id,
                    'name' => $request->user('member')->name,
                    'email' => $request->user('member')->email,
                    'phone' => $request->user('member')->phone,
                    'address' => $request->user('member')->address,
                    'orders_count' => $request->user('member')->orders()->count(),
                    'orders' => $request->user('member')
                        ->orders()
                        ->with('items:id,order_id,product_name_snapshot,size_label_snapshot,quantity,line_total_idr')
                        ->latest('id')
                        ->limit(10)
                        ->get([
                            'id',
                            'user_id',
                            'member_id',
                            'order_number',
                            'status',
                            'payment_method',
                            'payment_status',
                            'payment_type',
                            'snap_token',
                            'paid_at',
                            'total_idr',
                            'created_at',
                        ]),
                ] : null,
            ],
            'bag' => fn (): array => $this->bagService->getBag($request),
            'siteSettings' => fn (): array => $this->cmsService->getStorefrontSitePayload(),
            'announcements' => fn () => $this->cmsService->getActiveAnnouncementBars(),
            'forgotPasswordFlash' => fn () => $request->session()->get('forgot_password'),
            'midtrans_active' => fn (): bool => $this->midtransSettingsService->getPublicConfig()['midtrans_active'],
            'midtrans_client_key' => fn (): string => $this->midtransSettingsService->getPublicConfig()['midtrans_client_key'],
            'midtrans_is_production' => fn (): bool => $this->midtransSettingsService->getPublicConfig()['midtrans_is_production'],
            'rajaongkir_active' => fn (): bool => $this->rajaOngkirSettingsService->isActive(),
            'flash' => [
                'id' => fn (): ?string => $this->resolveFlashId($request),
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'warning' => fn () => $request->session()->get('warning'),
                'info' => fn () => $request->session()->get('info'),
            ],
        ];
    }

    private function resolveFlashId(Request $request): ?string
    {
        foreach (['success', 'error', 'warning', 'info'] as $type) {
            if ($request->session()->has($type)) {
                return $this->flashId ??= (string) Str::uuid();
            }
        }

        return null;
    }
}
