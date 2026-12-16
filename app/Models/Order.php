<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Order extends Model
{
    use HasFactory;

    protected $fillable = [
        'order_number',
        'user_id',
        'member_id',
        'customer_name',
        'customer_email',
        'customer_phone',
        'shipping_address',
        'shipping_city',
        'shipping_postal_code',
        'shipping_method',
        'shipping_courier',
        'shipping_service',
        'shipping_etd',
        'shipping_cost',
        'shipping_destination',
        'payment_method',
        'snap_token',
        'payment_status',
        'payment_type',
        'paid_at',
        'tracking_number',
        'status',
        'shipped_at',
        'cancelled_at',
        'stock_restored_at',
        'subtotal_idr',
        'shipping_cost_idr',
        'total_idr',
        'notes',
        'admin_notes',
    ];

    protected function casts(): array
    {
        return [
            'user_id' => 'integer',
            'member_id' => 'integer',
            'paid_at' => 'datetime',
            'shipped_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'stock_restored_at' => 'datetime',
            'subtotal_idr' => 'integer',
            'shipping_cost' => 'integer',
            'shipping_cost_idr' => 'integer',
            'total_idr' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public static function generateOrderNumber(): string
    {
        $date = now()->format('Ymd');
        $suffix = Str::upper(Str::random(4));

        return "KLD-{$date}-{$suffix}";
    }
}
