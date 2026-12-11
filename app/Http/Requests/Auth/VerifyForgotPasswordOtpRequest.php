<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class VerifyForgotPasswordOtpRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'identifier' => ['required', 'string', 'max:160'],
            'otp' => ['required', 'string', 'regex:/^\d{6}$/'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'identifier.required' => 'Data akun tidak ditemukan. Silakan ulangi proses reset password.',
            'otp.required' => 'Masukkan 6 digit kode OTP.',
            'otp.regex' => 'Kode OTP harus terdiri dari tepat 6 digit angka.',
        ];
    }
}
