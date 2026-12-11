<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NotificationTemplate extends Model
{
    use HasFactory;

    protected $fillable = [
        'key',
        'name',
        'description',
        'icon',
        'wa_enabled',
        'wa_template',
        'email_enabled',
        'email_subject',
        'email_template',
        'available_variables',
        'sent_count',
        'last_sent_at',
    ];

    protected function casts(): array
    {
        return [
            'wa_enabled' => 'boolean',
            'email_enabled' => 'boolean',
            'available_variables' => 'array',
            'sent_count' => 'integer',
            'last_sent_at' => 'datetime',
        ];
    }

    public function channelStatus(): string
    {
        if ($this->wa_enabled && $this->email_enabled) {
            return 'dual';
        }

        if ($this->wa_enabled) {
            return 'whatsapp';
        }

        if ($this->email_enabled) {
            return 'email';
        }

        return 'disabled';
    }
}
