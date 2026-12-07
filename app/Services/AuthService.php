<?php

namespace App\Services;

use App\Models\User;
use App\Repositories\UserRepository;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthService
{
    public function __construct(private readonly UserRepository $userRepository) {}

    public function attemptLogin(
        Request $request,
        string $email,
        string $password,
        bool $remember = false,
        ?string $expectedRole = null,
    ): User {
        if ($expectedRole === 'admin') {
            $candidate = $this->userRepository->findByEmail($email);

            if ($candidate !== null && Hash::check($password, $candidate->password) && ! $candidate->isAdmin()) {
                throw ValidationException::withMessages([
                    'email' => 'Akun ini tidak memiliki akses admin.',
                ]);
            }
        }

        if (! Auth::attempt(['email' => $email, 'password' => $password], $remember)) {
            throw ValidationException::withMessages([
                'email' => 'Email atau kata sandi tidak valid.',
            ]);
        }

        /** @var User $user */
        $user = $request->user();

        if ($expectedRole === 'admin' && ! $user->isAdmin()) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            throw ValidationException::withMessages([
                'email' => 'Akun ini tidak memiliki akses admin.',
            ]);
        }

        $request->session()->regenerate();

        return $user;
    }

    /**
     * @param  array{name: string, email: string, password: string}  $validated
     */
    public function registerCustomer(Request $request, array $validated): User
    {
        $user = $this->userRepository->createCustomer($validated);

        Auth::login($user);
        $request->session()->regenerate();

        return $user;
    }

    public function logout(Request $request): void
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
    }
}
