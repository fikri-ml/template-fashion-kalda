import { Head, router, useForm } from '@inertiajs/react';
import { FolderOpen, Package, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import AdminFilterBar from '../../Components/AdminFilterBar';
import AdminModal from '../../Components/AdminModal';
import AdminPagination from '../../Components/AdminPagination';
import MediaPickerModal from '../../Components/MediaPickerModal';
import ProductImage from '../../Components/ProductImage';
import AdminLayout from '../../Layouts/AdminLayout';
import { formatIdr } from '../../utils/formatIdr';
import { labelize, titleCase } from '../../utils/formatText';
import { processUploadedImage } from '../../utils/imageProcessor';

const emptyProduct = () => ({
    id: null,
    sku: '',
    name: '',
    slug: '',
    category: 'footwear',
    eyebrow: "Men's footwear",
    description: '',
    price_idr: 1490000,
    weight: 300,
    primary_image: '/images/kalda/products/sneaker-01-side.svg',
    primary_image_file: null,
    gallery_images_text: '/images/kalda/products/sneaker-01-side.svg',
    gallery_image_files: [],
    gallery_media_paths: [],
    removed_gallery_images: [],
    is_featured_sneaker: false,
    is_active: true,
    sort_order: 0,
    variants: [
        { size_label: '40', stock: 5, is_available: true },
        { size_label: '41', stock: 5, is_available: true },
        { size_label: '42', stock: 5, is_available: true },
        { size_label: '43', stock: 5, is_available: true },
    ],
});

function StockBadge({ totalStock }) {
    if (totalStock <= 0) {
        return <span className="badge bg-terracotta-soft text-terracotta">Out of stock</span>;
    }

    if (totalStock <= 5) {
        return <span className="badge bg-terracotta-soft text-terracotta">Low · {totalStock}</span>;
    }

    return <span className="badge bg-olive-soft text-olive">In stock · {totalStock}</span>;
}

export default function Products({ products = [], filters = {} }) {
    const productRows = Array.isArray(products) ? products : (products?.data ?? []);
    const totalCount = Array.isArray(products) ? products.length : (products?.total ?? productRows.length);
    const [editingId, setEditingId] = useState(null);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [mediaPickerTarget, setMediaPickerTarget] = useState(null); // 'primary' | 'gallery' | null
    const [primaryPreview, setPrimaryPreview] = useState(null);
    const [galleryPreviews, setGalleryPreviews] = useState([]);
    const [removeBgEnabled, setRemoveBgEnabled] = useState(true);
    const [convertSvgEnabled, setConvertSvgEnabled] = useState(false);
    const [imageProcessing, setImageProcessing] = useState({ active: false, label: '', progress: 0, error: '' });
    const primaryFileInputRef = useRef(null);
    const galleryFileInputRef = useRef(null);
    const { data, setData, post, processing, errors, reset, clearErrors, transform } = useForm(emptyProduct());

    useEffect(() => {
        if (!data.primary_image_file) {
            setPrimaryPreview(null);

            return undefined;
        }

        const previewUrl = URL.createObjectURL(data.primary_image_file);
        setPrimaryPreview(previewUrl);

        return () => URL.revokeObjectURL(previewUrl);
    }, [data.primary_image_file]);

    useEffect(() => {
        const previewUrls = (data.gallery_image_files ?? []).map((file) => URL.createObjectURL(file));
        setGalleryPreviews(previewUrls);

        return () => previewUrls.forEach((url) => URL.revokeObjectURL(url));
    }, [data.gallery_image_files]);

    const startCreate = () => {
        setEditingId(null);
        clearErrors();
        reset();
        setData(emptyProduct());
        setGalleryPreviews([]);
        setPrimaryPreview(null);
        setImageProcessing({ active: false, label: '', progress: 0, error: '' });
        setRemoveBgEnabled(true);
        setConvertSvgEnabled(false);
        if (primaryFileInputRef.current) primaryFileInputRef.current.value = '';
        if (galleryFileInputRef.current) galleryFileInputRef.current.value = '';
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

    const startEdit = (product) => {
        clearErrors();
        setEditingId(product.id);
        const existingGallery = (product.gallery_images ?? [product.primary_image]).filter(Boolean);
        setData({
            id: product.id,
            sku: product.sku,
            name: product.name,
            slug: product.slug,
            category: product.category,
            eyebrow: product.eyebrow,
            description: product.description ?? '',
            price_idr: product.price_idr,
            weight: product.weight ?? 300,
            primary_image: product.primary_image,
            primary_image_file: null,
            gallery_images_text: existingGallery.join('\n'),
            gallery_image_files: [],
            gallery_media_paths: [],
            removed_gallery_images: [],
            is_featured_sneaker: Boolean(product.is_featured_sneaker),
            is_active: Boolean(product.is_active),
            sort_order: product.sort_order ?? 0,
            variants: (product.variants ?? []).map((v) => ({
                id: v.id,
                size_label: v.size_label,
                stock: v.stock,
                is_available: Boolean(v.is_available),
            })),
        });
        setIsCreateModalOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        transform((current) => {
            const gallery = current.gallery_images_text
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean);
            const galleryMediaPaths = (current.gallery_media_paths || [])
                .map((s) => String(s).trim())
                .filter(Boolean);
            const removedGalleryImages = (current.removed_gallery_images || [])
                .map((s) => String(s).trim())
                .filter(Boolean);
            const { gallery_images_text, gallery_existing_paths, ...rest } = current;

            return {
                ...rest,
                ...(editingId ? { _method: 'PUT' } : {}),
                gallery_images: gallery.length ? gallery : [current.primary_image],
                gallery_media_paths: galleryMediaPaths,
                removed_gallery_images: removedGalleryImages,
            };
        });

        const options = {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setIsCreateModalOpen(false);
                startCreate();
            },
            onError: () => {
                document.getElementById('admin-modal')?.scrollTo({ top: 0, behavior: 'smooth' });
            },
        };

        post(editingId ? `/admin/products/${editingId}` : '/admin/products', options);
    };

    const handleDelete = (product) => {
        if (!window.confirm(`Delete ${product.name}?`)) {
            return;
        }
        router.delete(`/admin/products/${product.id}`, { preserveScroll: true });
    };

    const addVariantRow = () => {
        setData('variants', [...data.variants, { size_label: '', stock: 0, is_available: true }]);
    };

    const updateVariantRow = (idx, field, value) => {
        const next = data.variants.map((v, i) => (i === idx ? { ...v, [field]: value } : v));
        setData('variants', next);
    };

    const removeVariantRow = (idx) => {
        if (data.variants.length <= 1) {
            return;
        }
        setData(
            'variants',
            data.variants.filter((_, i) => i !== idx),
        );
    };

    const handlePrimaryFileChange = async (e) => {
        const rawFile = e.target.files?.[0] ?? null;
        if (!rawFile) {
            setData('primary_image_file', null);
            return;
        }

        if (!removeBgEnabled && !convertSvgEnabled) {
            setImageProcessing({ active: false, label: '', progress: 0, error: '' });
            setData('primary_image_file', rawFile);
            return;
        }

        setImageProcessing({ active: true, label: 'Memproses gambar…', progress: 5, error: '' });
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
            setData('primary_image_file', processed);
            setImageProcessing({ active: false, label: `Siap: ${processed.name}`, progress: 100, error: '' });
        } catch (err) {
            if (primaryFileInputRef.current) {
                primaryFileInputRef.current.value = '';
            }
            setData('primary_image_file', null);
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

    const handleGalleryFilesChange = async (e) => {
        const rawFiles = Array.from(e.target.files ?? []);
        if (rawFiles.length === 0) {
            setData('gallery_image_files', []);
            return;
        }

        const existing = Array.isArray(data.gallery_image_files) ? data.gallery_image_files : [];

        if (!removeBgEnabled && !convertSvgEnabled) {
            setData('gallery_image_files', [...existing, ...rawFiles]);
            if (galleryFileInputRef.current) galleryFileInputRef.current.value = '';
            return;
        }

        setImageProcessing({
            active: true,
            label: `Memproses ${rawFiles.length} gambar galeri…`,
            progress: 10,
            error: '',
        });

        try {
            const processedFiles = [];
            for (let i = 0; i < rawFiles.length; i++) {
                const processed = await processUploadedImage(rawFiles[i], {
                    removeBackground: removeBgEnabled,
                    convertToSvg: convertSvgEnabled,
                    onProgress: (status) => {
                        setImageProcessing({
                            active: true,
                            label: `Galeri ${i + 1}/${rawFiles.length}: ${status.label}`,
                            progress: status.progress,
                            error: '',
                        });
                    },
                });
                processedFiles.push(processed);
            }
            const merged = [...existing, ...processedFiles];
            setData('gallery_image_files', merged);
            if (galleryFileInputRef.current) galleryFileInputRef.current.value = '';
            setImageProcessing({
                active: false,
                label: `${processedFiles.length} gambar galeri siap ditambahkan`,
                progress: 100,
                error: '',
            });
        } catch (err) {
            if (galleryFileInputRef.current) {
                galleryFileInputRef.current.value = '';
            }
            setImageProcessing({
                active: false,
                label: '',
                progress: 0,
                error:
                    (err?.message ? `${err.message} ` : '') +
                    'Gagal memproses gambar galeri. Silakan coba lagi atau nonaktifkan opsi pemrosesan.',
            });
        }
    };

    const clearPrimaryFile = () => {
        setData('primary_image_file', null);
        setImageProcessing({ active: false, label: '', progress: 0, error: '' });

        if (primaryFileInputRef.current) {
            primaryFileInputRef.current.value = '';
        }
    };

    const clearGalleryFiles = () => {
        setData('gallery_image_files', []);

        if (galleryFileInputRef.current) {
            galleryFileInputRef.current.value = '';
        }
    };

    const removeExistingGalleryPath = (path) => {
        const nextGallery = (data.gallery_images_text || '')
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
            .filter((p) => p !== path);
        const removed = Array.isArray(data.removed_gallery_images) ? data.removed_gallery_images : [];
        const nextRemoved = removed.includes(path) ? removed : [...removed, path];
        setData((current) => ({
            ...current,
            gallery_images_text: nextGallery.join('\n'),
            gallery_existing_paths: (current.gallery_existing_paths || []).filter((p) => p !== path),
            gallery_media_paths: (current.gallery_media_paths || []).filter((p) => p !== path),
            removed_gallery_images: nextRemoved,
        }));
    };

    const removeNewGalleryFile = (index) => {
        const next = (data.gallery_image_files || []).filter((_, i) => i !== index);
        setData('gallery_image_files', next);
        if (galleryFileInputRef.current) {
            galleryFileInputRef.current.value = '';
        }
    };

    const handleGalleryMediaSelect = (assets) => {
        const picked = (Array.isArray(assets) ? assets : [assets])
            .map((asset) => asset?.path)
            .filter((path) => typeof path === 'string' && path.trim() !== '');

        if (picked.length === 0) {
            return;
        }

        const existing = (data.gallery_images_text || '')
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);
        const merged = Array.from(new Set([...existing, ...picked]));
        const currentMedia = Array.isArray(data.gallery_media_paths) ? data.gallery_media_paths : [];
        const mergedMedia = Array.from(new Set([...currentMedia, ...picked]));
        const removed = (Array.isArray(data.removed_gallery_images) ? data.removed_gallery_images : []).filter(
            (path) => !picked.includes(path),
        );

        setData((current) => ({
            ...current,
            gallery_images_text: merged.join('\n'),
            gallery_existing_paths: merged,
            gallery_media_paths: mergedMedia,
            removed_gallery_images: removed,
        }));
    };

    const galleryPaths = data.gallery_images_text
        .split('\n')
        .map((path) => path.trim())
        .filter(Boolean);

    const galleryFileErrors = Object.entries(errors).filter(([key]) => key.startsWith('gallery_image_files.'));

    const errorMessages = Object.values(errors).filter(Boolean);

    return (
        <AdminLayout title="Products">
            <Head title="Admin Products" />

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                    {totalCount} {totalCount === 1 ? 'product' : 'products'} in the catalogue
                </p>
                <button type="button" onClick={openCreateModal} className="btn-primary px-4 py-2 text-sm">
                    <Plus className="h-4 w-4" strokeWidth={1.8} />
                    New product
                </button>
            </div>

            <AdminFilterBar
                routeUrl="/admin/products"
                filters={filters}
                searchPlaceholder="Search SKU, name, eyebrow…"
                selects={[
                    {
                        name: 'category',
                        label: 'Category',
                        options: [
                            { value: 'all', label: 'All categories' },
                            { value: 'footwear', label: 'Footwear' },
                            { value: 'tops', label: 'Tops' },
                            { value: 'outerwear', label: 'Outerwear' },
                            { value: 'bottoms', label: 'Bottoms' },
                            { value: 'accessories', label: 'Accessories' },
                        ],
                    },
                    {
                        name: 'status',
                        label: 'Status',
                        options: [
                            { value: 'all', label: 'All status' },
                            { value: 'active', label: 'Active' },
                            { value: 'inactive', label: 'Inactive' },
                        ],
                    },
                    {
                        name: 'featured',
                        label: 'Featured',
                        options: [
                            { value: 'all', label: 'All sneakers' },
                            { value: 'true', label: 'Featured only' },
                        ],
                    },
                ]}
            />

            <div className="overflow-hidden rounded-lg border border-line bg-surface">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-sm">
                        <thead className="border-b border-line bg-subtle/60 text-xs font-medium text-muted">
                            <tr>
                                <th className="px-5 py-3.5">Product</th>
                                <th className="px-5 py-3.5">Category</th>
                                <th className="px-5 py-3.5">Price</th>
                                <th className="px-5 py-3.5">Stock</th>
                                <th className="px-5 py-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                            {productRows.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-5 py-14 text-center">
                                        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-muted">
                                            <Package className="h-5 w-5" strokeWidth={1.6} />
                                        </span>
                                        <p className="mt-4 text-sm font-medium text-ink">No products yet</p>
                                        <p className="mt-1 text-sm text-muted">
                                            Add your first product to start building the catalogue.
                                        </p>
                                    </td>
                                </tr>
                            )}

                            {productRows.map((product) => {
                                const totalStock = (product.variants ?? []).reduce(
                                    (s, v) => s + Number(v.stock || 0),
                                    0,
                                );

                                return (
                                    <tr
                                        key={product.id}
                                        className={`transition-colors hover:bg-canvas/70 ${
                                            editingId === product.id ? 'bg-subtle/60' : ''
                                        }`}
                                    >
                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-3.5">
                                                <ProductImage
                                                    src={product.primary_image}
                                                    alt={product.name}
                                                    className="h-12 w-12 shrink-0 rounded-md border border-line bg-subtle object-contain p-1"
                                                />
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="truncate font-medium text-ink">
                                                            {titleCase(product.name)}
                                                        </p>
                                                        {product.is_featured_sneaker && (
                                                            <span className="badge bg-olive-soft text-olive">
                                                                Featured
                                                            </span>
                                                        )}
                                                        {!product.is_active && (
                                                            <span className="badge bg-slate-soft text-slate">
                                                                Hidden
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="mt-0.5 text-xs text-muted">{product.sku}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-5 py-4">
                                            <span className="badge bg-subtle text-muted">
                                                {labelize(product.category)}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4 font-medium text-ink">
                                            {formatIdr(product.price_idr)}
                                        </td>
                                        <td className="px-5 py-4">
                                            <div className="flex flex-col items-start gap-1.5">
                                                <StockBadge totalStock={totalStock} />
                                                <span className="text-xs text-muted">
                                                    {product.variants?.length ?? 0} sizes
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-5 py-4">
                                            <div className="flex items-center justify-end gap-4 text-sm">
                                                <button
                                                    type="button"
                                                    onClick={() => startEdit(product)}
                                                    className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(product)}
                                                    className="font-medium text-terracotta transition-colors hover:text-[#8F4930]"
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            <AdminModal
                open={isCreateModalOpen}
                onClose={closeCreateModal}
                title={editingId ? 'Edit product' : 'New product'}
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
                        <h3 className="text-sm font-semibold text-ink">Basics</h3>
                        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label htmlFor="sku" className="field-label">
                                    SKU
                                </label>
                                <input
                                    id="sku"
                                    type="text"
                                    value={data.sku}
                                    onChange={(e) => setData('sku', e.target.value)}
                                    className="field-input"
                                    required
                                />
                                {errors.sku && <p className="field-error">{errors.sku}</p>}
                            </div>
                            <div>
                                <label htmlFor="category" className="field-label">
                                    Category
                                </label>
                                <select
                                    id="category"
                                    value={data.category}
                                    onChange={(e) => setData('category', e.target.value)}
                                    className="field-input"
                                >
                                    <option value="footwear">Footwear</option>
                                    <option value="tops">Tops</option>
                                    <option value="outerwear">Outerwear</option>
                                    <option value="bottoms">Bottoms</option>
                                    <option value="accessories">Accessories</option>
                                </select>
                                {errors.category && <p className="field-error">{errors.category}</p>}
                            </div>
                            <div>
                                <label htmlFor="name" className="field-label">
                                    Name
                                </label>
                                <input
                                    id="name"
                                    type="text"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    className="field-input"
                                    required
                                />
                                {errors.name && <p className="field-error">{errors.name}</p>}
                            </div>
                            <div>
                                <label htmlFor="eyebrow" className="field-label">
                                    Eyebrow
                                </label>
                                <input
                                    id="eyebrow"
                                    type="text"
                                    value={data.eyebrow}
                                    onChange={(e) => setData('eyebrow', e.target.value)}
                                    className="field-input"
                                    required
                                />
                                {errors.eyebrow && <p className="field-error">{errors.eyebrow}</p>}
                            </div>
                            <div>
                                <label htmlFor="price_idr" className="field-label">
                                    Price (IDR)
                                </label>
                                <input
                                    id="price_idr"
                                    type="number"
                                    value={data.price_idr}
                                    onChange={(e) => setData('price_idr', Number(e.target.value))}
                                    className="field-input"
                                    required
                                />
                                {errors.price_idr && <p className="field-error">{errors.price_idr}</p>}
                            </div>
                            <div>
                                <label htmlFor="weight" className="field-label">
                                    Weight (gram)
                                </label>
                                <input
                                    id="weight"
                                    type="number"
                                    min="1"
                                    value={data.weight ?? ''}
                                    onChange={(e) => setData('weight', e.target.value === '' ? '' : Number(e.target.value))}
                                    className="field-input"
                                    placeholder="300"
                                />
                                {errors.weight && <p className="field-error">{errors.weight}</p>}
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
                    </section>

                    <section className="border-t border-line pt-6">
                        <h3 className="text-sm font-semibold text-ink">Images</h3>
                        <div className="mt-3">
                            <label htmlFor="primary_image" className="field-label">
                                Primary image
                            </label>
                            <div className="flex flex-col gap-3 sm:flex-row">
                                <div
                                    className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line"
                                    style={{
                                        backgroundImage:
                                            'linear-gradient(45deg, #EFEFED 25%, transparent 25%), linear-gradient(-45deg, #EFEFED 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #EFEFED 75%), linear-gradient(-45deg, transparent 75%, #EFEFED 75%)',
                                        backgroundSize: '12px 12px',
                                        backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                                        backgroundColor: '#FFFFFF',
                                    }}
                                >
                                    {primaryPreview || data.primary_image ? (
                                        <ProductImage
                                            src={primaryPreview ?? data.primary_image}
                                            alt="Primary image preview"
                                            className="h-full w-full object-contain p-1"
                                        />
                                    ) : (
                                        <span className="px-2 text-center text-xs text-muted">No image</span>
                                    )}
                                </div>

                                <div className="min-w-0 flex-1 space-y-2.5">
                                    <div className="flex flex-wrap gap-2">
                                        <input
                                            id="primary_image"
                                            type="text"
                                            value={data.primary_image}
                                            onChange={(e) => setData('primary_image', e.target.value)}
                                            placeholder="/images/products/… or /images/kalda/products/…"
                                            className="field-input flex-1"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setMediaPickerTarget('primary')}
                                            className="btn-secondary shrink-0 px-3 py-2 text-xs"
                                        >
                                            <FolderOpen className="h-3.5 w-3.5" />
                                            Media Library
                                        </button>
                                    </div>
                                    {errors.primary_image && <p className="field-error">{errors.primary_image}</p>}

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
                                        <label htmlFor="primary_image_file" className="field-label">
                                            Upload new image
                                        </label>
                                        <input
                                            id="primary_image_file"
                                            ref={primaryFileInputRef}
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,.svg"
                                            onChange={handlePrimaryFileChange}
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
                                        {!imageProcessing.active && data.primary_image_file && (
                                            <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-olive">
                                                <span className="truncate font-medium">
                                                    Siap diunggah: {data.primary_image_file.name}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={clearPrimaryFile}
                                                    className="shrink-0 font-medium text-ink underline decoration-line-strong underline-offset-4"
                                                >
                                                    Clear
                                                </button>
                                            </div>
                                        )}
                                        {errors.primary_image_file && (
                                            <p className="field-error">{errors.primary_image_file}</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="mt-5">
                            <label htmlFor="gallery_images_text" className="field-label">
                                Gallery image paths (one per line)
                            </label>
                            <textarea
                                id="gallery_images_text"
                                rows={2}
                                value={data.gallery_images_text}
                                onChange={(e) => setData('gallery_images_text', e.target.value)}
                                className="field-input resize-none"
                            />
                            {errors.gallery_images && <p className="field-error">{errors.gallery_images}</p>}

                            <div className="mt-3">
                                <label htmlFor="gallery_image_files" className="field-label">
                                    Upload additional gallery images
                                </label>
                                <div className="flex flex-wrap items-center gap-2">
                                    <input
                                        id="gallery_image_files"
                                        ref={galleryFileInputRef}
                                        type="file"
                                        multiple
                                        accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,.svg"
                                        onChange={handleGalleryFilesChange}
                                        disabled={imageProcessing.active}
                                        className="block min-w-[220px] flex-1 text-xs text-muted file:mr-3 file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-2 file:text-xs file:font-medium file:text-white hover:file:bg-[#2A2A2F] disabled:opacity-50"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setMediaPickerTarget('gallery')}
                                        className="inline-flex items-center gap-2 rounded-lg border border-black/20 bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                    >
                                        <FolderOpen className="h-3.5 w-3.5" />
                                        Choose from Media Library
                                    </button>
                                </div>
                                {data.gallery_image_files.length > 0 && (
                                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted">
                                        <span>
                                            {data.gallery_image_files.length} new image
                                            {data.gallery_image_files.length === 1 ? '' : 's'} selected
                                        </span>
                                        <button
                                            type="button"
                                            onClick={clearGalleryFiles}
                                            className="shrink-0 font-medium text-ink underline decoration-line-strong underline-offset-4"
                                        >
                                            Clear
                                        </button>
                                    </div>
                                )}
                                {errors.gallery_image_files && (
                                    <p className="field-error">{errors.gallery_image_files}</p>
                                )}
                                {galleryFileErrors.map(([key, message]) => (
                                    <p key={key} className="field-error">
                                        {message}
                                    </p>
                                ))}
                            </div>

                            {(galleryPaths.length > 0 || galleryPreviews.length > 0) && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {galleryPaths.map((path, index) => (
                                        <div key={`path-${path}-${index}`} className="group relative">
                                            <ProductImage
                                                src={path}
                                                alt={`Gallery image ${index + 1}`}
                                                className="h-14 w-14 rounded-md border border-line bg-subtle object-contain p-0.5"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => removeExistingGalleryPath(path)}
                                                aria-label={`Remove gallery image ${index + 1}`}
                                                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-[#111111] text-[#F5F5F4] transition-colors hover:bg-red-600"
                                            >
                                                <span aria-hidden="true" className="text-[11px] leading-none">×</span>
                                            </button>
                                        </div>
                                    ))}
                                    {galleryPreviews.map((previewUrl, index) => (
                                        <div key={`file-${previewUrl}-${index}`} className="group relative">
                                            <ProductImage
                                                src={previewUrl}
                                                alt={`New gallery image ${index + 1}`}
                                                className="h-14 w-14 rounded-md border border-ink/40 bg-canvas object-contain p-0.5"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => removeNewGalleryFile(index)}
                                                aria-label={`Remove new gallery image ${index + 1}`}
                                                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-[#111111] text-[#F5F5F4] transition-colors hover:bg-red-600"
                                            >
                                                <span aria-hidden="true" className="text-[11px] leading-none">×</span>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </section>

                    <section className="border-t border-line pt-6">
                        <label htmlFor="description" className="field-label">
                            Description
                        </label>
                        <textarea
                            id="description"
                            rows={3}
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            className="field-input resize-none"
                        />
                        {errors.description && <p className="field-error">{errors.description}</p>}

                        <div className="mt-4 flex flex-wrap items-center gap-6 text-sm">
                            <label className="flex items-center gap-2 text-ink">
                                <input
                                    type="checkbox"
                                    checked={data.is_featured_sneaker}
                                    onChange={(e) => setData('is_featured_sneaker', e.target.checked)}
                                    className="h-4 w-4 rounded border-line-strong accent-ink"
                                />
                                Featured sneaker
                            </label>
                            <label className="flex items-center gap-2 text-ink">
                                <input
                                    type="checkbox"
                                    checked={data.is_active}
                                    onChange={(e) => setData('is_active', e.target.checked)}
                                    className="h-4 w-4 rounded border-line-strong accent-ink"
                                />
                                Active on storefront
                            </label>
                        </div>
                    </section>

                    <section className="border-t border-line pt-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-ink">Sizes and stock</h3>
                            <button type="button" onClick={addVariantRow} className="btn-secondary px-3 py-1.5 text-xs">
                                <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                                Add size
                            </button>
                        </div>

                        <div className="mt-3 space-y-2">
                            {data.variants.map((variant, idx) => (
                                <div
                                    key={idx}
                                    className="flex flex-wrap items-end gap-2.5 rounded-md border border-line bg-canvas/60 p-2.5"
                                >
                                    <div className="w-24">
                                        <label htmlFor={`size-${idx}`} className="mb-1 block text-[11px] text-muted">
                                            Size
                                        </label>
                                        <input
                                            id={`size-${idx}`}
                                            type="text"
                                            placeholder="40"
                                            value={variant.size_label}
                                            onChange={(e) => updateVariantRow(idx, 'size_label', e.target.value)}
                                            className="field-input px-2.5 py-1.5 text-xs"
                                            required
                                        />
                                    </div>
                                    <div className="w-28">
                                        <label htmlFor={`stock-${idx}`} className="mb-1 block text-[11px] text-muted">
                                            Stock
                                        </label>
                                        <input
                                            id={`stock-${idx}`}
                                            type="number"
                                            min={0}
                                            value={variant.stock}
                                            onChange={(e) => updateVariantRow(idx, 'stock', Number(e.target.value))}
                                            className="field-input px-2.5 py-1.5 text-xs"
                                            required
                                        />
                                    </div>
                                    <label className="flex h-[34px] items-center gap-1.5 pb-0.5 text-xs text-muted">
                                        <input
                                            type="checkbox"
                                            checked={variant.is_available}
                                            onChange={(e) => updateVariantRow(idx, 'is_available', e.target.checked)}
                                            className="h-3.5 w-3.5 rounded border-line-strong accent-ink"
                                        />
                                        Available
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => removeVariantRow(idx)}
                                        className="ml-auto flex h-[34px] w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-terracotta-soft hover:text-terracotta"
                                        aria-label="Remove size"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                                    </button>
                                </div>
                            ))}
                        </div>
                        {errors.variants && <p className="field-error">{errors.variants}</p>}
                    </section>

                    <div className="sticky bottom-0 z-10 -mx-5 -mb-5 flex items-center justify-end gap-3 border-t border-line bg-surface px-5 py-4 sm:-mx-6 sm:-mb-6 sm:px-6">
                        <button type="button" onClick={closeCreateModal} disabled={processing} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={processing || imageProcessing.active} className="btn-primary">
                            {processing
                                ? 'Saving…'
                                : editingId
                                  ? 'Save product'
                                  : 'Create product'}
                        </button>
                    </div>
                </form>
            </AdminModal>

            {!Array.isArray(products) && <AdminPagination paginator={products} />}

            <MediaPickerModal
                open={mediaPickerTarget !== null}
                onClose={() => setMediaPickerTarget(null)}
                defaultFolder="products"
                multiple={mediaPickerTarget === 'gallery'}
                title={mediaPickerTarget === 'gallery' ? 'Select Gallery Images' : 'Media Library'}
                confirmLabel="Add Selected"
                onSelect={(asset) => {
                    if (mediaPickerTarget === 'primary') {
                        clearPrimaryFile();
                        setData('primary_image', asset.path);
                    }
                }}
                onSelectMany={(assets) => {
                    handleGalleryMediaSelect(assets);
                }}
            />
        </AdminLayout>
    );
}
