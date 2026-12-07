<?php

namespace App\Http\Middleware;

use App\Services\BagService;
use App\Services\CmsService;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function __construct(
        private readonly BagService $bagService,
        private readonly CmsService $cmsService,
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
                'user' => $request->user() ? [
                    'id' => $request->user()->id,
                    'name' => $request->user()->name,
                    'email' => $request->user()->email,
                    'role' => $request->user()->role,
                ] : null,
            ],
            'bag' => fn (): array => $this->bagService->getBag($request),
            'siteSettings' => fn (): array => $this->cmsService->getStorefrontSitePayload(),
            'announcements' => fn () => $this->cmsService->getActiveAnnouncementBars(),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ];
    }
}
