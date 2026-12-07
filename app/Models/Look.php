<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Look extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'title',
        'slug',
        'subtitle',
        'hero_image',
        'hero_media_id',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'hero_media_id' => 'integer',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function heroMedia(): BelongsTo
    {
        return $this->belongsTo(MediaAsset::class, 'hero_media_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(LookItem::class)->orderBy('sort_order');
    }

    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'look_items')
            ->withPivot(['default_variant_id', 'pin_x', 'pin_y', 'sort_order'])
            ->withTimestamps()
            ->orderByPivot('sort_order');
    }
}
