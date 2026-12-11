import { useForm } from '@inertiajs/react';
import {
    Check,
    Eye,
    EyeOff,
    Mail,
    Pencil,
    Send,
} from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../Contexts/ToastContext';
import AdminModal from './AdminModal';

const buildEmailPresets = () => {
    const siteHost =
        typeof window !== 'undefined' && window.location.hostname
            ? window.location.hostname
            : 'domainanda.com';

    return [
        {
            id: 'gmail',
            label: 'Gmail SMTP',
            hint: 'TLS 587',
            mailer: 'smtp',
            host: 'smtp.gmail.com',
            port: '587',
            encryption: 'tls',
        },
        {
            id: 'google_workspace',
            label: 'Google Workspace',
            hint: 'SSL 465',
            mailer: 'smtp',
            host: 'smtp.gmail.com',
            port: '465',
            encryption: 'ssl',
        },
        {
            id: 'mailtrap',
            label: 'Mailtrap Sandbox',
            hint: 'Port 2525',
            mailer: 'smtp',
            host: 'sandbox.smtp.mailtrap.io',
            port: '2525',
            encryption: 'tls',
        },
        {
            id: 'cpanel',
            label: 'cPanel / Webmail',
            hint: 'SSL 465',
            mailer: 'smtp',
            host: `mail.${siteHost}`,
            port: '465',
            encryption: 'ssl',
        },
        {
            id: 'microsoft365',
            label: 'Microsoft 365',
            hint: 'TLS 587',
            mailer: 'smtp',
            host: 'smtp.office365.com',
            port: '587',
            encryption: 'tls',
        },
    ];
};

const EMPTY_FALLBACK = {
    mail_use_database: false,
    mail_preset: 'custom',
    mail_mailer: 'smtp',
    mail_host: '',
    mail_port: 587,
    mail_encryption: 'tls',
    mail_username: '',
    mail_from_address: '',
    mail_from_name: '',
    has_mail_password: false,
};

function buildFormData(settings) {
    const safe = { ...EMPTY_FALLBACK, ...(settings ?? {}) };

    return {
        mail_use_database: Boolean(safe.mail_use_database),
        mail_preset: safe.mail_preset || 'custom',
        mail_mailer: safe.mail_mailer || 'smtp',
        mail_host: safe.mail_host ?? '',
        mail_port: safe.mail_port ?? 587,
        mail_encryption: safe.mail_encryption ?? '',
        mail_username: safe.mail_username ?? '',
        mail_password: '',
        mail_from_address: safe.mail_from_address ?? '',
        mail_from_name: safe.mail_from_name ?? '',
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

function SummaryField({ label, value, mono = false }) {
    return (
        <div className="min-w-0 rounded-md border border-line bg-canvas px-3.5 py-3">
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">{label}</p>
            <p
                className={`mt-1 truncate text-sm text-ink ${mono ? 'font-mono text-xs' : 'font-medium'}`}
                title={String(value || '—')}
            >
                {value || '—'}
            </p>
        </div>
    );
}

function RequiredMark() {
    return (
        <span className="text-red-500" aria-hidden="true">
            {' '}*
        </span>
    );
}

export default function EmailConfigurationCard({ mailSettings = {}, embedded = false }) {
    const { toast } = useToast();
    const settings = { ...EMPTY_FALLBACK, ...mailSettings };
    const presets = buildEmailPresets();
    const [modalOpen, setModalOpen] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [hasStoredPassword, setHasStoredPassword] = useState(Boolean(settings.has_mail_password));

    const form = useForm(buildFormData(settings));
    const testForm = useForm({ test_email_address: '' });

    const openModal = () => {
        form.setData(buildFormData(settings));
        form.clearErrors();
        setShowPassword(false);
        setHasStoredPassword(Boolean(settings.has_mail_password));
        setModalOpen(true);
    };

    const closeModal = () => {
        if (form.processing) {
            return;
        }

        setModalOpen(false);
        form.clearErrors();
    };

    const applyPreset = (preset) => {
        form.setData((current) => ({
            ...current,
            mail_preset: preset.id,
            mail_mailer: preset.mailer,
            mail_host: preset.host,
            mail_port: preset.port,
            mail_encryption: preset.encryption,
        }));

        toast({
            type: 'success',
            message: `Preset ${preset.label} dipilih. Port ${preset.port} & Host ${preset.host} diaplikasikan`,
        });
    };

    const updateConnectionField = (field, value) => {
        form.setData((current) => ({
            ...current,
            [field]: value,
            mail_preset: 'custom',
        }));
    };

    const updateMailer = (value) => {
        form.setData((current) => ({
            ...current,
            mail_mailer: value,
            mail_preset: value === 'smtp' ? current.mail_preset : 'custom',
        }));
    };

    const handleSave = (event) => {
        event.preventDefault();

        form.put('/admin/settings/email', {
            preserveScroll: true,
            onSuccess: () => {
                setHasStoredPassword(
                    Boolean(form.data.mail_password) || Boolean(settings.has_mail_password),
                );
                form.setData('mail_password', '');
                setModalOpen(false);
            },
        });
    };

    const handleTestEmail = (event) => {
        event.preventDefault();

        testForm.post('/admin/settings/email/test', {
            preserveScroll: true,
        });
    };

    const hostLabel = settings.mail_host || 'Not configured';
    const portLabel = settings.mail_port ? String(settings.mail_port) : '—';

    return (
        <>
            <section className={embedded ? '' : 'surface-card p-6'}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-ink">
                            <Mail className="h-4 w-4" strokeWidth={1.7} />
                        </span>
                        <div>
                            <h2 className="text-base font-semibold text-ink">Email Configuration</h2>
                            <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
                                {settings.mail_use_database
                                    ? 'Kredensial SMTP dari database aktif. Seluruh email transaksional dan OTP registrasi memakai konfigurasi ini.'
                                    : 'Konfigurasi database belum aktif. Email masih memakai kredensial dari file .env.'}
                            </p>
                        </div>
                    </div>
                    <button type="button" onClick={openModal} className="btn-primary py-2 text-xs">
                        <Pencil className="h-3.5 w-3.5" />
                        Edit Email Settings
                    </button>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
                    <SummaryField label="Mail Mailer" value={settings.mail_mailer} />
                    <SummaryField label="Mail Host" value={hostLabel} mono />
                    <SummaryField label="Mail Port" value={portLabel} mono />
                    <SummaryField label="Mail From Address" value={settings.mail_from_address} mono />
                    <div className="min-w-0 rounded-md border border-line bg-canvas px-3.5 py-3">
                        <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                            Email Active
                        </p>
                        <div className="mt-1.5">
                            <StatusBadge active={Boolean(settings.mail_use_database)} />
                        </div>
                    </div>
                </div>

                <form
                    onSubmit={handleTestEmail}
                    className="mt-5 flex flex-col gap-3 rounded-md border border-line bg-canvas p-3.5 sm:flex-row sm:items-end"
                >
                    <div className="min-w-0 flex-1">
                        <label htmlFor="test_email_address" className="field-label">
                            Uji Coba Kirim Email
                        </label>
                        <input
                            id="test_email_address"
                            type="email"
                            value={testForm.data.test_email_address}
                            onChange={(e) => testForm.setData('test_email_address', e.target.value)}
                            placeholder="nama@email.com"
                            className="field-input"
                            required
                        />
                        {testForm.errors.test_email_address && (
                            <p className="field-error">{testForm.errors.test_email_address}</p>
                        )}
                    </div>
                    <button
                        type="submit"
                        disabled={testForm.processing}
                        className="btn-secondary shrink-0 justify-center py-2.5"
                    >
                        <Send className="h-3.5 w-3.5" />
                        {testForm.processing ? 'Mengirim…' : 'Kirim Uji Coba'}
                    </button>
                </form>
            </section>

            <AdminModal
                open={modalOpen}
                onClose={closeModal}
                title="Edit Email Configuration Settings"
                description="Atur server SMTP dan parameter pengiriman email"
                busy={form.processing}
                maxWidth="max-w-3xl"
            >
                <form onSubmit={handleSave} className="space-y-6">
                    <div>
                        <div className="mb-2 flex items-center justify-between gap-2">
                            <label className="field-label mb-0">Pilih Preset Cepat SMTP</label>
                            <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-600">
                                1-Klik Otomatis
                            </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            {presets.map((preset) => {
                                const active = form.data.mail_preset === preset.id;

                                return (
                                    <button
                                        key={preset.id}
                                        type="button"
                                        onClick={() => applyPreset(preset)}
                                        aria-pressed={active}
                                        className={`relative rounded-xl border p-3.5 text-left transition-colors ${
                                            active
                                                ? 'border-blue-500 bg-blue-50/40'
                                                : 'border-line bg-canvas hover:border-line-strong hover:bg-subtle/60'
                                        }`}
                                    >
                                        {active && (
                                            <span className="absolute right-2.5 top-2.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-white">
                                                <Check className="h-3 w-3" strokeWidth={3} />
                                            </span>
                                        )}
                                        <span className="block pr-6 text-xs font-semibold text-ink">
                                            {preset.label}
                                        </span>
                                        <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                                            {preset.hint}
                                        </span>
                                        <span className="mt-0.5 block truncate font-mono text-[10px] text-muted">
                                            {preset.host}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-4">
                        <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink">Aktifkan Konfigurasi Database</p>
                            <p className="mt-1 text-xs leading-relaxed text-muted">
                                Gunakan kredensial formulir ini dan abaikan konfigurasi file .env
                            </p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={form.data.mail_use_database}
                            onClick={() => form.setData('mail_use_database', !form.data.mail_use_database)}
                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                                form.data.mail_use_database ? 'bg-blue-600' : 'bg-slate-300'
                            }`}
                        >
                            <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                                    form.data.mail_use_database ? 'translate-x-6' : 'translate-x-1'
                                }`}
                            />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="min-w-0">
                            <label htmlFor="mail_mailer" className="field-label">
                                Mail Mailer
                                <RequiredMark />
                            </label>
                            <select
                                id="mail_mailer"
                                value={form.data.mail_mailer}
                                onChange={(e) => updateMailer(e.target.value)}
                                className="field-input"
                                required
                            >
                                <option value="smtp">smtp</option>
                                <option value="sendmail">sendmail</option>
                                <option value="log">log</option>
                            </select>
                            {form.errors.mail_mailer && <p className="field-error">{form.errors.mail_mailer}</p>}
                        </div>

                        <div className="min-w-0">
                            <label htmlFor="mail_host" className="field-label">
                                Mail Host
                                <RequiredMark />
                            </label>
                            <input
                                id="mail_host"
                                type="text"
                                value={form.data.mail_host}
                                onChange={(e) => updateConnectionField('mail_host', e.target.value)}
                                placeholder="smtp.gmail.com"
                                className="field-input"
                                required={form.data.mail_use_database}
                            />
                            {form.errors.mail_host && <p className="field-error">{form.errors.mail_host}</p>}
                        </div>

                        <div className="min-w-0">
                            <label htmlFor="mail_port" className="field-label">
                                Mail Port
                                <RequiredMark />
                            </label>
                            <input
                                id="mail_port"
                                type="number"
                                min="1"
                                max="65535"
                                value={form.data.mail_port}
                                onChange={(e) =>
                                    updateConnectionField('mail_port', Number(e.target.value) || '')
                                }
                                className="field-input"
                                required
                            />
                            {form.errors.mail_port && <p className="field-error">{form.errors.mail_port}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="min-w-0">
                            <label htmlFor="mail_username" className="field-label">
                                Mail Username
                            </label>
                            <input
                                id="mail_username"
                                type="text"
                                value={form.data.mail_username}
                                onChange={(e) => form.setData('mail_username', e.target.value)}
                                placeholder="user@example.com"
                                className="field-input"
                            />
                            {form.errors.mail_username && (
                                <p className="field-error">{form.errors.mail_username}</p>
                            )}
                        </div>

                        <div className="min-w-0">
                            <label htmlFor="mail_password" className="field-label">
                                Mail Password
                            </label>
                            <div className="relative">
                                <input
                                    id="mail_password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={form.data.mail_password}
                                    onChange={(e) => form.setData('mail_password', e.target.value)}
                                    placeholder={
                                        hasStoredPassword
                                            ? '•••••••••••• (Tersimpan)'
                                            : '••••••••••••'
                                    }
                                    className="field-input pr-10"
                                    autoComplete="new-password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((previous) => !previous)}
                                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                                    className="absolute inset-y-0 right-2.5 flex items-center text-muted hover:text-ink"
                                >
                                    {showPassword ? (
                                        <EyeOff className="h-4 w-4" strokeWidth={1.7} />
                                    ) : (
                                        <Eye className="h-4 w-4" strokeWidth={1.7} />
                                    )}
                                </button>
                            </div>
                            <p className="mt-1 text-[10px] text-muted">
                                Kosongkan untuk mempertahankan password yang tersimpan.
                            </p>
                            {form.errors.mail_password && (
                                <p className="field-error">{form.errors.mail_password}</p>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="min-w-0">
                            <label htmlFor="mail_encryption" className="field-label">
                                Mail Encryption
                                <RequiredMark />
                            </label>
                            <select
                                id="mail_encryption"
                                value={form.data.mail_encryption ?? ''}
                                onChange={(e) => updateConnectionField('mail_encryption', e.target.value)}
                                className="field-input"
                            >
                                <option value="tls">tls</option>
                                <option value="ssl">ssl</option>
                                <option value="">none</option>
                            </select>
                            {form.errors.mail_encryption && (
                                <p className="field-error">{form.errors.mail_encryption}</p>
                            )}
                        </div>

                        <div className="min-w-0">
                            <label htmlFor="mail_from_address" className="field-label">
                                From Address
                                <RequiredMark />
                            </label>
                            <input
                                id="mail_from_address"
                                type="email"
                                value={form.data.mail_from_address}
                                onChange={(e) => form.setData('mail_from_address', e.target.value)}
                                placeholder="no-reply@kalda.id"
                                className="field-input"
                                required
                            />
                            {form.errors.mail_from_address && (
                                <p className="field-error">{form.errors.mail_from_address}</p>
                            )}
                        </div>

                        <div className="min-w-0">
                            <label htmlFor="mail_from_name" className="field-label">
                                From Name
                                <RequiredMark />
                            </label>
                            <input
                                id="mail_from_name"
                                type="text"
                                value={form.data.mail_from_name}
                                onChange={(e) => form.setData('mail_from_name', e.target.value)}
                                placeholder="KALDA"
                                className="field-input"
                                required
                            />
                            {form.errors.mail_from_name && (
                                <p className="field-error">{form.errors.mail_from_name}</p>
                            )}
                        </div>
                    </div>

                    {form.errors.mail_preset && <p className="field-error">{form.errors.mail_preset}</p>}
                    {form.errors.mail_use_database && (
                        <p className="field-error">{form.errors.mail_use_database}</p>
                    )}

                    <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
                        <button
                            type="button"
                            onClick={closeModal}
                            disabled={form.processing}
                            className="btn-secondary"
                        >
                            Batal
                        </button>
                        <button type="submit" disabled={form.processing} className="btn-primary">
                            {form.processing ? 'Menyimpan…' : 'Simpan Perubahan'}
                        </button>
                    </div>
                </form>
            </AdminModal>
        </>
    );
}
