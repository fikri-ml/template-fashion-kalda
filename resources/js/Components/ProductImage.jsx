import { useEffect, useState } from 'react';

export const PRODUCT_IMAGE_FALLBACK = '/images/product-placeholder.svg';

/**
 * Renders a product image with a safe fallback.
 *
 * Product image paths can point at /images/products, /images/kalda, or
 * /storage. If the resolved file is missing or unreadable, the browser fires
 * an error; we log the exact path for diagnosis and swap in a neutral
 * placeholder so users never see a broken image icon.
 */
export default function ProductImage({
    src,
    alt = '',
    fallback = PRODUCT_IMAGE_FALLBACK,
    className = '',
    onError,
    ...props
}) {
    const [currentSrc, setCurrentSrc] = useState(src || fallback);
    const [usedFallback, setUsedFallback] = useState(false);
    const [unavailable, setUnavailable] = useState(false);

    useEffect(() => {
        setCurrentSrc(src || fallback);
        setUsedFallback(false);
        setUnavailable(false);
    }, [src, fallback]);

    const handleError = (event) => {
        onError?.(event);

        if (!usedFallback) {
            console.warn(
                `[ProductImage] Missing or unreadable image "${src ?? ''}". Falling back to "${fallback}".`,
                { alt, src, fallback },
            );
            setUsedFallback(true);
            setCurrentSrc(fallback);

            return;
        }

        console.error(
            `[ProductImage] Fallback image "${fallback}" also failed to load.`,
            { alt, src, fallback },
        );
        setUnavailable(true);
    };

    if (unavailable || !currentSrc) {
        return (
            <span
                aria-label={alt ? `${alt} — image unavailable` : 'Image unavailable'}
                className={`flex items-center justify-center bg-[#F5F5F4] text-center text-[8px] uppercase tracking-wider text-[#7A7873] ${className}`}
            >
                No image
            </span>
        );
    }

    return (
        <img
            src={currentSrc}
            alt={alt}
            className={className}
            onError={handleError}
            data-image-fallback={usedFallback ? 'true' : undefined}
            {...props}
            title={usedFallback ? `Missing image: ${src ?? 'unknown path'}` : props.title}
        />
    );
}
