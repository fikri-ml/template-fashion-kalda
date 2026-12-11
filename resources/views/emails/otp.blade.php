<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ ($purpose ?? 'register') === 'password_reset' ? 'KALDA — Kode Verifikasi Reset Password' : 'KALDA — Kode Verifikasi Registrasi' }}</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F5F4;color:#111111;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:36px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#FFFFFF;border:1px solid #DCD9D2;">
                    <tr>
                        <td style="padding:32px 36px 20px;border-bottom:1px solid #E5E5E5;">
                            <p style="margin:0;font-size:20px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#111111;">
                                KALDA
                            </p>
                            <p style="margin:6px 0 0;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#7A7873;">
                                Jakarta Studio Archive
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px 36px;">
                            @if (!empty($customBody))
                                <div style="margin:0 0 24px;font-size:13px;line-height:1.7;color:#111111;white-space:pre-line;">{{ $customBody }}</div>
                            @else
                                <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#111111;">
                                    Halo {{ $recipientName }},
                                </p>
                                <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#6E6C67;">
                                    @if (($purpose ?? 'register') === 'password_reset')
                                        Gunakan kode verifikasi 6 digit berikut untuk mengatur ulang kata sandi akun Member Archive Anda:
                                    @else
                                        Gunakan kode verifikasi 6 digit berikut untuk menyelesaikan pendaftaran akun Member Archive Anda:
                                    @endif
                                </p>
                            @endif
                            <div style="margin:0 0 24px;padding:18px 24px;background-color:#F5F5F4;border:1px solid #DCD9D2;text-align:center;">
                                <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:28px;font-weight:700;letter-spacing:0.32em;color:#111111;">
                                    {{ $code }}
                                </span>
                            </div>
                            <p style="margin:0;font-size:12px;line-height:1.6;color:#7A7873;">
                                Kode ini berlaku selama <strong>{{ $expiryMinutes }} menit</strong>. Jangan bagikan kode ini kepada siapa pun.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:18px 36px;border-top:1px solid #E5E5E5;background-color:#FAF9F6;">
                            <p style="margin:0;font-size:11px;color:#8C8982;">
                                @if (($purpose ?? 'register') === 'password_reset')
                                    Jika Anda tidak meminta reset password di KALDA, abaikan email ini dan kata sandi Anda tetap aman.
                                @else
                                    Jika Anda tidak merasa mendaftar di KALDA, abaikan email ini.
                                @endif
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
