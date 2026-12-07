import { router, usePage } from '@inertiajs/react';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { formatIdr } from '../utils/formatIdr';

const DEFAULT_WHATSAPP_NUMBER = '6283171715438';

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
    updateQuantity: () => {},
    removeItem: () => {},
    buildWhatsAppCheckoutUrl: () => '#',
});

export function CartProvider({ children }) {
    const { bag } = usePage().props;
    const items = bag?.items ?? [];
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

    const addItem = useCallback(
        (variantId, quantity = 1, { onSuccess, onFinish } = {}) => {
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
                        onSuccess?.();
                    },
                    onFinish: () => {
                        onFinish?.();
                    },
                },
            );
        },
        [],
    );

    const addLook = useCallback(
        (lookId, variantMap, { onSuccess, onFinish } = {}) => {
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
                        onSuccess?.();
                    },
                    onFinish: () => {
                        onFinish?.();
                    },
                },
            );
        },
        [],
    );

    const removeItem = useCallback((itemKey) => {
        if (!itemKey) {
            return;
        }

        setPendingKey(itemKey);
        router.delete(`/bag/items/${itemKey}`, {
            preserveScroll: true,
            preserveState: true,
            onFinish: () => setPendingKey(null),
        });
    }, []);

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
                    onFinish: () => setPendingKey(null),
                },
            );
        },
        [removeItem],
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
            updateQuantity,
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
            updateQuantity,
            removeItem,
            buildWhatsAppCheckoutUrl,
        ],
    );

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
    return useContext(CartContext);
}
