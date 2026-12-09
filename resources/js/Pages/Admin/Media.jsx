import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import AdminFilterBar from '../../Components/AdminFilterBar';
import AdminPagination from '../../Components/AdminPagination';
import AdminLayout from '../../Layouts/AdminLayout';
import { processUploadedImage } from '../../utils/imageProcessor';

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
    const [rawSelectedFile, setRawSelectedFile] = useState(null);
    const [removeBgEnabled, setRemoveBgEnabled] = useState(false);
    const [convertSvgEnabled, setConvertSvgEnabled] = useState(false);
    const [imageProcessing, setImageProcessing] = useState({ active: false, label: '', progress: 0, error: '' });
    const [previewUrl, setPreviewUrl] = useState(null);
    const fileInputRef = useRef(null);

    const uploadForm = useForm({
        file: null,
        folder: 'general',
        alt_text: '',
        remove_background: false,
    });

    useEffect(() => {
        if (!uploadForm.data.file) {
            setPreviewUrl(null);

            return undefined;
        }

        const url = URL.createObjectURL(uploadForm.data.file);
        setPreviewUrl(url);

        return () => URL.revokeObjectURL(url);
    }, [uploadForm.data.file]);

    const runFileProcessing = async (file, nextRemoveBg, nextConvertSvg) => {
        if (!file) {
            uploadForm.setData('file', null);
            setImageProcessing({ active: false, label: '', progress: 0, error: '' });
            return;
        }

        // Server-side removal (rembg/GD) is preferred for cleaner cutouts.
        // When remove-background is requested alone, send the original file and let backend process it.
        if (nextRemoveBg && !nextConvertSvg) {
            uploadForm.setData((data) => ({ ...data, file, remove_background: true }));
            setImageProcessing({
                active: false,
                label: 'Background akan dihapus di server saat upload (hasil lebih bersih).',
                progress: 100,
                error: '',
            });
            return;
        }

        if (!nextRemoveBg && !nextConvertSvg) {
            uploadForm.setData((data) => ({ ...data, file, remove_background: false }));
            setImageProcessing({ active: false, label: '', progress: 0, error: '' });
            return;
        }

        setImageProcessing({ active: true, label: 'Memproses gambar…', progress: 5, error: '' });
        try {
            const processed = await processUploadedImage(file, {
                // When SVG conversion is also requested, do client-side cutout first then convert to SVG.
                removeBackground: nextRemoveBg && nextConvertSvg,
                convertToSvg: nextConvertSvg,
                onProgress: (status) => {
                    setImageProcessing({
                        active: true,
                        label: status.label,
                        progress: status.progress,
                        error: '',
                    });
                },
            });
            uploadForm.setData((data) => ({ ...data, file: processed, remove_background: false }));
            setImageProcessing({ active: false, label: `Siap: ${processed.name}`, progress: 100, error: '' });
        } catch (err) {
            uploadForm.setData((data) => ({ ...data, file: null, remove_background: false }));
            setImageProcessing({
                active: false,
                label: '',
                progress: 0,
                error:
                    (err?.message ? `${err.message} ` : '') +
                    'Gagal memproses gambar di browser. Coba lagi atau nonaktifkan opsi tersebut.',
            });
        }
    };

    const handleFileChange = (e) => {
        const selected = e.target.files?.[0] ?? null;
        setRawSelectedFile(selected);
        runFileProcessing(selected, removeBgEnabled, convertSvgEnabled);
    };

    const handleFolderChange = (nextFolder) => {
        uploadForm.setData('folder', nextFolder);
        const shouldDefaultRemoveBg = nextFolder === 'looks' || nextFolder === 'products';
        setRemoveBgEnabled(shouldDefaultRemoveBg);
        if (rawSelectedFile) {
            runFileProcessing(rawSelectedFile, shouldDefaultRemoveBg, convertSvgEnabled);
        }
    };

    const handleRemoveBgToggle = (checked) => {
        setRemoveBgEnabled(checked);
        uploadForm.setData('remove_background', checked && !convertSvgEnabled);
        if (rawSelectedFile) {
            runFileProcessing(rawSelectedFile, checked, convertSvgEnabled);
        }
    };

    const handleConvertSvgToggle = (checked) => {
        setConvertSvgEnabled(checked);
        uploadForm.setData('remove_background', removeBgEnabled && !checked);
        if (rawSelectedFile) {
            runFileProcessing(rawSelectedFile, removeBgEnabled, checked);
        }
    };

    const clearSelectedFile = () => {
        setRawSelectedFile(null);
        uploadForm.setData((data) => ({ ...data, file: null, remove_background: false }));
        setImageProcessing({ active: false, label: '', progress: 0, error: '' });
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleUpload = (e) => {
        e.preventDefault();
        if (!uploadForm.data.file || imageProcessing.active) return;

        uploadForm.post('/admin/media', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                uploadForm.reset();
                setRawSelectedFile(null);
                setImageProcessing({ active: false, label: '', progress: 0, error: '' });
                if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                }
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

            <form onSubmit={handleUpload} className="surface-card mb-6 p-5 space-y-4">
                <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[220px] flex-1">
                        <label htmlFor="media_file" className="field-label">
                            Upload image (PNG, SVG, JPG)
                        </label>
                        <input
                            id="media_file"
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,.svg"
                            onChange={handleFileChange}
                            disabled={imageProcessing.active}
                            className="block w-full text-xs text-muted file:mr-3 file:rounded-md file:border-0 file:bg-ink file:px-3 py-2 file:text-xs file:font-medium file:text-white disabled:opacity-50"
                            required={!uploadForm.data.file}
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
                            onChange={(e) => handleFolderChange(e.target.value)}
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
                        disabled={uploadForm.processing || imageProcessing.active || !uploadForm.data.file}
                        className="btn-primary py-2.5 text-sm"
                    >
                        <Upload className="h-4 w-4" />
                        {uploadForm.processing ? 'Uploading…' : 'Upload'}
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-4 rounded-md border border-line bg-canvas px-3 py-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                        <input
                            type="checkbox"
                            checked={removeBgEnabled}
                            onChange={(e) => handleRemoveBgToggle(e.target.checked)}
                            disabled={imageProcessing.active}
                            className="accent-ink"
                        />
                        Remove background (PNG transparent)
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                        <input
                            type="checkbox"
                            checked={convertSvgEnabled}
                            onChange={(e) => handleConvertSvgToggle(e.target.checked)}
                            disabled={imageProcessing.active}
                            className="accent-ink"
                        />
                        Convert to SVG
                    </label>
                </div>

                {imageProcessing.active && (
                    <div className="space-y-1">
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
                        className="rounded-md border border-terracotta/30 bg-terracotta-soft px-3 py-2 text-xs text-terracotta"
                    >
                        {imageProcessing.error}
                    </div>
                )}

                {!imageProcessing.active && previewUrl && uploadForm.data.file && (
                    <div className="flex items-center gap-3 rounded-md border border-line bg-canvas p-3">
                        <div
                            className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-line"
                            style={{
                                backgroundImage:
                                    'linear-gradient(45deg, #EFEFED 25%, transparent 25%), linear-gradient(-45deg, #EFEFED 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #EFEFED 75%), linear-gradient(-45deg, transparent 75%, #EFEFED 75%)',
                                backgroundSize: '12px 12px',
                                backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                                backgroundColor: '#FFFFFF',
                            }}
                        >
                            <img
                                src={previewUrl}
                                alt="Upload preview"
                                className="h-full w-full object-contain p-1"
                            />
                        </div>
                        <div className="min-w-0 flex-1 text-xs">
                            <p className="truncate font-medium text-olive">
                                Siap diunggah: {uploadForm.data.file.name}
                            </p>
                            <p className="mt-0.5 text-muted">
                                {formatBytes(uploadForm.data.file.size)} · {uploadForm.data.file.type || 'image'}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={clearSelectedFile}
                            className="shrink-0 text-xs font-medium text-ink underline decoration-line-strong underline-offset-4"
                        >
                            Clear
                        </button>
                    </div>
                )}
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
                                <div className="relative aspect-square bg-white">
                                    <img
                                        src={asset.path}
                                        alt={asset.alt_text || asset.filename}
                                        className="h-full w-full object-contain p-2"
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
