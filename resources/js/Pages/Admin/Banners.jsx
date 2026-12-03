import { Head, router, useForm } from '@inertiajs/react';
import { FolderOpen, Megaphone, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import AdminFilterBar from '../../Components/AdminFilterBar';
import AdminModal from '../../Components/AdminModal';
import AdminPagination from '../../Components/AdminPagination';
import MediaPickerModal from '../../Components/MediaPickerModal';
import AdminLayout from '../../Layouts/AdminLayout';

const emptyBanner = () => ({
    title: '',
    message: '',
    link_label: '',
    link_url: '',
    placement: 'announcement_bar',
    media_asset_id: '',
    image_path: '',
    bg_tone: 'ink',
    starts_at: '',
    ends_at: '',
    is_active: true,
    sort_order: 0,
});

function toLocalDatetimeInput(value) {
    if (!value) return '';
    return String(value).slice(0, 16);
}

export default function Banners({ banners = [], filters = {} }) {
    const rows = Array.isArray(banners) ? banners : (banners?.data ?? []);
    const [editingId, setEditingId] = useState(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [mediaPickerOpen, setMediaPickerOpen] = useState(false);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm(emptyBanner());

    const openCreate = () => {
        setEditingId(null);
        clearErrors();
        reset();
        setData(emptyBanner());
        setModalOpen(true);
    };

    const openEdit = (banner) => {
        setEditingId(banner.id);
        clearErrors();
        setData({
            title: banner.title ?? '',
            message: banner.message ?? '',
            link_label: banner.link_label ?? '',
            link_url: banner.link_url ?? '',
            placement: banner.placement ?? 'announcement_bar',
            media_asset_id: banner.media_asset_id ?? '',
            image_path: banner.image_path ?? '',
            bg_tone: banner.bg_tone ?? 'ink',
            starts_at: toLocalDatetimeInput(banner.starts_at),
            ends_at: toLocalDatetimeInput(banner.ends_at),
            is_active: Boolean(banner.is_active),
            sort_order: banner.sort_order ?? 0,
        });
        setModalOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const opts = {
            preserveScroll: true,
            onSuccess: () => {
                setModalOpen(false);
                reset();
            },
        };

        if (editingId) {
            put(`/admin/banners/${editingId}`, opts);
        } else {
            post('/admin/banners', opts);
        }
    };

    const handleDelete = (banner) => {
        if (!window.confirm(`Delete banner "${banner.title}"?`)) return;
        router.delete(`/admin/banners/${banner.id}`, { preserveScroll: true });
    };

    return (
        <AdminLayout title="Banners & Announcements">
            <Head title="Admin Banners" />

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                    Schedule announcement bars and editorial campaign banners.
                </p>
                <button type="button" onClick={openCreate} className="btn-primary px-4 py-2 text-sm">
                    <Plus className="h-4 w-4" />
                    New banner
                </button>
            </div>

            <AdminFilterBar
                routeUrl="/admin/banners"
                filters={filters}
                searchPlaceholder="Search banner title or message…"
                selects={[
                    {
                        name: 'placement',
                        label: 'Placement',
                        options: [
                            { value: 'all', label: 'All placements' },
                            { value: 'announcement_bar', label: 'Announcement bar' },
                            { value: 'campaign_banner', label: 'Campaign banner' },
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
                ]}
            />

            {rows.length === 0 ? (
                <div className="surface-card p-12 text-center">
                    <Megaphone className="mx-auto h-6 w-6 text-muted" />
                    <h2 className="mt-3 text-base font-medium text-ink">No banners found</h2>
                </div>
            ) : (
                <div className="space-y-3">
                    {rows.map((banner) => (
                        <article
                            key={banner.id}
                            className="surface-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                        >
                            <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-sm font-semibold text-ink">{banner.title}</h3>
                                    <span className="badge bg-subtle text-ink">
                                        {banner.placement === 'announcement_bar' ? 'Announcement' : 'Campaign'}
                                    </span>
                                    <span
                                        className={`badge ${
                                            banner.is_active
                                                ? 'bg-olive-soft text-olive'
                                                : 'bg-terracotta-soft text-terracotta'
                                        }`}
                                    >
                                        {banner.is_active ? 'Active' : 'Inactive'}
                                    </span>
                                </div>
                                {banner.message && <p className="text-xs text-muted">{banner.message}</p>}
                                {(banner.starts_at || banner.ends_at) && (
                                    <p className="text-[11px] text-muted">
                                        Schedule: {banner.starts_at ? toLocalDatetimeInput(banner.starts_at) : 'Immediate'} →{' '}
                                        {banner.ends_at ? toLocalDatetimeInput(banner.ends_at) : 'No end'}
                                    </p>
                                )}
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => openEdit(banner)}
                                    className="btn-secondary py-2 text-xs"
                                >
                                    Edit
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(banner)}
                                    className="rounded-md border border-line-strong p-2 text-muted hover:border-terracotta hover:text-terracotta"
                                    aria-label={`Delete ${banner.title}`}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {!Array.isArray(banners) && <AdminPagination paginator={banners} />}

            <AdminModal
                open={modalOpen}
                onClose={() => !processing && setModalOpen(false)}
                title={editingId ? 'Edit banner' : 'Create banner'}
                busy={processing}
                maxWidth="max-w-2xl"
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                            <label className="field-label">Title</label>
                            <input
                                type="text"
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                className="field-input"
                                required
                            />
                            {errors.title && <p className="field-error">{errors.title}</p>}
                        </div>

                        <div className="sm:col-span-2">
                            <label className="field-label">Message</label>
                            <textarea
                                rows={2}
                                value={data.message}
                                onChange={(e) => setData('message', e.target.value)}
                                className="field-input"
                            />
                        </div>

                        <div>
                            <label className="field-label">Placement</label>
                            <select
                                value={data.placement}
                                onChange={(e) => setData('placement', e.target.value)}
                                className="field-input"
                            >
                                <option value="announcement_bar">Announcement bar</option>
                                <option value="campaign_banner">Campaign banner</option>
                            </select>
                        </div>

                        <div>
                            <label className="field-label">Background tone</label>
                            <select
                                value={data.bg_tone}
                                onChange={(e) => setData('bg_tone', e.target.value)}
                                className="field-input"
                            >
                                <option value="ink">Ink (Dark)</option>
                                <option value="stone">Warm Stone</option>
                                <option value="olive">Studio Olive</option>
                                <option value="surface">Surface White</option>
                            </select>
                        </div>

                        <div>
                            <label className="field-label">Link label</label>
                            <input
                                type="text"
                                value={data.link_label}
                                onChange={(e) => setData('link_label', e.target.value)}
                                className="field-input"
                            />
                        </div>

                        <div>
                            <label className="field-label">Link URL</label>
                            <input
                                type="text"
                                value={data.link_url}
                                onChange={(e) => setData('link_url', e.target.value)}
                                placeholder="/#lookbook"
                                className="field-input"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="field-label">Banner image path (optional)</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={data.image_path}
                                    onChange={(e) => setData('image_path', e.target.value)}
                                    className="field-input flex-1"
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
                        </div>

                        <div>
                            <label className="field-label">Starts at</label>
                            <input
                                type="datetime-local"
                                value={data.starts_at}
                                onChange={(e) => setData('starts_at', e.target.value)}
                                className="field-input"
                            />
                        </div>

                        <div>
                            <label className="field-label">Ends at</label>
                            <input
                                type="datetime-local"
                                value={data.ends_at}
                                onChange={(e) => setData('ends_at', e.target.value)}
                                className="field-input"
                            />
                            {errors.ends_at && <p className="field-error">{errors.ends_at}</p>}
                        </div>

                        <div>
                            <label className="field-label">Sort order</label>
                            <input
                                type="number"
                                min="0"
                                value={data.sort_order}
                                onChange={(e) => setData('sort_order', Number(e.target.value))}
                                className="field-input"
                            />
                        </div>

                        <div className="flex items-end pb-2">
                            <label className="flex items-center gap-2 text-sm font-medium text-ink">
                                <input
                                    type="checkbox"
                                    checked={data.is_active}
                                    onChange={(e) => setData('is_active', e.target.checked)}
                                    className="accent-ink"
                                />
                                Active
                            </label>
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 border-t border-line pt-4">
                        <button
                            type="button"
                            onClick={() => setModalOpen(false)}
                            disabled={processing}
                            className="btn-secondary"
                        >
                            Cancel
                        </button>
                        <button type="submit" disabled={processing} className="btn-primary">
                            {processing ? 'Saving…' : editingId ? 'Save banner' : 'Create banner'}
                        </button>
                    </div>
                </form>
            </AdminModal>

            <MediaPickerModal
                open={mediaPickerOpen}
                onClose={() => setMediaPickerOpen(false)}
                defaultFolder="banners"
                onSelect={(asset) => {
                    setData('media_asset_id', asset.id);
                    setData('image_path', asset.path);
                }}
            />
        </AdminLayout>
    );
}
