<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    use HasFactory;

    protected $fillable = [
        'sku',
        'name',
        'slug',
        'category',
        'eyebrow',
        'description',
        'price_idr',
        'weight',
        'primary_image',
        'primary_media_id',
        'gallery_images',
        'is_featured_sneaker',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'price_idr' => 'integer',
            'weight' => 'integer',
            'primary_media_id' => 'integer',
            'gallery_images' => 'array',
            'is_featured_sneaker' => 'boolean',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function primaryMedia(): BelongsTo
    {
        return $this->belongsTo(MediaAsset::class, 'primary_media_id');
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class)->orderBy('id');
    }

    public function lookItems(): HasMany
    {
        return $this->hasMany(LookItem::class);
    }

    public function looks(): BelongsToMany
    {
        return $this->belongsToMany(Look::class, 'look_items')
            ->withPivot(['default_variant_id', 'pin_x', 'pin_y', 'sort_order'])
            ->withTimestamps();
    }
}
