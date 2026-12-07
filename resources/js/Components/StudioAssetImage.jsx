import { useEffect, useState } from 'react';

export default function StudioAssetImage({
    src,
    alt = '',
    fallback = null,
    className = '',
    draggable = false,
    loading = 'lazy',
    decoding = 'async',
    ...rest
}) {
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
        setHasError(false);
    }, [src]);

    if (!src || hasError) {
        if (fallback) {
            return fallback;
        }

        return (
            <div
                aria-label={alt || 'Archive asset placeholder'}
                className="flex h-full w-full items-center justify-center border border-dashed border-black/15 font-mono text-[10px] uppercase tracking-[0.2em] text-black/35"
            >
                ARCHIVE ASSET
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            draggable={draggable}
            loading={loading}
            decoding={decoding}
            onError={() => setHasError(true)}
            className={`object-contain mix-blend-multiply ${className}`.trim()}
            {...rest}
        />
    );
}
