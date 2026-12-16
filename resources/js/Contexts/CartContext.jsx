import { router, usePage } from '@inertiajs/react';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { formatIdr } from '../utils/formatIdr';
import { useToast } from './ToastContext';

const DEFAULT_WHATSAPP_NUMBER = '6283171715438';
export const PENDING_PURCHASE_KEY = 'kalda_pending_purchase_action';
export const REQUIRE_LOGIN_EVENT = 'kalda:require-login';
export const PURCHASE_LOGIN_NOTICE = 'Silakan login sebagai member terlebih dahulu untuk membeli atau menambahkan produk ke tas.';

const CartContext = createContext({
    items: [],
    count: 0,
    subtotalIdr: 0,
    isOpen: false,
    pendingKey: null,
    openCart: () => {},
    closeCart: () => {},
    toggleCart: () => {},
    openBag: () => {},
    closeBag: () => {},
    addItem: () => {},
    addLook: () => {},
    requireLoginForPurchase: () => {},
    updateQuantity: () => {},
    updateItemSize: () => {},
    removeItem: () => {},
    buildWhatsAppCheckoutUrl: () => '#',
});

export function CartProvider({ children }) {
    const { bag, auth } = usePage().props;
    const isAuthenticated = Boolean(auth?.member);
    const { toast } = useToast();
    const items = useMemo(() => {
        const rawItems = bag?.items ?? [];

        return rawItems.map((item) => {
            const variants = Array.isArray(item.available_variants) ? item.available_variants : [];
            const inStockVariants = variants.filter(
                (variant) => variant.is_available !== false && Number(variant.stock) > 0,
            );
            const availableSizes = inStockVariants.length
                ? inStockVariants.map((variant) => variant.size_label)
                : [item.size_label].filter(Boolean);

            return {
                ...item,
                sizes: Array.isArray(item.sizes) && item.sizes.length ? item.sizes : availableSizes,
                availableSizes:
                    Array.isArray(item.availableSizes) && item.availableSizes.length
                        ? item.availableSizes
                        : availableSizes,
            };
        });
    }, [bag?.items]);
    const count = bag?.count ?? 0;
    const subtotalIdr = useMemo(() => {
        if (typeof bag?.subtotal_idr === 'number') {
            return bag.subtotal_idr;
        }
        return items.reduce(
            (sum, item) => sum + Number(item.unit_price_idr || 0) * Number(item.quantity || 1),
            0,
        );
    }, [bag?.subtotal_idr, items]);

    const [isOpen, setIsOpen] = useState(false);
    const [pendingKey, setPendingKey] = useState(null);

    const openCart = useCallback(() => setIsOpen(true), []);
    const closeCart = useCallback(() => setIsOpen(false), []);
    const toggleCart = useCallback(() => setIsOpen((prev) => !prev), []);

    const requireLoginForPurchase = useCallback((pendingAction) => {
        if (typeof window === 'undefined') {
            return;
        }

        if (pendingAction) {
            try {
                window.sessionStorage.setItem(PENDING_PURCHASE_KEY, JSON.stringify(pendingAction));
            } catch {
                // ignore storage errors
            }
        }

        window.dispatchEvent(
            new CustomEvent(REQUIRE_LOGIN_EVENT, {
                detail: { message: PURCHASE_LOGIN_NOTICE },
            }),
        );
    }, []);

    const addItem = useCallback(
        (variantId, quantity = 1, { onSuccess, onFinish } = {}) => {
            if (!isAuthenticated) {
                requireLoginForPurchase({ type: 'addItem', variantId, quantity });
                onFinish?.();
                return;
            }

            if (!variantId) {
                onFinish?.();
                return;
            }

            router.post(
                '/bag/items',
                { product_variant_id: variantId, quantity },
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        setIsOpen(true);
                        toast({
                            type: 'success',
                            title: 'BERHASIL',
                            message: 'Item ditambahkan ke tas.',
                        });
                        onSuccess?.();
                    },
                    onFinish: () => {
                        onFinish?.();
                    },
                },
            );
        },
        [isAuthenticated, requireLoginForPurchase, toast],
    );

    const addLook = useCallback(
        (lookId, variantMap, { onSuccess, onFinish } = {}) => {
            if (!isAuthenticated) {
                requireLoginForPurchase({ type: 'addLook', lookId, variantMap });
                onFinish?.();
                return;
            }

            if (!lookId) {
                onFinish?.();
                return;
            }

            router.post(
                `/bag/look/${lookId}`,
                { variants: variantMap },
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        setIsOpen(true);
                        toast({
                            type: 'success',
                            title: 'BERHASIL',
                            message: 'Seluruh outfit ditambahkan ke tas.',
                        });
                        onSuccess?.();
                    },
                    onFinish: () => {
                        onFinish?.();
                    },
                },
            );
        },
        [toast],
    );

    const removeItem = useCallback((itemKey) => {
        if (!itemKey) {
            return;
        }

        setPendingKey(itemKey);
        router.delete(`/bag/items/${itemKey}`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                toast({
                    type: 'info',
                    title: 'DIHAPUS',
                    message: 'Item dihapus dari tas.',
                });
            },
            onFinish: () => setPendingKey(null),
        });
    }, [toast]);

    const updateQuantity = useCallback(
        (itemKey, nextQty) => {
            if (!itemKey) {
                return;
            }

            if (nextQty <= 0) {
                removeItem(itemKey);
                return;
            }

            setPendingKey(itemKey);
            router.patch(
                `/bag/items/${itemKey}`,
                { quantity: nextQty },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: () => {
                        toast({
                            type: 'success',
                            title: 'DIPERBARUI',
                            message: 'Jumlah item diperbarui.',
                        });
                    },
                    onFinish: () => setPendingKey(null),
                },
            );
        },
        [removeItem, toast],
    );

    const updateItemSize = useCallback(
        (itemKeyOrId, oldSize, newSize) => {
            if (!itemKeyOrId || !newSize || newSize === oldSize) {
                return;
            }

            const item = items.find(
                (candidate) =>
                    String(candidate.key) === String(itemKeyOrId) ||
                    String(candidate.product_variant_id) === String(itemKeyOrId),
            );

            if (!item || item.size_label === newSize) {
                return;
            }

            const variants = Array.isArray(item.available_variants) ? item.available_variants : [];
            const targetVariant = variants.find(
                (variant) =>
                    variant.size_label === newSize &&
                    variant.is_available !== false &&
                    Number(variant.stock) > 0,
            );

            if (!targetVariant) {
                return;
            }

            setPendingKey(item.key);
            router.patch(
                `/bag/items/${item.key}`,
                { product_variant_id: targetVariant.id },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: () => {
                        toast({
                            type: 'success',
                            title: 'DIPERBARUI',
                            message: 'Ukuran item diperbarui.',
                        });
                    },
                    onFinish: () => setPendingKey(null),
                },
            );
        },
        [items, toast],
    );

    const buildWhatsAppCheckoutUrl = useCallback(
        (whatsappNumber = DEFAULT_WHATSAPP_NUMBER) => {
            if (!items.length) {
                return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                    'Halo KALDA Studio, saya ingin bertanya mengenai koleksi/pesanan.',
                )}`;
            }

            const lines = items.map(
                (item, idx) =>
                    `${idx + 1}. ${item.name} (SIZE: ${item.size_label}) × ${item.quantity} — ${formatIdr(
                        Number(item.unit_price_idr || 0) * Number(item.quantity || 1),
                    )}`,
            );

            const message = [
                'Halo KALDA Studio, saya ingin melanjutkan pesanan berikut:',
                '',
                ...lines,
                '',
                `Subtotal: ${formatIdr(subtotalIdr)}`,
            ].join('\n');

            return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
        },
        [items, subtotalIdr],
    );

    const value = useMemo(
        () => ({
            items,
            count,
            subtotalIdr,
            isOpen,
            pendingKey,
            openCart,
            closeCart,
            toggleCart,
            openBag: openCart,
            closeBag: closeCart,
            addItem,
            addLook,
            requireLoginForPurchase,
            updateQuantity,
            updateItemSize,
            removeItem,
            buildWhatsAppCheckoutUrl,
        }),
        [
            items,
            count,
            subtotalIdr,
            isOpen,
            pendingKey,
            openCart,
            closeCart,
            toggleCart,
            addItem,
            addLook,
            requireLoginForPurchase,
            updateQuantity,
            updateItemSize,
            removeItem,
            buildWhatsAppCheckoutUrl,
        ],
    );

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
    return useContext(CartContext);
}
