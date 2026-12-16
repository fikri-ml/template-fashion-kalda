<?php

namespace App\Services;

use App\Models\Member;
use App\Repositories\MemberRepository;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthService
{
    public function __construct(
        private readonly MemberRepository $memberRepository,
    ) {}

    public function attemptLogin(
        Request $request,
        string $identifier,
        string $password,
        bool $remember = false,
    ): Member {
        $trimmed = trim($identifier);
        $isEmail = filter_var($trimmed, FILTER_VALIDATE_EMAIL) !== false;
        $variants = $isEmail ? [] : self::phoneVariants($trimmed);

        $member = $isEmail
            ? $this->memberRepository->findByEmail(strtolower($trimmed))
            : ($variants !== [] ? $this->memberRepository->findByPhoneVariants($variants) : null);

        if ($member === null || ! Hash::check($password, $member->password)) {
            throw ValidationException::withMessages([
                'email' => 'Email/No. HP atau kata sandi salah.',
            ]);
        }

        Auth::guard('member')->login($member, $remember);
        $request->session()->regenerate(false);

        return $member;
    }

    /**
     * @param  array{name: string, email: string, phone?: ?string, password: string, address?: ?string}  $validated
     */
    public function registerCustomer(Request $request, array $validated): Member
    {
        if (isset($validated['phone'])) {
            $validated['phone'] = self::normalizePhone((string) $validated['phone']);
        }

        $member = $this->memberRepository->create($validated);

        Auth::guard('member')->login($member);
        $request->session()->regenerate(false);

        return $member;
    }

    public static function normalizePhone(?string $phone): ?string
    {
        $digits = preg_replace('/\D+/', '', (string) $phone);

        if ($digits === null || $digits === '') {
            return null;
        }

        if (str_starts_with($digits, '0')) {
            return '62'.substr($digits, 1);
        }

        if (str_starts_with($digits, '8')) {
            return '62'.$digits;
        }

        return $digits;
    }

    /**
     * @return array<int, string>
     */
    public static function phoneVariants(string $input): array
    {
        $digits = preg_replace('/\D+/', '', $input);

        if ($digits === null || strlen($digits) < 8) {
            return [];
        }

        $variants = [$digits];

        if (str_starts_with($digits, '0')) {
            $core = substr($digits, 1);
            $variants[] = '62'.$core;
            $variants[] = '+62'.$core;
        } elseif (str_starts_with($digits, '62')) {
            $core = substr($digits, 2);
            $variants[] = '0'.$core;
            $variants[] = '+'.$digits;
        } elseif (str_starts_with($digits, '8')) {
            $variants[] = '0'.$digits;
            $variants[] = '62'.$digits;
            $variants[] = '+62'.$digits;
        }

        return array_values(array_unique($variants));
    }

    public function logout(Request $request): void
    {
        Auth::guard('member')->logout();
        $request->session()->regenerateToken();
    }
}
