<?php

namespace App\Repositories;

use App\Models\User;
use Illuminate\Support\Facades\Hash;

class UserRepository
{
    public function findByEmail(string $email): ?User
    {
        return User::query()->where('email', $email)->first();
    }

    /**
     * @param  array<int, string>  $phones
     */
    public function findByPhoneVariants(array $phones): ?User
    {
        if ($phones === []) {
            return null;
        }

        return User::query()->whereIn('phone', $phones)->first();
    }

    public function updatePassword(User $user, string $password): void
    {
        $user->forceFill([
            'password' => Hash::make($password),
        ])->save();
    }

    /**
     * @param  array{name: string, email: string, phone?: ?string, password: string}  $attributes
     */
    public function createCustomer(array $attributes): User
    {
        return User::create([
            'name' => $attributes['name'],
            'email' => $attributes['email'],
            'phone' => $attributes['phone'] ?? null,
            'password' => Hash::make($attributes['password']),
            'role' => 'customer',
        ]);
    }

    public function createVerifiedCustomer(
        string $name,
        string $email,
        string $passwordHash,
        ?string $phone = null,
    ): User {
        $user = new User;
        $user->forceFill([
            'name' => $name,
            'email' => $email,
            'phone' => $phone,
            'password' => $passwordHash,
            'role' => 'customer',
            'email_verified_at' => now(),
        ]);
        $user->save();

        return $user;
    }
}
