import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import AdminFilterBar from '../../Components/AdminFilterBar';
import AdminPagination from '../../Components/AdminPagination';
import AdminLayout from '../../Layouts/AdminLayout';

function formatBytes(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Media({ media = [], filters = {}, folders = [] }) {
    const { errors } = usePage().props;
    const rows = Array.isArray(media) ? media : (media?.data ?? []);
    const [editingAltId, setEditingAltId] = useState(null);
    const [altDraft, setAltDraft] = useState('');

    const uploadForm = useForm({
        file: null,
        folder: 'general',
        alt_text: '',
    });

    const handleUpload = (e) => {
        e.preventDefault();
        if (!uploadForm.data.file) return;

        uploadForm.post('/admin/media', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                uploadForm.reset();
            },
        });
    };

    const handleAltSave = (asset) => {
        router.patch(
            `/admin/media/${asset.id}`,
            { alt_text: altDraft, folder: asset.folder },
            {
                preserveScroll: true,
                onSuccess: () => setEditingAltId(null),
            },
        );
    };

    const handleDelete = (asset) => {
        if (!window.confirm(`Delete "${asset.filename}"?`)) return;
        router.delete(`/admin/media/${asset.id}`, { preserveScroll: true });
    };

    return (
        <AdminLayout title="Media Library">
            <Head title="Admin Media Library" />

            {errors?.media && (
                <div
                    role="alert"
                    className="mb-6 rounded-md border border-terracotta/20 bg-terracotta-soft px-4 py-3 text-sm text-terracotta"
                >
                    {errors.media}
                </div>
            )}

            <form onSubmit={handleUpload} className="surface-card mb-6 p-5">
                <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[220px] flex-1">
                        <label htmlFor="media_file" className="field-label">
                            Upload image (auto-converted to WebP)
                        </label>
                        <input
                            id="media_file"
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            onChange={(e) => uploadForm.setData('file', e.target.files?.[0] ?? null)}
                            className="block w-full text-xs text-muted file:mr-3 file:rounded-md file:border-0 file:bg-ink file:px-3 py-2 file:text-xs file:font-medium file:text-white"
                            required
                        />
                        {uploadForm.errors.file && <p className="field-error">{uploadForm.errors.file}</p>}
                    </div>

                    <div className="w-40">
                        <label htmlFor="media_folder" className="field-label">
                            Folder
                        </label>
                        <select
                            id="media_folder"
                            value={uploadForm.data.folder}
                            onChange={(e) => uploadForm.setData('folder', e.target.value)}
                            className="field-input"
                        >
                            {folders.map((folder) => (
                                <option key={folder} value={folder}>
                                    {folder}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="min-w-[180px] flex-1">
                        <label htmlFor="media_alt" className="field-label">
                            Alt text (optional)
                        </label>
                        <input
                            id="media_alt"
                            type="text"
                            value={uploadForm.data.alt_text}
                            onChange={(e) => uploadForm.setData('alt_text', e.target.value)}
                            placeholder="Editorial description…"
                            className="field-input"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={uploadForm.processing || !uploadForm.data.file}
                        className="btn-primary py-2.5 text-sm"
                    >
                        <Upload className="h-4 w-4" />
                        {uploadForm.processing ? 'Uploading…' : 'Upload'}
                    </button>
                </div>
            </form>

            <AdminFilterBar
                routeUrl="/admin/media"
                filters={filters}
                searchPlaceholder="Search filename or alt text…"
                selects={[
                    {
                        name: 'folder',
                        label: 'Folder',
                        options: [
                            { value: 'all', label: 'All folders' },
                            ...folders.map((f) => ({ value: f, label: f })),
                        ],
                    },
                ]}
            />

            {rows.length === 0 ? (
                <div className="surface-card p-12 text-center">
                    <ImageIcon className="mx-auto h-6 w-6 text-muted" />
                    <h2 className="mt-3 text-base font-medium text-ink">No media assets yet</h2>
                </div>
            ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                    {rows.map((asset) => {
                        const inUse = Number(asset.reference_count ?? 0) > 0;

                        return (
                            <article key={asset.id} className="surface-card flex flex-col overflow-hidden">
                                <div className="relative aspect-square bg-subtle">
                                    <img
                                        src={asset.path}
                                        alt={asset.alt_text || asset.filename}
                                        className="h-full w-full object-cover"
                                    />
                                    <span
                                        className={`badge absolute left-2 top-2 ${
                                            inUse
                                                ? 'bg-olive-soft text-olive'
                                                : 'bg-surface/90 text-muted'
                                        }`}
                                    >
                                        {inUse ? `${asset.reference_count} refs` : 'Unused'}
                                    </span>
                                </div>

                                <div className="flex flex-1 flex-col justify-between p-3 text-xs">
                                    <div>
                                        <p className="truncate font-medium text-ink" title={asset.filename}>
                                            {asset.filename}
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-muted">
                                            {asset.folder} · {formatBytes(asset.file_size)}
                                            {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ''}
                                        </p>

                                        {editingAltId === asset.id ? (
                                            <div className="mt-2 flex gap-1">
                                                <input
                                                    type="text"
                                                    value={altDraft}
                                                    onChange={(e) => setAltDraft(e.target.value)}
                                                    className="field-input py-1 px-2 text-xs"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleAltSave(asset)}
                                                    className="btn-primary py-1 px-2 text-[11px]"
                                                >
                                                    Save
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingAltId(asset.id);
                                                    setAltDraft(asset.alt_text ?? '');
                                                }}
                                                className="mt-1.5 block truncate text-left text-[11px] text-muted hover:text-ink"
                                            >
                                                {asset.alt_text || 'Add alt text…'}
                                            </button>
                                        )}
                                    </div>

                                    <div className="mt-3 flex items-center justify-between border-t border-line pt-2">
                                        <button
                                            type="button"
                                            onClick={() => navigator.clipboard?.writeText(asset.path)}
                                            className="text-[11px] font-medium text-muted hover:text-ink"
                                        >
                                            Copy path
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(asset)}
                                            disabled={inUse}
                                            title={inUse ? 'Asset is referenced and cannot be deleted' : 'Delete asset'}
                                            className="rounded p-1 text-muted hover:text-terracotta disabled:cursor-not-allowed disabled:opacity-40"
                                            aria-label={`Delete ${asset.filename}`}
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {!Array.isArray(media) && <AdminPagination paginator={media} />}
        </AdminLayout>
    );
}
