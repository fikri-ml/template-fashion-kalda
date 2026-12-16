<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SendRegistrationOtpRequest extends FormRequest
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
            'name' => ['required', 'string', 'max:140'],
            'email' => ['required', 'email', 'max:160', 'unique:members,email'],
            'phone' => [
                Rule::requiredIf(fn (): bool => $this->input('otp_channel') === 'whatsapp'),
                'nullable',
                'string',
                'max:32',
                'regex:/^\+?[0-9\s\-()]{8,20}$/',
            ],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'otp_channel' => ['nullable', 'string', Rule::in(['whatsapp', 'email'])],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'phone.required' => 'Nomor WhatsApp wajib diisi jika memilih pengiriman OTP via WhatsApp.',
            'phone.regex' => 'Format nomor WhatsApp tidak valid. Contoh: 081234567890.',
        ];
    }
}
