const loadPromises = new Map();

export function loadMidtransSnapScript(clientKey, isProduction = false) {
    if (typeof window === 'undefined' || !clientKey) {
        return Promise.resolve(null);
    }

    const src = isProduction
        ? 'https://app.midtrans.com/snap/snap.js'
        : 'https://app.sandbox.midtrans.com/snap/snap.js';

    const existing = document.querySelector('script[data-midtrans-snap="true"]');
    if (existing) {
        const sameSrc = existing.getAttribute('src') === src;
        const sameKey = existing.getAttribute('data-client-key') === clientKey;

        if (sameSrc && sameKey && window.snap && typeof window.snap.pay === 'function') {
            return Promise.resolve(window.snap);
        }

        if (!sameSrc || !sameKey) {
            existing.remove();
            loadPromises.clear();
        }
    } else if (window.snap && typeof window.snap.pay === 'function') {
        return Promise.resolve(window.snap);
    }

    const cacheKey = `${src}|${clientKey}`;
    if (loadPromises.has(cacheKey)) {
        return loadPromises.get(cacheKey);
    }

    const promise = new Promise((resolve) => {
        const current = document.querySelector('script[data-midtrans-snap="true"]');
        if (current && current.dataset.loaded === 'true') {
            resolve(window.snap ?? null);
            return;
        }

        if (current) {
            current.addEventListener('load', () => resolve(window.snap ?? null), { once: true });
            current.addEventListener('error', () => {
                loadPromises.delete(cacheKey);
                resolve(null);
            }, { once: true });
            return;
        }

        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.setAttribute('data-client-key', clientKey);
        script.setAttribute('data-midtrans-snap', 'true');
        script.onload = () => {
            script.dataset.loaded = 'true';
            resolve(window.snap ?? null);
        };
        script.onerror = () => {
            loadPromises.delete(cacheKey);
            resolve(null);
        };
        document.head.appendChild(script);
    });

    loadPromises.set(cacheKey, promise);

    return promise;
}
