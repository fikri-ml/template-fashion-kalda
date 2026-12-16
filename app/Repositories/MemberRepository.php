<?php

namespace App\Repositories;

use App\Models\Member;
use Illuminate\Support\Facades\Hash;

class MemberRepository
{
    public function findById(int $id): ?Member
    {
        return Member::query()->find($id);
    }

    public function findByEmail(string $email): ?Member
    {
        return Member::query()->where('email', $email)->first();
    }

    /**
     * @param  array<int, string>  $phones
     */
    public function findByPhoneVariants(array $phones): ?Member
    {
        if ($phones === []) {
            return null;
        }

        return Member::query()->whereIn('phone', $phones)->first();
    }

    public function updatePassword(Member $member, string $password): void
    {
        $member->forceFill([
            'password' => Hash::make($password),
        ])->save();
    }

    /**
     * @param  array{name: string, email: string, phone?: ?string, password: string, address?: ?string}  $attributes
     */
    public function create(array $attributes): Member
    {
        return Member::create([
            'name' => $attributes['name'],
            'email' => $attributes['email'],
            'phone' => $attributes['phone'] ?? null,
            'address' => $attributes['address'] ?? null,
            'password' => Hash::make($attributes['password']),
        ]);
    }

    public function createVerified(
        string $name,
        string $email,
        string $passwordHash,
        ?string $phone = null,
    ): Member {
        $member = new Member;
        $member->forceFill([
            'name' => $name,
            'email' => $email,
            'phone' => $phone,
            'password' => $passwordHash,
            'email_verified_at' => now(),
        ])->save();

        return $member;
    }
}
