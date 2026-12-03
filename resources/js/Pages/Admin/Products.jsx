import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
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
    gallery_images_text: '/images/kalda/products/sneaker-01-side.svg',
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
    const { data, setData, post, put, processing, errors, reset } = useForm(emptyProduct());

    const startCreate = () => {
        setEditingId(null);
        setData(emptyProduct());
    };

    const startEdit = (product) => {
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
            gallery_images_text: (product.gallery_images ?? [product.primary_image]).join('\n'),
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
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const gallery = data.gallery_images_text
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);

        const payload = {
            ...data,
            gallery_images: gallery.length ? gallery : [data.primary_image],
        };

        if (editingId) {
            router.put(`/admin/products/${editingId}`, payload, {
                preserveScroll: true,
                onSuccess: () => startCreate(),
            });
        } else {
            router.post('/admin/products', payload, {
                preserveScroll: true,
                onSuccess: () => reset(),
            });
        }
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

    return (
        <AdminLayout title="Products & Variants">
            <Head title="Admin Products" />

            <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-8 items-start">
                {/* Product Table */}
                <div className="border border-[#E5E5E5] bg-[#FFFFFF] overflow-x-auto">
                    <div className="flex items-center justify-between border-b border-[#E5E5E5] px-5 py-4">
                        <span className="text-xs uppercase tracking-[0.14em] text-[#7A7873]">
                            {products.length} Products
                        </span>
                        <button
                            type="button"
                            onClick={startCreate}
                            className="inline-flex items-center gap-1.5 border border-[#DCDAD5] px-3 py-1.5 text-[11px] uppercase tracking-wider hover:border-[#111111]"
                        >
                            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                            New Product
                        </button>
                    </div>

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
                                                <img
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

                {/* Create / Edit Form */}
                <form onSubmit={handleSubmit} className="border border-[#E5E5E5] bg-[#FFFFFF] p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
                        <h2 className="text-xs font-medium uppercase tracking-[0.16em]">
                            {editingId ? `Edit: ${data.name}` : 'Create Product'}
                        </h2>
                        {editingId && (
                            <button
                                type="button"
                                onClick={startCreate}
                                className="text-[11px] uppercase tracking-wider text-[#7A7873] hover:text-[#111111]"
                            >
                                Cancel
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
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

                    <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Name</label>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                                required
                            />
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
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Price (IDR)</label>
                            <input
                                type="number"
                                value={data.price_idr}
                                onChange={(e) => setData('price_idr', Number(e.target.value))}
                                className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Sort Order</label>
                            <input
                                type="number"
                                value={data.sort_order}
                                onChange={(e) => setData('sort_order', Number(e.target.value))}
                                className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                            />
                        </div>
                    </div>

                    <div className="text-xs">
                        <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Primary Image Path</label>
                        <input
                            type="text"
                            value={data.primary_image}
                            onChange={(e) => setData('primary_image', e.target.value)}
                            className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                            required
                        />
                    </div>

                    <div className="text-xs">
                        <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Gallery Images (1 path per line)</label>
                        <textarea
                            rows={2}
                            value={data.gallery_images_text}
                            onChange={(e) => setData('gallery_images_text', e.target.value)}
                            className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                        />
                    </div>

                    <div className="text-xs">
                        <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Description</label>
                        <textarea
                            rows={2}
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            className="w-full border border-[#DCDAD5] px-3 py-2 focus:border-[#111111] focus:outline-none"
                        />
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

                    {/* Variants */}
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
                                <div key={idx} className="flex items-center gap-2 text-xs">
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
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full bg-[#111111] py-3.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FFFFFF] hover:bg-[#1C1C1C] disabled:opacity-50"
                    >
                        {editingId ? 'Save Product Changes' : 'Create Product'}
                    </button>
                </form>
            </div>
        </AdminLayout>
    );
}
