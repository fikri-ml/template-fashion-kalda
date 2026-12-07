<?php

namespace App\Repositories;

use App\Models\RegistrationOtp;
use Carbon\CarbonInterface;

class OtpRepository
{
    public function upsertPending(
        string $name,
        string $email,
        string $passwordHash,
        string $code,
        CarbonInterface $expiresAt,
    ): RegistrationOtp {
        return RegistrationOtp::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password_hash' => $passwordHash,
                'code' => $code,
                'attempts' => 0,
                'expires_at' => $expiresAt,
                'verified_at' => null,
            ]
        );
    }

    public function findPendingByEmail(string $email): ?RegistrationOtp
    {
        return RegistrationOtp::query()
            ->where('email', $email)
            ->whereNull('verified_at')
            ->first();
    }

    public function incrementAttempts(RegistrationOtp $otp): void
    {
        $otp->increment('attempts');
    }

    public function refreshCode(
        RegistrationOtp $otp,
        string $code,
        CarbonInterface $expiresAt,
    ): RegistrationOtp {
        $otp->update([
            'code' => $code,
            'attempts' => 0,
            'expires_at' => $expiresAt,
        ]);

        return $otp->refresh();
    }

    public function markVerified(RegistrationOtp $otp): void
    {
        $otp->update([
            'verified_at' => now(),
        ]);
    }
}
