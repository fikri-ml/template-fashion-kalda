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
     * @param  array{name: string, email: string, password: string}  $attributes
     */
    public function createCustomer(array $attributes): User
    {
        return User::create([
            'name' => $attributes['name'],
            'email' => $attributes['email'],
            'password' => Hash::make($attributes['password']),
            'role' => 'customer',
        ]);
    }

    public function createVerifiedCustomer(string $name, string $email, string $passwordHash): User
    {
        $user = new User;
        $user->forceFill([
            'name' => $name,
            'email' => $email,
            'password' => $passwordHash,
            'role' => 'customer',
            'email_verified_at' => now(),
        ]);
        $user->save();

        return $user;
    }
}
