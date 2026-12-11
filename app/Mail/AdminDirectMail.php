<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Headers;
use Illuminate\Queue\SerializesModels;

class AdminDirectMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $mailSubject,
        public readonly string $bodyText,
        public readonly string $category = 'manual',
        public readonly ?int $targetUserId = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->mailSubject,
        );
    }

    public function headers(): Headers
    {
        $text = [
            'X-Kalda-Category' => $this->category,
        ];

        if ($this->targetUserId !== null) {
            $text['X-Kalda-User-Id'] = (string) $this->targetUserId;
        }

        return new Headers(text: $text);
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.admin-direct',
        );
    }
}
