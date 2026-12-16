<?php

use App\Http\Controllers\Admin\AdminAccountController;
use App\Http\Controllers\Admin\AdminAuthController;
use App\Http\Controllers\Admin\AdminBannerController;
use App\Http\Controllers\Admin\AdminCmsPageController;
use App\Http\Controllers\Admin\AdminLookController;
use App\Http\Controllers\Admin\AdminMediaController;
use App\Http\Controllers\Admin\AdminOrderController;
use App\Http\Controllers\Admin\AdminProductController;
use App\Http\Controllers\Admin\AdminSiteSettingController;
use App\Http\Controllers\Admin\MessageController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BagController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\ForgotPasswordController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ShippingController;
use App\Http\Controllers\StorefrontController;
use Illuminate\Support\Facades\Route;

Route::get('/', [StorefrontController::class, 'index'])->name('home');
Route::get('/products/{slug}', [StorefrontController::class, 'showProduct'])->name('products.show');

Route::post('/login', [AuthController::class, 'login'])->name('login.attempt');
Route::post('/register', [AuthController::class, 'register'])->name('register.store');
Route::post('/register/send-otp', [AuthController::class, 'sendRegisterOtp'])
    ->middleware('throttle:5,1,register-send-otp')
    ->name('register.otp.send');
Route::post('/register/verify-otp', [AuthController::class, 'verifyRegisterOtp'])
    ->middleware('throttle:10,1,register-verify-otp')
    ->name('register.otp.verify');
Route::post('/register/resend-otp', [AuthController::class, 'resendRegisterOtp'])
    ->middleware('throttle:5,1,register-resend-otp')
    ->name('register.otp.resend');
Route::post('/forgot-password/send-otp', [ForgotPasswordController::class, 'sendOtp'])
    ->middleware('throttle:5,1,forgot-password-send-otp')
    ->name('forgot-password.otp.send');
Route::post('/forgot-password/verify-otp', [ForgotPasswordController::class, 'verifyOtp'])
    ->middleware('throttle:10,1,forgot-password-verify-otp')
    ->name('forgot-password.otp.verify');
Route::post('/forgot-password/reset', [ForgotPasswordController::class, 'reset'])
    ->middleware('throttle:5,1,forgot-password-reset')
    ->name('forgot-password.reset');
Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

Route::middleware(['auth:member'])->group(function (): void {
    Route::prefix('bag')->name('bag.')->group(function (): void {
        Route::post('/items', [BagController::class, 'store'])->name('items.store');
        Route::post('/look/{look}', [BagController::class, 'storeLook'])->name('look.store');
        Route::patch('/items/{key}', [BagController::class, 'update'])->name('items.update');
        Route::delete('/items/{key}', [BagController::class, 'destroy'])->name('items.destroy');
    });

    Route::get('/checkout', [CheckoutController::class, 'create'])->name('checkout.create');
    Route::post('/checkout', [CheckoutController::class, 'store'])->name('checkout.store');
    Route::get('/orders/{orderNumber}', [CheckoutController::class, 'show'])->name('orders.show');
    Route::post('/orders/{orderNumber}/snap-token', [PaymentController::class, 'createSnapToken'])->name('orders.snap-token');
    Route::post('/orders/{orderNumber}/verify-payment', [PaymentController::class, 'verifyOrderPayment'])->name('orders.verify-payment');
});

Route::get('/shipping/destinations', [ShippingController::class, 'destinations'])->name('shipping.destinations');
Route::post('/shipping/cost', [ShippingController::class, 'cost'])->name('shipping.cost');
Route::post('/api/midtrans/notification', [PaymentController::class, 'notification'])->name('midtrans.notification');

Route::prefix('admin')->name('admin.')->group(function (): void {
    Route::get('/login', [AdminAuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AdminAuthController::class, 'login'])->name('login.attempt');

    Route::get('/forgot-password', [AdminAuthController::class, 'showForgotPassword'])->name('password.request');
    Route::post('/forgot-password', [AdminAuthController::class, 'sendResetLink'])->name('password.email');
    Route::get('/reset-password/{token}', [AdminAuthController::class, 'showResetPassword'])->name('password.reset');
    Route::post('/reset-password', [AdminAuthController::class, 'resetPassword'])->name('password.store');

    Route::middleware(['admin'])->group(function (): void {
        Route::post('/logout', [AdminAuthController::class, 'logout'])->name('logout');
        Route::put('/password', [AdminAccountController::class, 'updatePassword'])->name('password.update');
        Route::get('/', fn () => redirect()->route('admin.products.index'))->name('dashboard');

        Route::get('/products', [AdminProductController::class, 'index'])->name('products.index');
        Route::post('/products', [AdminProductController::class, 'store'])->name('products.store');
        Route::put('/products/{product}', [AdminProductController::class, 'update'])->name('products.update');
        Route::delete('/products/{product}', [AdminProductController::class, 'destroy'])->name('products.destroy');

        Route::get('/looks', [AdminLookController::class, 'index'])->name('looks.index');
        Route::post('/looks', [AdminLookController::class, 'store'])->name('looks.store');
        Route::put('/looks/{look}', [AdminLookController::class, 'update'])->name('looks.update');
        Route::delete('/looks/{look}', [AdminLookController::class, 'destroy'])->name('looks.destroy');

        Route::get('/orders', [AdminOrderController::class, 'index'])->name('orders.index');
        Route::patch('/orders/{order}/status', [AdminOrderController::class, 'updateStatus'])->name('orders.status');
        Route::post('/orders/{order}/mark-cod-paid', [AdminOrderController::class, 'markCodPaid'])->name('orders.mark-cod-paid');
        Route::post('/orders/{order}/sync-payment', [AdminOrderController::class, 'syncMidtrans'])->name('orders.sync-payment');
        Route::get('/orders/{order}/receipt', [AdminOrderController::class, 'receipt'])->name('orders.receipt');

        Route::get('/messages', [MessageController::class, 'index'])->name('messages.index');
        Route::post('/messages', [MessageController::class, 'store'])->name('messages.store');
        Route::patch('/messages/{template}/toggle', [MessageController::class, 'toggle'])->name('messages.toggle');
        Route::put('/messages/{template}', [MessageController::class, 'update'])->name('messages.update');
        Route::delete('/messages/{template}', [MessageController::class, 'destroy'])->name('messages.destroy');
        Route::post('/messages/{template}/test', [MessageController::class, 'test'])->name('messages.test');

        Route::get('/settings', [AdminSiteSettingController::class, 'index'])->name('settings.index');
        Route::put('/settings', [AdminSiteSettingController::class, 'update'])->name('settings.update');
        Route::put('/settings/midtrans', [AdminSiteSettingController::class, 'updateMidtrans'])->name('settings.midtrans.update');
        Route::put('/settings/shipping', [AdminSiteSettingController::class, 'updateShipping'])->name('settings.shipping.update');
        Route::put('/settings/email', [AdminSiteSettingController::class, 'updateEmail'])->name('settings.email.update');
        Route::post('/settings/email/test', [AdminSiteSettingController::class, 'testEmail'])
            ->middleware('throttle:5,1,admin-email-test')
            ->name('settings.email.test');

        Route::post('/settings/whatsapp', [AdminSiteSettingController::class, 'updateWhatsApp'])
            ->name('settings.whatsapp.update');
        Route::post('/settings/whatsapp/check-status', [AdminSiteSettingController::class, 'checkWhatsAppStatus'])
            ->middleware('throttle:10,1,admin-whatsapp-status')
            ->name('settings.whatsapp.status');
        Route::post('/settings/whatsapp/qr', [AdminSiteSettingController::class, 'whatsAppQrCode'])
            ->middleware('throttle:10,1,admin-whatsapp-qr')
            ->name('settings.whatsapp.qr');
        Route::post('/settings/whatsapp/test', [AdminSiteSettingController::class, 'testWhatsApp'])
            ->middleware('throttle:5,1,admin-whatsapp-test')
            ->name('settings.whatsapp.test');

        Route::get('/banners', [AdminBannerController::class, 'index'])->name('banners.index');
        Route::post('/banners', [AdminBannerController::class, 'store'])->name('banners.store');
        Route::put('/banners/{banner}', [AdminBannerController::class, 'update'])->name('banners.update');
        Route::delete('/banners/{banner}', [AdminBannerController::class, 'destroy'])->name('banners.destroy');

        Route::get('/pages', [AdminCmsPageController::class, 'index'])->name('pages.index');
        Route::post('/pages', [AdminCmsPageController::class, 'store'])->name('pages.store');
        Route::put('/pages/{cmsPage}', [AdminCmsPageController::class, 'update'])->name('pages.update');
        Route::delete('/pages/{cmsPage}', [AdminCmsPageController::class, 'destroy'])->name('pages.destroy');
        Route::post('/pages/{cmsPage}/sections', [AdminCmsPageController::class, 'storeSection'])->name('pages.sections.store');
        Route::put('/sections/{cmsSection}', [AdminCmsPageController::class, 'updateSection'])->name('sections.update');
        Route::delete('/sections/{cmsSection}', [AdminCmsPageController::class, 'destroySection'])->name('sections.destroy');

        Route::get('/media', [AdminMediaController::class, 'index'])->name('media.index');
        Route::post('/media', [AdminMediaController::class, 'store'])->name('media.store');
        Route::patch('/media/{mediaAsset}', [AdminMediaController::class, 'update'])->name('media.update');
        Route::delete('/media/{mediaAsset}', [AdminMediaController::class, 'destroy'])->name('media.destroy');
    });
});
