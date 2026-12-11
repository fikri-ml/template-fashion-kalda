<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>KALDA — Email Configuration Test</title>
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
                                Email Configuration Test
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px 36px;">
                            <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#111111;">
                                Konfigurasi email berhasil terhubung.
                            </p>
                            <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#6E6C67;">
                                Email ini dikirim dari dashboard admin untuk memastikan kredensial SMTP yang aktif dapat digunakan oleh seluruh email transaksional, termasuk kode OTP registrasi.
                            </p>
                            <p style="margin:0;font-size:12px;line-height:1.6;color:#7A7873;">
                                Mailer: <strong>{{ config('mail.default') }}</strong><br>
                                Host: <strong>{{ config('mail.mailers.smtp.host') }}</strong><br>
                                Port: <strong>{{ config('mail.mailers.smtp.port') }}</strong><br>
                                Dikirim: <strong>{{ now()->format('d M Y H:i') }}</strong>
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:18px 36px;border-top:1px solid #E5E5E5;background-color:#FAF9F6;">
                            <p style="margin:0;font-size:11px;color:#8C8982;">
                                Tidak perlu membalas email ini.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
