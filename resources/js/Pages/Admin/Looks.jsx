import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import AdminLayout from '../../Layouts/AdminLayout';

const emptyLook = (products) => {
    const firstProduct = products[0];
    return {
        code: '',
        title: '',
        slug: '',
        subtitle: '',
        hero_image: '/images/kalda/looks/look-01.svg',
        is_active: true,
        sort_order: 0,
        items: firstProduct
            ? [
                  {
                      product_id: firstProduct.id,
                      default_variant_id: firstProduct.variants?.[0]?.id ?? '',
                      pin_x: 50,
                      pin_y: 40,
                      sort_order: 1,
                  },
              ]
            : [],
    };
};

export default function Looks({ looks = [], products = [] }) {
    const [editingId, setEditingId] = useState(null);
    const { data, setData, processing, errors } = useForm(emptyLook(products));

    const startCreate = () => {
        setEditingId(null);
        setData(emptyLook(products));
    };

    const startEdit = (look) => {
        setEditingId(look.id);
        setData({
            code: look.code,
            title: look.title,
            slug: look.slug,
            subtitle: look.subtitle ?? '',
            hero_image: look.hero_image,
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
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingId) {
            router.put(`/admin/looks/${editingId}`, data, {
                preserveScroll: true,
                onSuccess: () => startCreate(),
            });
        } else {
            router.post('/admin/looks', data, {
                preserveScroll: true,
                onSuccess: () => startCreate(),
            });
        }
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
        setData('items', [
            ...data.items,
            {
                product_id: firstProduct.id,
                default_variant_id: firstProduct.variants?.[0]?.id ?? '',
                pin_x: 50,
                pin_y: 50,
                sort_order: data.items.length + 1,
            },
        ]);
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

    return (
        <AdminLayout title="Editorial Looks">
            <Head title="Admin Looks" />

            <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8 items-start">
                <div className="border border-[#E5E5E5] bg-[#FFFFFF]">
                    <div className="flex items-center justify-between border-b border-[#E5E5E5] px-5 py-4">
                        <span className="text-xs uppercase tracking-[0.14em] text-[#7A7873]">
                            {looks.length} Looks
                        </span>
                        <button
                            type="button"
                            onClick={startCreate}
                            className="inline-flex items-center gap-1.5 border border-[#DCDAD5] px-3 py-1.5 text-[11px] uppercase tracking-wider hover:border-[#111111]"
                        >
                            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                            New Look
                        </button>
                    </div>

                    <div className="divide-y divide-[#E5E5E5]">
                        {looks.map((look) => (
                            <div
                                key={look.id}
                                className={`flex items-center justify-between gap-4 px-5 py-4 ${
                                    editingId === look.id ? 'bg-[#F5F5F4]' : ''
                                }`}
                            >
                                <div className="flex items-center gap-4">
                                    <img
                                        src={look.hero_image}
                                        alt={look.title}
                                        className="h-16 w-12 border border-[#E5E5E5] bg-[#EFEFED] object-contain"
                                    />
                                    <div>
                                        <p className="text-[10px] uppercase tracking-[0.16em] text-[#7A7873]">
                                            LOOK {look.code}
                                        </p>
                                        <h3 className="text-sm font-medium text-[#111111]">{look.title}</h3>
                                        <p className="text-[11px] text-[#7A7873]">
                                            {look.items?.length ?? 0} pieces · {look.is_active ? 'Active' : 'Hidden'}
                                        </p>
                                    </div>
                                </div>

                                <div className="space-x-3 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => startEdit(look)}
                                        className="underline text-[#111111]"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(look)}
                                        className="text-red-700 hover:underline"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="border border-[#E5E5E5] bg-[#FFFFFF] p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
                        <h2 className="text-xs font-medium uppercase tracking-[0.16em]">
                            {editingId ? `Edit Look ${data.code}` : 'Create Look'}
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

                    <div className="grid grid-cols-3 gap-3 text-xs">
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Code</label>
                            <input
                                type="text"
                                value={data.code}
                                onChange={(e) => setData('code', e.target.value)}
                                placeholder="07"
                                className="w-full border border-[#DCDAD5] px-3 py-2"
                                required
                            />
                            {errors.code && <p className="mt-1 text-[11px] text-red-700">{errors.code}</p>}
                        </div>
                        <div className="col-span-2">
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Title</label>
                            <input
                                type="text"
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                className="w-full border border-[#DCDAD5] px-3 py-2"
                                required
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Hero Image Path</label>
                            <input
                                type="text"
                                value={data.hero_image}
                                onChange={(e) => setData('hero_image', e.target.value)}
                                className="w-full border border-[#DCDAD5] px-3 py-2"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Sort Order</label>
                            <input
                                type="number"
                                value={data.sort_order}
                                onChange={(e) => setData('sort_order', Number(e.target.value))}
                                className="w-full border border-[#DCDAD5] px-3 py-2"
                            />
                        </div>
                    </div>

                    <div className="text-xs">
                        <label className="block text-[10px] uppercase tracking-wider text-[#7A7873] mb-1">Subtitle</label>
                        <input
                            type="text"
                            value={data.subtitle}
                            onChange={(e) => setData('subtitle', e.target.value)}
                            className="w-full border border-[#DCDAD5] px-3 py-2"
                        />
                    </div>

                    <label className="flex items-center gap-2 text-xs">
                        <input
                            type="checkbox"
                            checked={data.is_active}
                            onChange={(e) => setData('is_active', e.target.checked)}
                            className="accent-[#111111]"
                        />
                        Active on Storefront
                    </label>

                    <div className="border-t border-[#E5E5E5] pt-4">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] uppercase tracking-[0.14em] text-[#7A7873]">
                                Look Items &amp; Hotspot Coordinates (%)
                            </span>
                            <button
                                type="button"
                                onClick={addItemRow}
                                className="text-[11px] uppercase tracking-wider underline text-[#111111]"
                            >
                                + Add Piece
                            </button>
                        </div>

                        <div className="space-y-2.5">
                            {data.items.map((item, idx) => {
                                const prod = products.find((p) => p.id === Number(item.product_id));
                                const prodVariants = prod?.variants ?? [];

                                return (
                                    <div key={idx} className="border border-[#E5E5E5] bg-[#F5F5F4] p-2.5 space-y-2 text-xs">
                                        <div className="flex items-center gap-2">
                                            <select
                                                value={item.product_id}
                                                onChange={(e) => updateItemRow(idx, 'product_id', Number(e.target.value))}
                                                className="flex-1 border border-[#DCDAD5] bg-[#FFFFFF] px-2 py-1.5"
                                            >
                                                {products.map((p) => (
                                                    <option key={p.id} value={p.id}>
                                                        {p.name}
                                                    </option>
                                                ))}
                                            </select>

                                            <select
                                                value={item.default_variant_id ?? ''}
                                                onChange={(e) => updateItemRow(idx, 'default_variant_id', Number(e.target.value))}
                                                className="w-24 border border-[#DCDAD5] bg-[#FFFFFF] px-2 py-1.5"
                                            >
                                                {prodVariants.map((v) => (
                                                    <option key={v.id} value={v.id}>
                                                        {v.size_label}
                                                    </option>
                                                ))}
                                            </select>

                                            <button
                                                type="button"
                                                onClick={() => removeItemRow(idx)}
                                                className="text-[#7A7873] hover:text-red-700"
                                                aria-label="Remove piece"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2">
                                            <label className="text-[10px] text-[#7A7873]">
                                                Pin X (%)
                                                <input
                                                    type="number"
                                                    step="0.5"
                                                    min={0}
                                                    max={100}
                                                    value={item.pin_x}
                                                    onChange={(e) => updateItemRow(idx, 'pin_x', Number(e.target.value))}
                                                    className="mt-0.5 w-full border border-[#DCDAD5] bg-[#FFFFFF] px-2 py-1 text-xs text-[#111111]"
                                                />
                                            </label>
                                            <label className="text-[10px] text-[#7A7873]">
                                                Pin Y (%)
                                                <input
                                                    type="number"
                                                    step="0.5"
                                                    min={0}
                                                    max={100}
                                                    value={item.pin_y}
                                                    onChange={(e) => updateItemRow(idx, 'pin_y', Number(e.target.value))}
                                                    className="mt-0.5 w-full border border-[#DCDAD5] bg-[#FFFFFF] px-2 py-1 text-xs text-[#111111]"
                                                />
                                            </label>
                                            <label className="text-[10px] text-[#7A7873]">
                                                Order
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={item.sort_order}
                                                    onChange={(e) => updateItemRow(idx, 'sort_order', Number(e.target.value))}
                                                    className="mt-0.5 w-full border border-[#DCDAD5] bg-[#FFFFFF] px-2 py-1 text-xs text-[#111111]"
                                                />
                                            </label>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full bg-[#111111] py-3.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FFFFFF] hover:bg-[#1C1C1C] disabled:opacity-50"
                    >
                        {editingId ? 'Save Look Changes' : 'Create Look'}
                    </button>
                </form>
            </div>
        </AdminLayout>
    );
}
