<?php

use App\Http\Controllers\Admin\AdminAccountController;
use App\Http\Controllers\Admin\AdminAuthController;
use App\Http\Controllers\Admin\AdminLookController;
use App\Http\Controllers\Admin\AdminOrderController;
use App\Http\Controllers\Admin\AdminProductController;
use App\Http\Controllers\BagController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\StorefrontController;
use Illuminate\Support\Facades\Route;

Route::get('/', [StorefrontController::class, 'index'])->name('home');

Route::prefix('bag')->name('bag.')->group(function (): void {
    Route::post('/items', [BagController::class, 'store'])->name('items.store');
    Route::post('/look/{look}', [BagController::class, 'storeLook'])->name('look.store');
    Route::patch('/items/{key}', [BagController::class, 'update'])->name('items.update');
    Route::delete('/items/{key}', [BagController::class, 'destroy'])->name('items.destroy');
});

Route::get('/checkout', [CheckoutController::class, 'create'])->name('checkout.create');
Route::post('/checkout', [CheckoutController::class, 'store'])->name('checkout.store');
Route::get('/orders/{orderNumber}', [CheckoutController::class, 'show'])->name('orders.show');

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
    });
});
