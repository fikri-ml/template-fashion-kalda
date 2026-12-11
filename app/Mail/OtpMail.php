<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OtpMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $recipientName,
        public readonly string $code,
        public readonly int $expiryMinutes = 5,
        public readonly string $purpose = 'register',
        public readonly ?string $customSubject = null,
        public readonly ?string $customBody = null,
    ) {}

    public function envelope(): Envelope
    {
        $defaultSubject = $this->purpose === 'password_reset'
            ? 'KALDA — Kode Verifikasi Reset Password'
            : 'KALDA — Kode Verifikasi Registrasi';

        $subject = is_string($this->customSubject) && trim($this->customSubject) !== ''
            ? trim($this->customSubject)
            : $defaultSubject;

        return new Envelope(
            subject: $subject,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.otp',
        );
    }
}
