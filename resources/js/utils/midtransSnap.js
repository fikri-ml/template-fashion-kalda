export function loadMidtransSnapScript(clientKey, isProduction = false) {
    if (typeof window === 'undefined' || !clientKey) {
        return Promise.resolve(null);
    }

    if (window.snap) {
        return Promise.resolve(window.snap);
    }

    const src = isProduction
        ? 'https://app.midtrans.com/snap/snap.js'
        : 'https://app.sandbox.midtrans.com/snap/snap.js';

    const existing = document.querySelector('script[data-midtrans-snap="true"]');
    if (existing) {
        return new Promise((resolve) => {
            existing.addEventListener('load', () => resolve(window.snap ?? null), { once: true });
            existing.addEventListener('error', () => resolve(null), { once: true });
        });
    }

    return new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.setAttribute('data-client-key', clientKey);
        script.setAttribute('data-midtrans-snap', 'true');
        script.onload = () => resolve(window.snap ?? null);
        script.onerror = () => resolve(null);
        document.head.appendChild(script);
    });
}
