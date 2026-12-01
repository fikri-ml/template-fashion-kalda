<?php

namespace App\Http\Controllers;

use App\Models\Look;
use App\Models\Product;
use Inertia\Inertia;
use Inertia\Response;

class StorefrontController extends Controller
{
    public function index(): Response
    {
        $looks = Look::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->with([
                'items' => fn ($q) => $q->orderBy('sort_order'),
                'items.product.variants' => fn ($q) => $q->orderBy('id'),
                'items.defaultVariant',
            ])
            ->get();

        $featuredSneakers = Product::query()
            ->where('is_active', true)
            ->where('is_featured_sneaker', true)
            ->orderBy('sort_order')
            ->with([
                'variants' => fn ($q) => $q->orderBy('id'),
            ])
            ->get();

        return Inertia::render('Home', [
            'looks' => $looks,
            'featuredSneakers' => $featuredSneakers,
        ]);
    }
}
