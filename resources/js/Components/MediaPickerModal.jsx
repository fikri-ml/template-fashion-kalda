import { ImagePlus, Search, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import AdminModal from './AdminModal';

const FOLDERS = ['all', 'products', 'looks', 'banners', 'cms', 'general'];

export default function MediaPickerModal({
    open,
    onClose,
    onSelect,
    onSelectMany,
    multiple = false,
    defaultFolder = 'general',
    title = 'Media Library',
    confirmLabel = 'Add Selected',
}) {
    const [assets, setAssets] = useState([]);
    const [loading, setLoading] = useState(false);
    const [folder, setFolder] = useState('all');
    const [search, setSearch] = useState('');
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState('');
    const [selectedIds, setSelectedIds] = useState([]);

    const fetchAssets = async (targetFolder = folder, targetSearch = search) => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (targetFolder && targetFolder !== 'all') {
                params.set('folder', targetFolder);
            }
            if (targetSearch.trim() !== '') {
                params.set('search', targetSearch.trim());
            }

            const res = await fetch(`/admin/media?${params.toString()}`, {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const json = await res.json();
                setAssets(json?.media?.data ?? []);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open) {
            setSelectedIds([]);
            fetchAssets(folder, search);
        }
    }, [open, folder]);

    const handleUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        setUploadError('');

        try {
            const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
            const formData = new FormData();
            formData.append('file', file);
            formData.append('folder', defaultFolder);

            const res = await fetch('/admin/media', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                },
                body: formData,
            });

            const json = await res.json();
            if (!res.ok) {
                setUploadError(json?.message ?? 'Upload failed.');
                return;
            }

            if (json?.asset) {
                if (multiple && onSelectMany) {
                    onSelectMany([json.asset]);
                } else {
                    onSelect(json.asset);
                }
                onClose();
            }
        } catch {
            setUploadError('Unable to upload image.');
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    const toggleSelect = (asset) => {
        setSelectedIds((prev) =>
            prev.includes(asset.id) ? prev.filter((id) => id !== asset.id) : [...prev, asset.id],
        );
    };

    const handleConfirmSelected = () => {
        const selected = assets.filter((asset) => selectedIds.includes(asset.id));
        if (selected.length === 0) return;
        if (onSelectMany) {
            onSelectMany(selected);
        } else if (onSelect) {
            selected.forEach((asset) => onSelect(asset));
        }
        onClose();
    };

    return (
        <AdminModal
            open={open}
            onClose={onClose}
            title={title}
            maxWidth="max-w-4xl"
        >
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {FOLDERS.map((f) => (
                            <button
                                key={f}
                                type="button"
                                onClick={() => setFolder(f)}
                                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                                    folder === f
                                        ? 'bg-ink text-white'
                                        : 'bg-subtle text-muted hover:text-ink'
                                }`}
                            >
                                {f}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        fetchAssets(folder, search);
                                    }
                                }}
                                placeholder="Search filename…"
                                className="field-input py-1.5 pl-8 text-xs w-44"
                            />
                        </div>

                        <label className="btn-primary cursor-pointer py-1.5 px-3 text-xs">
                            <Upload className="h-3.5 w-3.5" />
                            {uploading ? 'Uploading…' : 'Upload Image'}
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,.svg"
                                className="hidden"
                                disabled={uploading}
                                onChange={handleUpload}
                            />
                        </label>
                    </div>
                </div>

                {uploadError && <p className="field-error">{uploadError}</p>}

                {loading ? (
                    <div className="py-12 text-center text-sm text-muted">Loading media assets…</div>
                ) : assets.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-line-strong py-12 text-center">
                        <ImagePlus className="mx-auto h-6 w-6 text-muted" />
                        <p className="mt-2 text-sm text-muted">No media assets found in this folder.</p>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                            {assets.map((asset) => {
                                const isSelected = selectedIds.includes(asset.id);
                                return (
                                    <button
                                        key={asset.id}
                                        type="button"
                                        onClick={() => {
                                            if (multiple) {
                                                toggleSelect(asset);
                                                return;
                                            }
                                            onSelect(asset);
                                            onClose();
                                        }}
                                        className={`group relative flex flex-col overflow-hidden rounded-md border bg-canvas text-left transition-colors hover:border-ink ${
                                            isSelected ? 'border-ink ring-1 ring-ink' : 'border-line'
                                        }`}
                                    >
                                        {multiple && (
                                            <span
                                                className={`absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-semibold ${
                                                    isSelected
                                                        ? 'border-ink bg-ink text-white'
                                                        : 'border-black/15 bg-white/90 text-black/40'
                                                }`}
                                            >
                                                {isSelected ? '✓' : ''}
                                            </span>
                                        )}
                                        <div className="aspect-square w-full overflow-hidden bg-subtle">
                                            <img
                                                src={asset.path}
                                                alt={asset.alt_text || asset.filename}
                                                className="h-full w-full object-cover transition-transform group-hover:scale-105"
                                            />
                                        </div>
                                        <div className="p-2">
                                            <p className="truncate text-[11px] font-medium text-ink">
                                                {asset.filename}
                                            </p>
                                            <p className="text-[10px] text-muted uppercase">{asset.folder}</p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {multiple && (
                            <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
                                <p className="text-xs text-muted">
                                    {selectedIds.length} image{selectedIds.length === 1 ? '' : 's'} selected
                                </p>
                                <div className="flex items-center gap-2">
                                    <button type="button" onClick={onClose} className="btn-secondary px-3 py-2 text-xs">
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleConfirmSelected}
                                        disabled={selectedIds.length === 0}
                                        className="btn-primary px-3 py-2 text-xs disabled:opacity-50"
                                    >
                                        {confirmLabel}
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </AdminModal>
    );
}
