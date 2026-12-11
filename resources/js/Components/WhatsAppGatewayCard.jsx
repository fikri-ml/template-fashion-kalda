import { useForm, useHttp } from '@inertiajs/react';
import { Eye, EyeOff, Info, KeyRound, Loader2, Pencil, Phone, RefreshCw, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToast } from '../Contexts/ToastContext';
import AdminModal from './AdminModal';

function WhatsAppIcon({ className = 'h-5 w-5' }) {
    return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
            <path d="M20.52 3.449C18.24 1.245 15.24 0 12.045 0 5.463 0 .104 5.334.101 11.893c0 2.096.549 4.14 1.595 5.945L0 24l6.335-1.652c1.746.943 3.71 1.444 5.71 1.445h.006c6.585 0 11.946-5.336 11.949-11.896 0-3.176-1.24-6.165-3.495-8.411zm-8.475 18.29h-.005c-1.773 0-3.513-.476-5.035-1.375l-.361-.214-3.741.976 1.005-3.641-.235-.374a9.86 9.86 0 01-1.516-5.272c.002-5.45 4.463-9.885 9.948-9.885 2.656 0 5.152 1.036 7.027 2.916a9.825 9.825 0 012.909 6.99c-.003 5.45-4.464 9.879-9.996 9.879zm5.476-7.399c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
        </svg>
    );
}

const DEVICE_STATUS = {
    connected: {
        label: 'Connected',
        dot: 'bg-emerald-500',
        text: 'text-emerald-600',
    },
    disconnected: {
        label: 'Disconnected',
        dot: 'bg-red-500',
        text: 'text-red-600',
    },
    unchecked: {
        label: 'Belum Diperiksa',
        dot: 'bg-slate-400',
        text: 'text-slate-500',
    },
};

const EMPTY_FALLBACK = {
    wa_enabled: false,
    wa_sender_number: '',
    wa_device_status: 'unchecked',
    has_wa_api_key: false,
};

function buildFormData(settings) {
    const safe = { ...EMPTY_FALLBACK, ...(settings ?? {}) };

    return {
        wa_enabled: Boolean(safe.wa_enabled),
        wa_sender_number: safe.wa_sender_number ?? '',
        wa_api_key: '',
    };
}

function StatusBadge({ active }) {
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${
                active ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'
            }`}
        >
            <span
                className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-slate-400'}`}
                aria-hidden="true"
            />
            {active ? 'Active' : 'Inactive'}
        </span>
    );
}

export default function WhatsAppGatewayCard({ whatsAppSettings = {}, embedded = false }) {
    const { toast } = useToast();
    const settings = { ...EMPTY_FALLBACK, ...whatsAppSettings };
    const [modalOpen, setModalOpen] = useState(false);
    const [qrModalOpen, setQrModalOpen] = useState(false);
    const [showApiKey, setShowApiKey] = useState(false);
    const [hasStoredApiKey, setHasStoredApiKey] = useState(Boolean(settings.has_wa_api_key));
    const [deviceStatus, setDeviceStatus] = useState(settings.wa_device_status || 'unchecked');
    const [checkingStatus, setCheckingStatus] = useState(false);
    const [qrLoading, setQrLoading] = useState(false);
    const [qrImage, setQrImage] = useState('');
    const [qrError, setQrError] = useState('');

    const form = useForm(buildFormData(settings));
    const testForm = useForm({ target: '' });
    const http = useHttp({});

    useEffect(() => {
        setDeviceStatus(settings.wa_device_status || 'unchecked');
    }, [settings.wa_device_status]);

    useEffect(() => {
        setHasStoredApiKey(Boolean(settings.has_wa_api_key));
    }, [settings.has_wa_api_key]);

    const status = DEVICE_STATUS[deviceStatus] ?? DEVICE_STATUS.unchecked;

    const openModal = () => {
        form.setData(buildFormData(settings));
        form.clearErrors();
        setShowApiKey(false);
        setHasStoredApiKey(Boolean(settings.has_wa_api_key));
        setModalOpen(true);
    };

    const closeModal = () => {
        if (form.processing) {
            return;
        }

        setModalOpen(false);
        form.clearErrors();
    };

    const handleSave = (event) => {
        event.preventDefault();

        form.post('/admin/settings/whatsapp', {
            preserveScroll: true,
            onSuccess: () => {
                setHasStoredApiKey(Boolean(form.data.wa_api_key) || Boolean(settings.has_wa_api_key));
                form.setData('wa_api_key', '');
                setModalOpen(false);
            },
        });
    };

    const handleTestWhatsApp = (event) => {
        event.preventDefault();

        testForm.post('/admin/settings/whatsapp/test', {
            preserveScroll: true,
            onSuccess: () => testForm.reset('target'),
        });
    };

    const checkStatus = async ({ closeOnConnected = false } = {}) => {
        setCheckingStatus(true);

        try {
            const result = await http.post('/admin/settings/whatsapp/check-status');

            if (result?.status) {
                setDeviceStatus(result.status);
            }

            toast({
                type: result?.success ? 'success' : 'error',
                message: result?.message ?? 'Status WhatsApp device tidak dapat dibaca.',
            });

            if (closeOnConnected && result?.status === 'connected') {
                setQrModalOpen(false);
            }

            return result;
        } catch {
            toast({
                type: 'error',
                message: 'Gagal memeriksa status device WhatsApp. Coba lagi.',
            });

            return null;
        } finally {
            setCheckingStatus(false);
        }
    };

    const openQrModal = () => {
        setQrModalOpen(true);
        setQrImage('');
        setQrError('');
        requestQrCode();
    };

    const requestQrCode = async () => {
        setQrLoading(true);
        setQrError('');

        try {
            const result = await http.post('/admin/settings/whatsapp/qr');

            if (result?.success && result?.qr) {
                setQrImage(result.qr);
            } else {
                setQrError(result?.message ?? 'QR Code tidak tersedia.');
            }
        } catch {
            setQrError('Gagal mengambil QR Code WhatsApp. Coba lagi.');
        } finally {
            setQrLoading(false);
        }
    };

    const senderNumber = settings.wa_sender_number || 'Belum diatur';

    return (
        <>
            <section className={embedded ? '' : 'surface-card p-6'}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                            <WhatsAppIcon className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="text-base font-semibold text-ink">
                                WhatsApp Gateway Configuration
                            </h2>
                            <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
                                Integrasi gateway Fonnte untuk notifikasi otomatis
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={openModal}
                        className="inline-flex items-center gap-2 rounded-md border border-emerald-500 px-3.5 py-2 text-xs font-semibold text-emerald-600 transition-colors hover:bg-emerald-50"
                    >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit Settings
                    </button>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-xl border border-line bg-canvas p-4">
                        <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                            Nomor WhatsApp Pengirim
                        </p>
                        <p
                            className={`mt-1.5 truncate text-sm ${
                                settings.wa_sender_number
                                    ? 'font-semibold text-ink'
                                    : 'font-medium text-muted'
                            }`}
                            title={senderNumber}
                        >
                            {senderNumber}
                        </p>
                    </div>

                    <div className="rounded-xl border border-line bg-canvas p-4">
                        <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                            Status WhatsApp Sender
                        </p>
                        <div className="mt-1.5">
                            <StatusBadge active={Boolean(settings.wa_enabled)} />
                        </div>
                    </div>

                    <div className="rounded-xl border border-line bg-canvas p-4">
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                                    Koneksi WhatsApp Device
                                </p>
                                <p
                                    className={`mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold ${status.text}`}
                                >
                                    <span
                                        className={`h-1.5 w-1.5 rounded-full ${status.dot}`}
                                        aria-hidden="true"
                                    />
                                    {status.label}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => checkStatus()}
                                disabled={checkingStatus}
                                className="shrink-0 text-[11px] font-semibold text-emerald-600 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {checkingStatus ? 'Memeriksa…' : 'Periksa'}
                            </button>
                        </div>
                    </div>
                </div>

                <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="flex items-start gap-3">
                            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                                <WhatsAppIcon className="h-5 w-5" />
                            </span>
                            <div>
                                <h3 className="text-sm font-semibold text-ink">
                                    Hubungkan WhatsApp dengan Scan QR Code
                                </h3>
                                <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
                                    Pindai kode QR dari aplikasi WhatsApp di smartphone Anda untuk
                                    mengaktifkan pengiriman pesan otomatis dan notifikasi.
                                </p>
                            </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => checkStatus()}
                                disabled={checkingStatus}
                                className="inline-flex items-center gap-2 rounded-md border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {checkingStatus && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                Cek Status
                            </button>
                            <button
                                type="button"
                                onClick={openQrModal}
                                className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                            >
                                Tautkan via QR
                            </button>
                        </div>
                    </div>

                    <form
                        onSubmit={handleTestWhatsApp}
                        className="mt-5 flex flex-col gap-3 border-t border-emerald-200/70 pt-4 sm:flex-row sm:items-end"
                    >
                        <div className="min-w-0 flex-1">
                            <label htmlFor="whatsapp_test_target" className="field-label">
                                Uji Coba Kirim WhatsApp (Live Test):
                            </label>
                            <input
                                id="whatsapp_test_target"
                                type="tel"
                                value={testForm.data.target}
                                onChange={(e) => testForm.setData('target', e.target.value)}
                                placeholder="+6281234567890"
                                className="field-input bg-white"
                                required
                            />
                            {testForm.errors.target && (
                                <p className="field-error">{testForm.errors.target}</p>
                            )}
                        </div>
                        <button
                            type="submit"
                            disabled={testForm.processing}
                            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            <Send className="h-3.5 w-3.5" />
                            {testForm.processing ? 'Mengirim…' : 'Kirim Uji Coba'}
                        </button>
                    </form>
                </div>

                <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-muted">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                    Token dan konfigurasi provider Fonnte disimpan terenkripsi dengan aman di
                    database.
                </p>
            </section>

            <AdminModal
                open={modalOpen}
                onClose={closeModal}
                title="Edit Whatsapp Configuration"
                description="Atur nomor pengirim dan Device Token Fonnte"
                icon={<WhatsAppIcon className="h-5 w-5" />}
                busy={form.processing}
                maxWidth="max-w-xl"
            >
                <form onSubmit={handleSave} className="space-y-6">
                    <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-4">
                        <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink">Status WhatsApp Sender</p>
                            <p className="mt-1 text-xs leading-relaxed text-muted">
                                Aktifkan pengiriman pesan WhatsApp dari sistem
                            </p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={form.data.wa_enabled}
                            onClick={() => form.setData('wa_enabled', !form.data.wa_enabled)}
                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                                form.data.wa_enabled ? 'bg-emerald-600' : 'bg-slate-300'
                            }`}
                        >
                            <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                                    form.data.wa_enabled ? 'translate-x-6' : 'translate-x-1'
                                }`}
                            />
                        </button>
                    </div>

                    <div className="space-y-4">
                        <div className="min-w-0">
                            <label htmlFor="wa_sender_number" className="field-label">
                                Nomor WhatsApp Pengirim
                                <span className="text-red-500" aria-hidden="true">
                                    {' '}
                                    *
                                </span>
                            </label>
                            <div className="relative">
                                <Phone
                                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                                    strokeWidth={1.8}
                                />
                                <input
                                    id="wa_sender_number"
                                    type="tel"
                                    value={form.data.wa_sender_number}
                                    onChange={(e) =>
                                        form.setData('wa_sender_number', e.target.value)
                                    }
                                    placeholder="Contoh: 081234567890"
                                    className="field-input pl-10"
                                    required
                                />
                            </div>
                            {form.errors.wa_sender_number && (
                                <p className="field-error">{form.errors.wa_sender_number}</p>
                            )}
                        </div>

                        <div className="min-w-0">
                            <label htmlFor="wa_api_key" className="field-label">
                                API Key / Token Fonnte
                                <span className="text-red-500" aria-hidden="true">
                                    {' '}
                                    *
                                </span>
                            </label>
                            <div className="relative">
                                <KeyRound
                                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                                    strokeWidth={1.8}
                                />
                                <input
                                    id="wa_api_key"
                                    type={showApiKey ? 'text' : 'password'}
                                    value={form.data.wa_api_key}
                                    onChange={(e) => form.setData('wa_api_key', e.target.value)}
                                    placeholder={
                                        hasStoredApiKey
                                            ? '•••••••••••• (Tersimpan)'
                                            : 'Masukkan Device Token Fonnte'
                                    }
                                    className="field-input pl-10 pr-10"
                                    autoComplete="new-password"
                                    required={!hasStoredApiKey}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowApiKey((previous) => !previous)}
                                    aria-label={
                                        showApiKey ? 'Sembunyikan token' : 'Tampilkan token'
                                    }
                                    className="absolute inset-y-0 right-2.5 flex items-center text-muted hover:text-ink"
                                >
                                    {showApiKey ? (
                                        <EyeOff className="h-4 w-4" strokeWidth={1.7} />
                                    ) : (
                                        <Eye className="h-4 w-4" strokeWidth={1.7} />
                                    )}
                                </button>
                            </div>
                            <p className="mt-1 text-[10px] text-muted">
                                Kosongkan untuk mempertahankan Device Token yang tersimpan.
                            </p>
                            {form.errors.wa_api_key && (
                                <p className="field-error">{form.errors.wa_api_key}</p>
                            )}
                        </div>
                    </div>

                    {form.errors.wa_enabled && <p className="field-error">{form.errors.wa_enabled}</p>}

                    <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
                        <button
                            type="button"
                            onClick={closeModal}
                            disabled={form.processing}
                            className="btn-secondary"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="inline-flex items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {form.processing ? 'Menyimpan…' : 'Simpan Perubahan'}
                        </button>
                    </div>
                </form>
            </AdminModal>

            <AdminModal
                open={qrModalOpen}
                onClose={() => setQrModalOpen(false)}
                title="Tautkan WhatsApp via QR Code"
                description="Pindai kode QR dari aplikasi WhatsApp di smartphone Anda"
                icon={<WhatsAppIcon className="h-5 w-5" />}
                maxWidth="max-w-md"
            >
                <div className="flex flex-col items-center gap-4">
                    <div className="flex min-h-[248px] w-full items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 p-4">
                        {qrLoading && (
                            <div className="flex flex-col items-center gap-2 text-xs text-muted">
                                <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
                                Memuat QR Code…
                            </div>
                        )}

                        {!qrLoading && qrImage && (
                            <img
                                src={qrImage}
                                alt="QR Code WhatsApp Fonnte"
                                className="h-56 w-56 rounded-lg bg-white object-contain p-2"
                            />
                        )}

                        {!qrLoading && !qrImage && (
                            <p className="max-w-xs text-center text-xs leading-relaxed text-muted">
                                {qrError || 'QR Code belum tersedia.'}
                            </p>
                        )}
                    </div>

                    <div className="flex w-full flex-wrap items-center justify-center gap-2">
                        <button
                            type="button"
                            onClick={requestQrCode}
                            disabled={qrLoading}
                            className="inline-flex items-center gap-2 rounded-md border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Refresh QR
                        </button>
                        <button
                            type="button"
                            onClick={() => checkStatus({ closeOnConnected: true })}
                            disabled={checkingStatus}
                            className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {checkingStatus && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            Cek Status
                        </button>
                    </div>

                    <p className="text-center text-[11px] leading-relaxed text-muted">
                        Buka WhatsApp → Perangkat Tertaut → Tautkan Perangkat, lalu pindai QR di
                        atas.
                    </p>
                </div>
            </AdminModal>
        </>
    );
}
