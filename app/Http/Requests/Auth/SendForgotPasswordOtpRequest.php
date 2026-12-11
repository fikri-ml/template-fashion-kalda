<?php

namespace App\Http\Requests\Auth;

use App\Services\ForgotPasswordOtpService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SendForgotPasswordOtpRequest extends FormRequest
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
            'otp_channel' => ['required', 'string', Rule::in(ForgotPasswordOtpService::CHANNELS)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'identifier.required' => 'Masukkan email atau nomor WhatsApp yang terdaftar.',
            'otp_channel.required' => 'Pilih metode pengiriman OTP.',
            'otp_channel.in' => 'Metode pengiriman OTP harus WhatsApp atau Email.',
        ];
    }
}
