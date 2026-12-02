import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import AdminModal from '../../Components/AdminModal';
import ProductImage from '../../Components/ProductImage';
import AdminLayout from '../../Layouts/AdminLayout';
import { formatIdr } from '../../utils/formatIdr';

const emptyProduct = () => ({
    id: null,
    sku: '',
    name: '',
    slug: '',
    category: 'footwear',
    eyebrow: "MEN'S FOOTWEAR",
    description: '',
    price_idr: 1490000,
    primary_image: '/images/kalda/products/sneaker-01-side.svg',
    primary_image_file: null,
    gallery_images_text: '/images/kalda/products/sneaker-01-side.svg',
    gallery_image_files: [],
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

export default function Products({ products = [] }) {
    const [editingId, setEditingId] = useState(null);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [primaryPreview, setPrimaryPreview] = useState(null);
    const [galleryPreviews, setGalleryPreviews] = useState([]);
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
        setData({
            id: product.id,
            sku: product.sku,
            name: product.name,
            slug: product.slug,
            category: product.category,
            eyebrow: product.eyebrow,
            description: product.description ?? '',
            price_idr: product.price_idr,
            primary_image: product.primary_image,
            primary_image_file: null,
            gallery_images_text: (product.gallery_images ?? [product.primary_image]).join('\n'),
            gallery_image_files: [],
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
            const { gallery_images_text, ...rest } = current;

            return {
                ...rest,
                ...(editingId ? { _method: 'PUT' } : {}),
                gallery_images: gallery.length ? gallery : [current.primary_image],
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
        setData('variants', [
            ...data.variants,
            { size_label: '', stock: 0, is_available: true },
        ]);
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

    const handlePrimaryFileChange = (e) => {
        setData('primary_image_file', e.target.files?.[0] ?? null);
    };

    const handleGalleryFilesChange = (e) => {
        setData('gallery_image_files', Array.from(e.target.files ?? []));
    };

    const clearPrimaryFile = () => {
        setData('primary_image_file', null);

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

    const galleryPaths = data.gallery_images_text
        .split('\n')
        .map((path) => path.trim())
        .filter(Boolean);

    const galleryFileErrors = Object.entries(errors).filter(([key]) => key.startsWith('gallery_image_files.'));

    const errorMessages = Object.values(errors).filter(Boolean);

    return (
        <AdminLayout title="Products & Variants">
            <Head title="Admin Products" />

            <div className="border border-[#E5E5E5] bg-[#FFFFFF]">
                <div className="flex items-center justify-between border-b border-[#E5E5E5] px-5 py-4">
                    <span className="text-xs uppercase tracking-[0.14em] text-[#7A7873]">
                        {products.length} Products
                    </span>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-1.5 border border-[#DCDAD5] px-3 py-1.5 text-[11px] uppercase tracking-wider hover:border-[#111111]"
                    >
                        <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                        New Product
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E5E5E5] bg-[#F5F5F4] text-[10px] uppercase tracking-[0.14em] text-[#7A7873]">
                            <tr>
                                <th className="px-4 py-3">Product</th>
                                <th className="px-4 py-3">Category</th>
                                <th className="px-4 py-3">Price</th>
                                <th className="px-4 py-3">Stock</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E5E5]">
                            {products.map((product) => {
                                const totalStock = (product.variants ?? []).reduce((s, v) => s + Number(v.stock || 0), 0);
                                return (
                                    <tr key={product.id} className={editingId === product.id ? 'bg-[#F5F5F4]' : ''}>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <ProductImage
                                                    src={product.primary_image}
                                                    alt={product.name}
                                                    className="h-10 w-10 border border-[#E5E5E5] bg-[#EFEFED] object-contain p-0.5"
                                                />
                                                <div>
                                                    <p className="font-medium uppercase text-[#111111]">{product.name}</p>
                                                    <p className="text-[11px] text-[#7A7873]">
                                                        {product.sku} {product.is_featured_sneaker ? '· Featured Sneaker' : ''}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 uppercase text-[#7A7873]">{product.category}</td>
                                        <td className="px-4 py-3 font-medium">{formatIdr(product.price_idr)}</td>
                                        <td className="px-4 py-3 text-[#7A7873]">
                                            {totalStock} ({product.variants?.length ?? 0} sizes)
                                        </td>
                                        <td className="px-4 py-3 text-right space-x-3">
                                            <button
                                                type="button"
                                                onClick={() => startEdit(product)}
                                                className="underline text-[#111111]"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(product)}
                                                className="text-red-700 hover:underline"
                                            >
                                                Delete
                                            </button>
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
                title={editingId ? 'Edit Product' : 'Create Product'}
                busy={processing}
                maxWidth="max-w-3xl"
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    {errorMessages.length > 0 && (
                        <div className="border border-red-800 bg-[#FFFFFF] px-4 py-3 text-xs text-red-700" role="alert">
                            <p className="font-medium uppercase tracking-[0.12em]">Please fix the following:</p>
                            <ul className="mt-2 list-disc space-y-1 pl-4">
                                {errorMessages.map((message, index) => (
                                    <li key={index}>{message}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">SKU</label>
                            <input
                                type="text"
                                value={data.sku}
                                onChange={(e) => setData('sku', e.target.value)}
                                className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                                required
                            />
                            {errors.sku && <p className="mt-1 text-[11px] text-red-700">{errors.sku}</p>}
                        </div>
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Category</label>
                            <select
                                value={data.category}
                                onChange={(e) => setData('category', e.target.value)}
                                className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                            >
                                <option value="footwear">footwear</option>
                                <option value="tops">tops</option>
                                <option value="outerwear">outerwear</option>
                                <option value="bottoms">bottoms</option>
                                <option value="accessories">accessories</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Name</label>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                                required
                            />
                            {errors.name && <p className="mt-1 text-[11px] text-red-700">{errors.name}</p>}
                        </div>
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Eyebrow</label>
                            <input
                                type="text"
                                value={data.eyebrow}
                                onChange={(e) => setData('eyebrow', e.target.value)}
                                className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                                required
                            />
                            {errors.eyebrow && <p className="mt-1 text-[11px] text-red-700">{errors.eyebrow}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Price (IDR)</label>
                            <input
                                type="number"
                                value={data.price_idr}
                                onChange={(e) => setData('price_idr', Number(e.target.value))}
                                className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                                required
                            />
                            {errors.price_idr && <p className="mt-1 text-[11px] text-red-700">{errors.price_idr}</p>}
                        </div>
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Sort Order</label>
                            <input
                                type="number"
                                value={data.sort_order}
                                onChange={(e) => setData('sort_order', Number(e.target.value))}
                                className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                            />
                            {errors.sort_order && <p className="mt-1 text-[11px] text-red-700">{errors.sort_order}</p>}
                        </div>
                    </div>

                    <div className="text-xs">
                        <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Primary Image</label>
                        <div className="flex flex-col gap-3 sm:flex-row">
                            <div className="flex h-24 w-24 shrink-0 items-center justify-center border border-[#E5E5E5] bg-[#F5F5F4]">
                                {primaryPreview || data.primary_image ? (
                                    <ProductImage
                                        src={primaryPreview ?? data.primary_image}
                                        alt="Primary image preview"
                                        className="h-full w-full object-contain p-1"
                                    />
                                ) : (
                                    <span className="px-2 text-center text-[10px] uppercase tracking-wider text-[#7A7873]">
                                        No image
                                    </span>
                                )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-2">
                                <input
                                    type="text"
                                    value={data.primary_image}
                                    onChange={(e) => setData('primary_image', e.target.value)}
                                    placeholder="/images/products/... or /images/kalda/products/..."
                                    className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                                />
                                {errors.primary_image && <p className="text-[11px] text-red-700">{errors.primary_image}</p>}

                                <div>
                                    <label className="mb-1 block text-[10px] uppercase tracking-wider text-[#7A7873]">
                                        Upload new image (JPEG, PNG, WebP, GIF)
                                    </label>
                                    <input
                                        ref={primaryFileInputRef}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/gif"
                                        onChange={handlePrimaryFileChange}
                                        className="block w-full text-[11px] text-[#7A7873] file:mr-3 file:border-0 file:bg-[#111111] file:px-3 file:py-2 file:text-[10px] file:font-medium file:uppercase file:tracking-wider file:text-[#FFFFFF] hover:file:bg-[#1C1C1C]"
                                    />
                                    {data.primary_image_file && (
                                        <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[#7A7873]">
                                            <span className="truncate">
                                                {data.primary_image_file.name} · converted to WebP on save
                                            </span>
                                            <button
                                                type="button"
                                                onClick={clearPrimaryFile}
                                                className="shrink-0 underline hover:text-[#111111]"
                                            >
                                                Clear
                                            </button>
                                        </div>
                                    )}
                                    {errors.primary_image_file && (
                                        <p className="mt-1 text-[11px] text-red-700">{errors.primary_image_file}</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="text-xs">
                        <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Gallery Images (1 path per line)</label>
                        <textarea
                            rows={2}
                            value={data.gallery_images_text}
                            onChange={(e) => setData('gallery_images_text', e.target.value)}
                            className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                        />
                        {errors.gallery_images && <p className="mt-1 text-[11px] text-red-700">{errors.gallery_images}</p>}

                        <div className="mt-3">
                            <label className="mb-1 block text-[10px] uppercase tracking-wider text-[#7A7873]">
                                Upload additional gallery images
                            </label>
                            <input
                                ref={galleryFileInputRef}
                                type="file"
                                multiple
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                onChange={handleGalleryFilesChange}
                                className="block w-full text-[11px] text-[#7A7873] file:mr-3 file:border-0 file:bg-[#111111] file:px-3 file:py-2 file:text-[10px] file:font-medium file:uppercase file:tracking-wider file:text-[#FFFFFF] hover:file:bg-[#1C1C1C]"
                            />
                            {data.gallery_image_files.length > 0 && (
                                <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[#7A7873]">
                                    <span>
                                        {data.gallery_image_files.length} new image{data.gallery_image_files.length === 1 ? '' : 's'} selected · converted to WebP on save
                                    </span>
                                    <button
                                        type="button"
                                        onClick={clearGalleryFiles}
                                        className="shrink-0 underline hover:text-[#111111]"
                                    >
                                        Clear
                                    </button>
                                </div>
                            )}
                            {errors.gallery_image_files && (
                                <p className="mt-1 text-[11px] text-red-700">{errors.gallery_image_files}</p>
                            )}
                            {galleryFileErrors.map(([key, message]) => (
                                <p key={key} className="mt-1 text-[11px] text-red-700">{message}</p>
                            ))}
                        </div>

                        {(galleryPaths.length > 0 || galleryPreviews.length > 0) && (
                            <div className="mt-3 flex flex-wrap gap-2">
                                {galleryPaths.map((path, index) => (
                                    <ProductImage
                                        key={`path-${path}-${index}`}
                                        src={path}
                                        alt={`Gallery image ${index + 1}`}
                                        className="h-14 w-14 border border-[#E5E5E5] bg-[#F5F5F4] object-contain p-0.5"
                                    />
                                ))}
                                {galleryPreviews.map((previewUrl, index) => (
                                    <ProductImage
                                        key={`file-${previewUrl}`}
                                        src={previewUrl}
                                        alt={`New gallery image ${index + 1}`}
                                        className="h-14 w-14 border border-[#111111] bg-[#F5F5F4] object-contain p-0.5"
                                    />
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="text-xs">
                        <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Description</label>
                        <textarea
                            rows={2}
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                        />
                        {errors.description && <p className="mt-1 text-[11px] text-red-700">{errors.description}</p>}
                    </div>

                    <div className="flex items-center gap-6 text-xs">
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={data.is_featured_sneaker}
                                onChange={(e) => setData('is_featured_sneaker', e.target.checked)}
                                className="accent-[#111111]"
                            />
                            Featured Sneaker
                        </label>
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={data.is_active}
                                onChange={(e) => setData('is_active', e.target.checked)}
                                className="accent-[#111111]"
                            />
                            Active
                        </label>
                    </div>

                    <div className="border-t border-[#E5E5E5] pt-4">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] uppercase tracking-[0.14em] text-[#7A7873]">
                                Size Variants &amp; Stock
                            </span>
                            <button
                                type="button"
                                onClick={addVariantRow}
                                className="text-[11px] uppercase tracking-wider underline text-[#111111]"
                            >
                                + Add Size
                            </button>
                        </div>

                        <div className="space-y-2">
                            {data.variants.map((variant, idx) => (
                                <div key={idx} className="flex flex-wrap items-center gap-2 text-xs">
                                    <input
                                        type="text"
                                        placeholder="Size"
                                        value={variant.size_label}
                                        onChange={(e) => updateVariantRow(idx, 'size_label', e.target.value)}
                                        className="w-20 border border-[#DCDAD5] px-2.5 py-1.5"
                                        required
                                    />
                                    <input
                                        type="number"
                                        placeholder="Stock"
                                        min={0}
                                        value={variant.stock}
                                        onChange={(e) => updateVariantRow(idx, 'stock', Number(e.target.value))}
                                        className="w-24 border border-[#DCDAD5] px-2.5 py-1.5"
                                        required
                                    />
                                    <label className="flex items-center gap-1.5 text-[11px] text-[#7A7873]">
                                        <input
                                            type="checkbox"
                                            checked={variant.is_available}
                                            onChange={(e) => updateVariantRow(idx, 'is_available', e.target.checked)}
                                            className="accent-[#111111]"
                                        />
                                        Avail
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => removeVariantRow(idx)}
                                        className="ml-auto text-[#7A7873] hover:text-red-700"
                                        aria-label="Remove size"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    </button>
                                </div>
                            ))}
                        </div>
                        {errors.variants && <p className="mt-1 text-[11px] text-red-700">{errors.variants}</p>}
                    </div>

                    <div className="sticky bottom-0 z-10 -mx-5 -mb-5 flex items-center justify-end gap-3 border-t border-[#E5E5E5] bg-[#FFFFFF] px-5 py-4 sm:-mx-6 sm:-mb-6 sm:px-6">
                        <button
                            type="button"
                            onClick={closeCreateModal}
                            disabled={processing}
                            className="border border-[#DCDAD5] px-4 py-2 text-[11px] uppercase tracking-wider text-[#111111] hover:border-[#111111] disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={processing}
                            className="bg-[#111111] px-5 py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#FFFFFF] hover:bg-[#1C1C1C] disabled:opacity-50"
                        >
                            {processing
                                ? 'Saving...'
                                : editingId
                                  ? 'Save Product Changes'
                                  : 'Create Product'}
                        </button>
                    </div>
                </form>
            </AdminModal>
        </AdminLayout>
    );
}
