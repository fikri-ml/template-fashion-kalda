<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LookItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'look_id',
        'product_id',
        'default_variant_id',
        'pin_x',
        'pin_y',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'look_id' => 'integer',
            'product_id' => 'integer',
            'default_variant_id' => 'integer',
            'pin_x' => 'float',
            'pin_y' => 'float',
            'sort_order' => 'integer',
        ];
    }

    public function look(): BelongsTo
    {
        return $this->belongsTo(Look::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function defaultVariant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'default_variant_id');
    }
}
