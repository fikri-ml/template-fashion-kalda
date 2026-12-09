import { Head, router, useForm } from '@inertiajs/react';
import { FolderOpen, Images, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import AdminFilterBar from '../../Components/AdminFilterBar';
import AdminModal from '../../Components/AdminModal';
import AdminPagination from '../../Components/AdminPagination';
import AdminProductPicker from '../../Components/AdminProductPicker';
import MediaPickerModal from '../../Components/MediaPickerModal';
import ProductImage from '../../Components/ProductImage';
import AdminLayout from '../../Layouts/AdminLayout';
import { titleCase } from '../../utils/formatText';
import { processUploadedImage } from '../../utils/imageProcessor';

const PIN_AUTO_COORDINATES = {
    headwear: { x: 50, y: 12 },
    outerwear: { x: 44, y: 34 },
    tops: { x: 53, y: 38 },
    bags: { x: 38, y: 52 },
    bottoms: { x: 47, y: 64 },
    footwear: { x: 46, y: 88 },
};

const PIN_CATEGORY_KEYWORDS = [
    ['headwear', ['headwear', 'hats', 'hat', 'caps', 'cap', 'beanie', 'beret']],
    ['outerwear', ['outerwear', 'jackets', 'jacket', 'blazers', 'blazer', 'coat', 'trench', 'parka']],
    ['tops', ['tops', 'top', 'knitwear', 'knit', 'shirts', 'shirt', 'hoodies', 'hoodie', 'sweaters', 'sweater', 'tee']],
    ['bags', ['bags', 'bag', 'accessories', 'accessory', 'tote', 'belt', 'scarf']],
    ['bottoms', ['bottoms', 'bottom', 'trousers', 'trouser', 'pants', 'pant', 'denim', 'jeans', 'chinos', 'chino', 'shorts']],
    ['footwear', ['footwear', 'sneakers', 'sneaker', 'shoes', 'shoe', 'boots', 'boot', 'loafers', 'loafer', 'sandals', 'sandal']],
];

const PIN_SIMILAR_ANCHORS = {
    outerwear: ['outerwear', 'tops'],
    tops: ['outerwear', 'tops'],
};

const PIN_DUPLICATE_OFFSETS = [
    { x: 5, y: 5 },
    { x: -5, y: -5 },
    { x: 5, y: -5 },
    { x: -5, y: 5 },
];

const clampPin = (value) => Math.min(100, Math.max(0, value));

const resolvePinAnchor = (product) => {
    const category = String(product?.category ?? '').trim().toLowerCase();
    const descriptor = [category, product?.eyebrow, product?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

    const categoryRule = PIN_CATEGORY_KEYWORDS.find(([, keywords]) =>
        keywords.some((keyword) => category.includes(keyword)),
    );

    if (categoryRule) {
        return categoryRule[0];
    }

    const descriptorRule = PIN_CATEGORY_KEYWORDS.find(([, keywords]) =>
        keywords.some((keyword) => descriptor.includes(keyword)),
    );

    return descriptorRule?.[0] ?? 'fallback';
};

/**
 * Picks a pin position from the product category, then nudges it when a similar
 * category (or the same category) already exists earlier in the look.
 */
const getAutoPinCoordinates = (product, index, existingItems = [], productCatalog = []) => {
    const anchor = resolvePinAnchor(product);
    const base =
        anchor === 'fallback'
            ? {
                  x: index % 2 === 0 ? 46 : 54,
                  y: Math.min(25 + index * 16, 85),
              }
            : PIN_AUTO_COORDINATES[anchor];

    const similarAnchors = PIN_SIMILAR_ANCHORS[anchor] ?? [anchor];
    const priorItems = existingItems.slice(0, index);
    const similarCount = priorItems.filter((item) => {
        const priorProduct = productCatalog.find(
            (candidate) => Number(candidate.id) === Number(item.product_id),
        );

        return similarAnchors.includes(resolvePinAnchor(priorProduct));
    }).length;

    const offset =
        similarCount > 0
            ? PIN_DUPLICATE_OFFSETS[(similarCount - 1) % PIN_DUPLICATE_OFFSETS.length]
            : { x: 0, y: 0 };

    let x = clampPin(base.x + offset.x);
    let y = clampPin(base.y + offset.y);

    let attempts = 0;
    while (
        attempts < 8 &&
        priorItems.some((item) => Number(item.pin_x) === x && Number(item.pin_y) === y)
    ) {
        x = clampPin(x + 5);
        y = clampPin(y + (attempts % 2 === 0 ? 5 : -5));
        attempts += 1;
    }

    return { pin_x: x, pin_y: y };
};

const emptyLook = (products) => {
    const firstProduct = products[0];
    return {
        code: '',
        title: '',
        slug: '',
        subtitle: '',
        hero_image: '/images/kalda/looks/look-01.svg',
        hero_image_file: null,
        is_active: true,
        sort_order: 0,
        items: firstProduct
            ? [
                  {
                      product_id: firstProduct.id,
                      default_variant_id: firstProduct.variants?.[0]?.id ?? '',
                      ...getAutoPinCoordinates(firstProduct, 0, [], products),
                      sort_order: 1,
                  },
              ]
            : [],
    };
};

export default function Looks({ looks = [], products = [], filters = {} }) {
    const lookRows = Array.isArray(looks) ? looks : (looks?.data ?? []);
    const totalCount = Array.isArray(looks) ? looks.length : (looks?.total ?? lookRows.length);
    const [editingId, setEditingId] = useState(null);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
    const [heroPreview, setHeroPreview] = useState(null);
    const [removeBgEnabled, setRemoveBgEnabled] = useState(true);
    const [convertSvgEnabled, setConvertSvgEnabled] = useState(false);
    const [imageProcessing, setImageProcessing] = useState({ active: false, label: '', progress: 0, error: '' });
    const heroFileInputRef = useRef(null);
    const { data, setData, post, processing, errors, reset, clearErrors, transform } = useForm(emptyLook(products));

    useEffect(() => {
        if (!data.hero_image_file) {
            setHeroPreview(null);

            return undefined;
        }

        const previewUrl = URL.createObjectURL(data.hero_image_file);
        setHeroPreview(previewUrl);

        return () => URL.revokeObjectURL(previewUrl);
    }, [data.hero_image_file]);

    const startCreate = () => {
        setEditingId(null);
        clearErrors();
        reset();
        setData(emptyLook(products));
        setImageProcessing({ active: false, label: '', progress: 0, error: '' });
        if (heroFileInputRef.current) {
            heroFileInputRef.current.value = '';
        }
    };

    const openCreateModal = () => {
        startCreate();
        setIsCreateModalOpen(true);
    };

    const closeCreateModal = () => {
        if (processing) return;
        setIsCreateModalOpen(false);
        startCreate();
    };

    const startEdit = (look) => {
        clearErrors();
        setEditingId(look.id);
        setData({
            code: look.code,
            title: look.title,
            slug: look.slug,
            subtitle: look.subtitle ?? '',
            hero_image: look.hero_image,
            hero_image_file: null,
            is_active: Boolean(look.is_active),
            sort_order: look.sort_order ?? 0,
            items: (look.items ?? []).map((item) => ({
                product_id: item.product_id,
                default_variant_id: item.default_variant_id ?? '',
                pin_x: item.pin_x,
                pin_y: item.pin_y,
                sort_order: item.sort_order ?? 1,
            })),
        });
        setIsCreateModalOpen(true);
    };

    const handleHeroFileChange = async (e) => {
        const rawFile = e.target.files?.[0] ?? null;
        if (!rawFile) {
            setData('hero_image_file', null);
            return;
        }

        if (!removeBgEnabled && !convertSvgEnabled) {
            setImageProcessing({ active: false, label: '', progress: 0, error: '' });
            setData('hero_image_file', rawFile);
            return;
        }

        setImageProcessing({ active: true, label: 'Memproses foto model…', progress: 5, error: '' });
        try {
            const processed = await processUploadedImage(rawFile, {
                removeBackground: removeBgEnabled,
                convertToSvg: convertSvgEnabled,
                onProgress: (status) => {
                    setImageProcessing({
                        active: true,
                        label: status.label,
                        progress: status.progress,
                        error: '',
                    });
                },
            });
            setData('hero_image_file', processed);
            setImageProcessing({ active: false, label: `Siap: ${processed.name}`, progress: 100, error: '' });
        } catch (err) {
            if (heroFileInputRef.current) {
                heroFileInputRef.current.value = '';
            }
            setData('hero_image_file', null);
            setImageProcessing({
                active: false,
                label: '',
                progress: 0,
                error:
                    (err?.message ? `${err.message} ` : '') +
                    'Gagal menghapus background di browser. Silakan coba lagi atau nonaktifkan "Hapus Background" jika ingin mengunggah file asli.',
            });
        }
    };

    const clearHeroFile = () => {
        setData('hero_image_file', null);
        setImageProcessing({ active: false, label: '', progress: 0, error: '' });
        if (heroFileInputRef.current) {
            heroFileInputRef.current.value = '';
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (imageProcessing.active) {
            return;
        }

        transform((current) => {
            const payload = { ...current };
            if (!payload.hero_image_file) {
                delete payload.hero_image_file;
            }
            if (editingId) {
                payload._method = 'put';
            }
            return payload;
        });

        post(editingId ? `/admin/looks/${editingId}` : '/admin/looks', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setIsCreateModalOpen(false);
                startCreate();
            },
            onError: () => {
                document.getElementById('admin-modal')?.scrollTo({ top: 0, behavior: 'smooth' });
            },
        });
    };

    const handleDelete = (look) => {
        if (!window.confirm(`Delete Look ${look.code}?`)) {
            return;
        }
        router.delete(`/admin/looks/${look.id}`, { preserveScroll: true });
    };

    const addItemRow = () => {
        const firstProduct = products[0];
        if (!firstProduct) {
            return;
        }
        const nextIndex = data.items.length;
        setData('items', [
            ...data.items,
            {
                product_id: firstProduct.id,
                default_variant_id: firstProduct.variants?.[0]?.id ?? '',
                ...getAutoPinCoordinates(firstProduct, nextIndex, data.items, products),
                sort_order: nextIndex + 1,
            },
        ]);
    };

    const autoArrangePins = () => {
        const arranged = [];

        data.items.forEach((item, index) => {
            const product = products.find((candidate) => Number(candidate.id) === Number(item.product_id));
            arranged.push({
                ...item,
                ...getAutoPinCoordinates(product, index, arranged, products),
            });
        });

        setData('items', arranged);
    };

    const updateItemRow = (idx, field, value) => {
        const next = data.items.map((item, i) => {
            if (i !== idx) {
                return item;
            }
            if (field === 'product_id') {
                const prod = products.find((p) => p.id === Number(value));
                return {
                    ...item,
                    product_id: Number(value),
                    default_variant_id: prod?.variants?.[0]?.id ?? '',
                    ...getAutoPinCoordinates(prod, idx, data.items, products),
                };
            }
            return { ...item, [field]: value };
        });
        setData('items', next);
    };

    const removeItemRow = (idx) => {
        setData(
            'items',
            data.items.filter((_, i) => i !== idx),
        );
    };

    const errorMessages = Object.values(errors).filter(Boolean);

    return (
        <AdminLayout title="Looks">
            <Head title="Admin Looks" />

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                    {totalCount} editorial {totalCount === 1 ? 'look' : 'looks'} in the archive
                </p>
                <button type="button" onClick={openCreateModal} className="btn-primary px-4 py-2 text-sm">
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    New look
                </button>
            </div>

            <AdminFilterBar
                routeUrl="/admin/looks"
                filters={filters}
                searchPlaceholder="Search look code or title…"
                selects={[
                    {
                        name: 'status',
                        label: 'Status',
                        options: [
                            { value: 'all', label: 'All status' },
                            { value: 'active', label: 'Active' },
                            { value: 'inactive', label: 'Inactive' },
                        ],
                    },
                ]}
            />

            {lookRows.length === 0 ? (
                <div className="rounded-lg border border-line bg-surface p-12 text-center">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-muted">
                        <Images className="h-5 w-5" strokeWidth={1.6} />
                    </span>
                    <h2 className="mt-4 text-base font-medium text-ink">No looks yet</h2>
                    <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
                        Create an editorial look and pin the pieces customers can shop directly from the image.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {lookRows.map((look) => (
                        <article key={look.id} className="overflow-hidden rounded-lg border border-line bg-surface">
                            <div className="relative flex aspect-[4/5] items-center justify-center bg-subtle/70 p-4">
                                <ProductImage
                                    src={look.hero_image}
                                    alt={look.title}
                                    className="h-full w-full object-contain"
                                />
                                <span className="absolute left-3 top-3 rounded-full border border-line bg-surface/90 px-2.5 py-1 text-[11px] font-medium text-muted backdrop-blur-sm">
                                    Look {look.code}
                                </span>
                                <span
                                    className={`badge absolute right-3 top-3 ${
                                        look.is_active
                                            ? 'bg-olive-soft text-olive'
                                            : 'bg-slate-soft text-slate'
                                    }`}
                                >
                                    {look.is_active ? 'Live' : 'Hidden'}
                                </span>
                            </div>

                            <div className="p-4">
                                <h3 className="font-[family-name:var(--font-display)] text-base font-semibold tracking-[-0.02em] text-ink">
                                    {titleCase(look.title)}
                                </h3>
                                {look.subtitle && (
                                    <p className="mt-0.5 line-clamp-1 text-sm text-muted">
                                        {titleCase(look.subtitle)}
                                    </p>
                                )}
                                <p className="mt-2 text-xs text-muted">
                                    {look.items?.length ?? 0} pieces · Sort {look.sort_order ?? 0}
                                </p>

                                <div className="mt-4 flex items-center gap-4 border-t border-line pt-3 text-sm">
                                    <button
                                        type="button"
                                        onClick={() => startEdit(look)}
                                        className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(look)}
                                        className="font-medium text-terracotta transition-colors hover:text-[#8F4930]"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}

            <AdminModal
                open={isCreateModalOpen}
                onClose={closeCreateModal}
                title={editingId ? `Edit look ${data.code}` : 'New look'}
                busy={processing}
                maxWidth="max-w-3xl"
            >
                <form onSubmit={handleSubmit} className="space-y-6">
                    {errorMessages.length > 0 && (
                        <div className="rounded-md border border-terracotta/20 bg-terracotta-soft px-4 py-3 text-sm text-terracotta" role="alert">
                            <p className="font-medium">Please check the following fields:</p>
                            <ul className="mt-2 list-disc space-y-1 pl-4">
                                {errorMessages.map((message, index) => (
                                    <li key={index}>{message}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    <section>
                        <h3 className="text-sm font-semibold text-ink">Look details</h3>
                        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div>
                                <label htmlFor="code" className="field-label">
                                    Code
                                </label>
                                <input
                                    id="code"
                                    type="text"
                                    value={data.code}
                                    onChange={(e) => setData('code', e.target.value)}
                                    placeholder="07"
                                    className="field-input"
                                    required
                                />
                                {errors.code && <p className="field-error">{errors.code}</p>}
                            </div>
                            <div className="sm:col-span-2">
                                <label htmlFor="title" className="field-label">
                                    Title
                                </label>
                                <input
                                    id="title"
                                    type="text"
                                    value={data.title}
                                    onChange={(e) => setData('title', e.target.value)}
                                    className="field-input"
                                    required
                                />
                                {errors.title && <p className="field-error">{errors.title}</p>}
                            </div>
                            <div className="sm:col-span-3">
                                <label htmlFor="subtitle" className="field-label">
                                    Subtitle
                                </label>
                                <input
                                    id="subtitle"
                                    type="text"
                                    value={data.subtitle}
                                    onChange={(e) => setData('subtitle', e.target.value)}
                                    className="field-input"
                                    placeholder="A short styling note for the look"
                                />
                                {errors.subtitle && <p className="field-error">{errors.subtitle}</p>}
                            </div>
                            <div className="sm:col-span-2 space-y-3">
                                <label htmlFor="hero_image" className="field-label">
                                    Hero image
                                </label>
                                <div className="flex flex-col gap-3 sm:flex-row">
                                    <div
                                        className="flex h-36 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line"
                                        style={{
                                            backgroundImage:
                                                'linear-gradient(45deg, #EFEFED 25%, transparent 25%), linear-gradient(-45deg, #EFEFED 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #EFEFED 75%), linear-gradient(-45deg, transparent 75%, #EFEFED 75%)',
                                            backgroundSize: '12px 12px',
                                            backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                                            backgroundColor: '#FFFFFF',
                                        }}
                                    >
                                        {heroPreview || data.hero_image ? (
                                            <ProductImage
                                                src={heroPreview ?? data.hero_image}
                                                alt="Look hero preview"
                                                className="h-full w-full object-contain p-1"
                                            />
                                        ) : (
                                            <span className="px-2 text-center text-xs text-muted">No image</span>
                                        )}
                                    </div>

                                    <div className="min-w-0 flex-1 space-y-2.5">
                                        <div className="flex flex-wrap gap-2">
                                            <input
                                                id="hero_image"
                                                type="text"
                                                value={data.hero_image}
                                                onChange={(e) => setData('hero_image', e.target.value)}
                                                className="field-input flex-1"
                                                required={!data.hero_image_file}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setMediaPickerOpen(true)}
                                                className="btn-secondary shrink-0 px-3 py-2 text-xs"
                                            >
                                                <FolderOpen className="h-3.5 w-3.5" />
                                                Media Library
                                            </button>
                                        </div>
                                        {errors.hero_image && <p className="field-error">{errors.hero_image}</p>}

                                        <div className="flex flex-wrap items-center gap-4 rounded-md border border-line bg-canvas px-3 py-2">
                                            <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={removeBgEnabled}
                                                    onChange={(e) => setRemoveBgEnabled(e.target.checked)}
                                                    className="accent-ink"
                                                />
                                                Hapus Background (PNG Transparan)
                                            </label>
                                            <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={convertSvgEnabled}
                                                    onChange={(e) => setConvertSvgEnabled(e.target.checked)}
                                                    className="accent-ink"
                                                />
                                                Convert ke SVG
                                            </label>
                                        </div>

                                        <div>
                                            <input
                                                id="hero_image_file"
                                                ref={heroFileInputRef}
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,.svg"
                                                onChange={handleHeroFileChange}
                                                disabled={imageProcessing.active}
                                                className="block w-full text-xs text-muted file:mr-3 file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-2 file:text-xs file:font-medium file:text-white hover:file:bg-[#2A2A2F] disabled:opacity-50"
                                            />
                                            {imageProcessing.active && (
                                                <div className="mt-2 space-y-1">
                                                    <p className="text-xs font-medium text-ink">{imageProcessing.label}</p>
                                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                                                        <div
                                                            className="h-full bg-ink transition-all duration-200"
                                                            style={{ width: `${imageProcessing.progress}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                            {imageProcessing.error && (
                                                <div
                                                    role="alert"
                                                    className="mt-2 rounded-md border border-terracotta/30 bg-terracotta-soft px-3 py-2 text-xs text-terracotta"
                                                >
                                                    {imageProcessing.error}
                                                </div>
                                            )}
                                            {!imageProcessing.active && data.hero_image_file && (
                                                <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-olive">
                                                    <span className="truncate font-medium">
                                                        Siap diunggah: {data.hero_image_file.name}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={clearHeroFile}
                                                        className="shrink-0 font-medium text-ink underline decoration-line-strong underline-offset-4"
                                                    >
                                                        Clear
                                                    </button>
                                                </div>
                                            )}
                                            {errors.hero_image_file && (
                                                <p className="field-error">{errors.hero_image_file}</p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label htmlFor="sort_order" className="field-label">
                                    Sort order
                                </label>
                                <input
                                    id="sort_order"
                                    type="number"
                                    value={data.sort_order}
                                    onChange={(e) => setData('sort_order', Number(e.target.value))}
                                    className="field-input"
                                />
                                {errors.sort_order && <p className="field-error">{errors.sort_order}</p>}
                            </div>
                        </div>

                        <label className="mt-4 flex items-center gap-2 text-sm text-ink">
                            <input
                                type="checkbox"
                                checked={data.is_active}
                                onChange={(e) => setData('is_active', e.target.checked)}
                                className="h-4 w-4 rounded border-line-strong accent-ink"
                            />
                            Active on storefront
                        </label>
                    </section>

                    <section className="border-t border-line pt-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-semibold text-ink">Pieces and hotspots</h3>
                                <p className="mt-0.5 text-xs text-muted">
                                    Pin coordinates are percentages from the top-left of the look image.
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={autoArrangePins}
                                    disabled={data.items.length === 0}
                                    className="btn-secondary px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                                    title="Atur ulang semua pin berdasarkan kategori dan urutan piece"
                                >
                                    <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} />
                                    Auto-Arrange Pins
                                </button>
                                <button
                                    type="button"
                                    onClick={addItemRow}
                                    className="btn-secondary px-3 py-1.5 text-xs"
                                >
                                    <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                                    Add piece
                                </button>
                            </div>
                        </div>

                        <div className="mt-3 space-y-3">
                            {data.items.map((item, idx) => {
                                const prod = products.find((p) => p.id === Number(item.product_id));
                                const prodVariants = prod?.variants ?? [];

                                return (
                                    <div
                                        key={idx}
                                        className="space-y-3 rounded-md border border-line bg-canvas/60 p-3"
                                    >
                                        <div className="flex flex-wrap items-end gap-2.5">
                                            <AdminProductPicker
                                                id={`product-${idx}`}
                                                products={products}
                                                value={item.product_id}
                                                onSelect={(product) => updateItemRow(idx, 'product_id', product.id)}
                                            />

                                            <div className="w-28">
                                                <label
                                                    htmlFor={`variant-${idx}`}
                                                    className="mb-1 block text-[11px] text-muted"
                                                >
                                                    Default size
                                                </label>
                                                <select
                                                    id={`variant-${idx}`}
                                                    value={item.default_variant_id ?? ''}
                                                    onChange={(e) =>
                                                        updateItemRow(
                                                            idx,
                                                            'default_variant_id',
                                                            Number(e.target.value),
                                                        )
                                                    }
                                                    className="field-input px-2.5 py-1.5 text-xs"
                                                >
                                                    {prodVariants.map((v) => (
                                                        <option key={v.id} value={v.id}>
                                                            {v.size_label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => removeItemRow(idx)}
                                                className="flex h-[34px] w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-terracotta-soft hover:text-terracotta"
                                                aria-label="Remove piece"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2">
                                            <div>
                                                <label
                                                    htmlFor={`pin-x-${idx}`}
                                                    className="mb-1 block text-[11px] text-muted"
                                                >
                                                    Pin X (%)
                                                </label>
                                                <input
                                                    id={`pin-x-${idx}`}
                                                    type="number"
                                                    step="0.5"
                                                    min={0}
                                                    max={100}
                                                    value={item.pin_x}
                                                    onChange={(e) =>
                                                        updateItemRow(idx, 'pin_x', Number(e.target.value))
                                                    }
                                                    className="field-input px-2.5 py-1.5 text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label
                                                    htmlFor={`pin-y-${idx}`}
                                                    className="mb-1 block text-[11px] text-muted"
                                                >
                                                    Pin Y (%)
                                                </label>
                                                <input
                                                    id={`pin-y-${idx}`}
                                                    type="number"
                                                    step="0.5"
                                                    min={0}
                                                    max={100}
                                                    value={item.pin_y}
                                                    onChange={(e) =>
                                                        updateItemRow(idx, 'pin_y', Number(e.target.value))
                                                    }
                                                    className="field-input px-2.5 py-1.5 text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label
                                                    htmlFor={`item-order-${idx}`}
                                                    className="mb-1 block text-[11px] text-muted"
                                                >
                                                    Order
                                                </label>
                                                <input
                                                    id={`item-order-${idx}`}
                                                    type="number"
                                                    min={0}
                                                    value={item.sort_order}
                                                    onChange={(e) =>
                                                        updateItemRow(
                                                            idx,
                                                            'sort_order',
                                                            Number(e.target.value),
                                                        )
                                                    }
                                                    className="field-input px-2.5 py-1.5 text-xs"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        {errors.items && <p className="field-error">{errors.items}</p>}
                    </section>

                    <div className="sticky bottom-0 z-10 -mx-5 -mb-5 flex items-center justify-end gap-3 border-t border-line bg-surface px-5 py-4 sm:-mx-6 sm:-mb-6 sm:px-6">
                        <button type="button" onClick={closeCreateModal} disabled={processing} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={processing || imageProcessing.active} className="btn-primary">
                            {processing ? 'Saving…' : editingId ? 'Save look' : 'Create look'}
                        </button>
                    </div>
                </form>
            </AdminModal>

            {!Array.isArray(looks) && <AdminPagination paginator={looks} />}

            <MediaPickerModal
                open={mediaPickerOpen}
                onClose={() => setMediaPickerOpen(false)}
                defaultFolder="looks"
                onSelect={(asset) => setData('hero_image', asset.path)}
            />
        </AdminLayout>
    );
}
