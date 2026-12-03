<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CmsSection extends Model
{
    use HasFactory;

    protected $fillable = [
        'cms_page_id',
        'section_key',
        'type',
        'title',
        'subtitle',
        'body',
        'media_asset_id',
        'image_path',
        'payload_json',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'cms_page_id' => 'integer',
            'media_asset_id' => 'integer',
            'payload_json' => 'array',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function page(): BelongsTo
    {
        return $this->belongsTo(CmsPage::class, 'cms_page_id');
    }

    public function mediaAsset(): BelongsTo
    {
        return $this->belongsTo(MediaAsset::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }
}
