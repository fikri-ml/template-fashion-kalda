<?php

namespace App\Http\Controllers;

use App\Repositories\LookRepository;
use App\Repositories\ProductRepository;
use App\Services\CmsService;
use Inertia\Inertia;
use Inertia\Response;

class StorefrontController extends Controller
{
    public function __construct(
        private readonly LookRepository $lookRepository,
        private readonly ProductRepository $productRepository,
        private readonly CmsService $cmsService,
    ) {}

    public function index(): Response
    {
        return Inertia::render('Home', [
            'looks' => $this->lookRepository->getActiveStorefrontLooks(),
            'featuredSneakers' => $this->productRepository->getActiveFeaturedSneakers(),
            'campaignBanners' => $this->cmsService->getActiveCampaignBanners(),
            'homeSections' => $this->cmsService->getPublishedHomeSections(),
        ]);
    }
}
