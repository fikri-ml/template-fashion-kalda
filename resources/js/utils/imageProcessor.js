function baseFilename(filename) {
    const clean = (filename || 'image').replace(/\.[^/.]+$/, '');
    const slug = clean
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-+|-+$/g, '');

    return slug || 'image';
}

function readBlobAsDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca data gambar.'));
        reader.readAsDataURL(blob);
    });
}

function loadImageDimensions(dataUrl) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            resolve({
                width: img.naturalWidth || 800,
                height: img.naturalHeight || 800,
            });
        };
        img.onerror = () => reject(new Error('Gagal memuat dimensi gambar.'));
        img.src = dataUrl;
    });
}

/**
 * Remove background from an image file in the browser and return a transparent PNG File.
 *
 * @param {File} file
 * @param {(status: { stage: string, progress: number, label: string }) => void} [onProgress]
 * @returns {Promise<File>}
 */
export async function removeBackgroundToPng(file, onProgress) {
    onProgress?.({ stage: 'loading', progress: 0, label: 'Memuat model AI hapus background…' });

    const { removeBackground } = await import('@imgly/background-removal');

    const resultBlob = await removeBackground(file, {
        device: 'cpu',
        model: 'isnet_quint8',
        proxyToWorker: false,
        output: {
            format: 'image/png',
            quality: 0.92,
        },
        progress: (key, current, total) => {
            const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;
            const isFetch = String(key || '').includes('fetch');
            onProgress?.({
                stage: isFetch ? 'downloading' : 'processing',
                progress: pct,
                label: isFetch
                    ? `Mengunduh model AI (${pct}%)…`
                    : `Menghapus background (${pct}%)…`,
            });
        },
    });

    const outName = `${baseFilename(file.name)}-transparent.png`;

    return new File([resultBlob], outName, {
        type: 'image/png',
        lastModified: Date.now(),
    });
}

/**
 * Convert an image file into a clean, dimension-preserving SVG File.
 * If the source is already an SVG, returns it normalized as image/svg+xml.
 *
 * @param {File} file
 * @param {{ maxWidth?: number }} [options]
 * @returns {Promise<File>}
 */
export async function convertImageToSvg(file, options = {}) {
    if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
        const text = await file.text();
        return new File([text], `${baseFilename(file.name)}.svg`, {
            type: 'image/svg+xml',
            lastModified: Date.now(),
        });
    }

    const dataUrl = await readBlobAsDataUrl(file);
    const { width: naturalW, height: naturalH } = await loadImageDimensions(dataUrl);

    const maxWidth = options.maxWidth ?? 1400;
    const scale = naturalW > maxWidth ? maxWidth / naturalW : 1;
    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));

    const svgContent = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
        `  <image href="${dataUrl}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet" />`,
        '</svg>',
    ].join('\n');

    return new File([svgContent], `${baseFilename(file.name)}.svg`, {
        type: 'image/svg+xml',
        lastModified: Date.now(),
    });
}

/**
 * Process an uploaded image file according to user toggles.
 *
 * @param {File} file
 * @param {{
 *   removeBackground?: boolean,
 *   convertToSvg?: boolean,
 *   onProgress?: (status: { stage: string, progress: number, label: string }) => void,
 * }} options
 * @returns {Promise<File>}
 */
export async function processUploadedImage(file, options = {}) {
    const { removeBackground = false, convertToSvg = false, onProgress } = options;

    let current = file;

    if (
        removeBackground &&
        current.type !== 'image/svg+xml' &&
        !current.name.toLowerCase().endsWith('.svg')
    ) {
        current = await removeBackgroundToPng(current, onProgress);
    }

    if (convertToSvg) {
        onProgress?.({ stage: 'svg', progress: 95, label: 'Mengonversi ke format SVG…' });
        current = await convertImageToSvg(current);
    }

    onProgress?.({ stage: 'done', progress: 100, label: 'Selesai diproses' });

    return current;
}
