<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductVariant extends Model
{
    use HasFactory;

    protected $fillable = [
        'product_id',
        'size_label',
        'stock',
        'price_override_idr',
        'is_available',
    ];

    protected function casts(): array
    {
        return [
            'product_id' => 'integer',
            'stock' => 'integer',
            'price_override_idr' => 'integer',
            'is_available' => 'boolean',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function effectivePriceIdr(): int
    {
        return (int) ($this->price_override_idr ?? $this->product?->price_idr ?? 0);
    }
}
