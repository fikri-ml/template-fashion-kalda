import { ImagePlus, Search, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import AdminModal from './AdminModal';

const FOLDERS = ['all', 'products', 'looks', 'banners', 'cms', 'general'];

export default function MediaPickerModal({
    open,
    onClose,
    onSelect,
    defaultFolder = 'general',
}) {
    const [assets, setAssets] = useState([]);
    const [loading, setLoading] = useState(false);
    const [folder, setFolder] = useState('all');
    const [search, setSearch] = useState('');
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState('');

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
                onSelect(json.asset);
                onClose();
            }
        } catch {
            setUploadError('Unable to upload image.');
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    return (
        <AdminModal
            open={open}
            onClose={onClose}
            title="Media Library"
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
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                        {assets.map((asset) => (
                            <button
                                key={asset.id}
                                type="button"
                                onClick={() => {
                                    onSelect(asset);
                                    onClose();
                                }}
                                className="group flex flex-col overflow-hidden rounded-md border border-line bg-canvas text-left transition-colors hover:border-ink"
                            >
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
                        ))}
                    </div>
                )}
            </div>
        </AdminModal>
    );
}
