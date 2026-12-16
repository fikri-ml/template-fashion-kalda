<?php

namespace App\Listeners;

use App\Models\Member;
use App\Services\BagService;
use Illuminate\Auth\Events\Login;

class MergeGuestBagOnLogin
{
    public function __construct(private readonly BagService $bagService) {}

    public function handle(Login $event): void
    {
        $request = request();

        if (! $request->hasSession() || ! $event->user instanceof Member) {
            return;
        }

        $this->bagService->mergeSessionToUser($request, $event->user);
    }
}
