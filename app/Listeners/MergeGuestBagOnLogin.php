<?php

namespace App\Listeners;

use App\Models\User;
use App\Services\BagService;
use Illuminate\Auth\Events\Login;

class MergeGuestBagOnLogin
{
    public function __construct(private readonly BagService $bagService) {}

    public function handle(Login $event): void
    {
        $request = request();

        if (! $request->hasSession() || ! $event->user instanceof User) {
            return;
        }

        $this->bagService->mergeSessionToUser($request, $event->user);
    }
}
