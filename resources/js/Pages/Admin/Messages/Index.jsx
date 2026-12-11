import { Head, router, useForm } from '@inertiajs/react';
import {
    Bell,
    BellOff,
    CheckCircle2,
    Clock,
    KeyRound,
    Mail,
    MailPlus,
    MessageSquare,
    Plus,
    Search,
    Send,
    ShieldCheck,
    ShoppingBag,
    SlidersHorizontal,
    Trash2,
    UserPlus,
    XCircle,
} from 'lucide-react';
import { Fragment, useMemo, useRef, useState } from 'react';
import AdminModal from '../../../Components/AdminModal';
import AdminLayout from '../../../Layouts/AdminLayout';

const EVENT_ICONS = {
    'user-plus': UserPlus,
    'key-round': KeyRound,
    'shield-check': ShieldCheck,
    'mail-plus': MailPlus,
    'shopping-bag': ShoppingBag,
    clock: Clock,
    'check-circle': CheckCircle2,
    'x-circle': XCircle,
    bell: Bell,
};

const CHANNEL_STATUS_META = {
    dual: { label: 'Dual-Channel', tone: 'bg-olive-soft text-olive' },
    whatsapp: { label: 'WhatsApp Only', tone: 'bg-slate-soft text-slate' },
    email: { label: 'Email Only', tone: 'bg-slate-soft text-slate' },
    disabled: { label: 'Nonaktif', tone: 'bg-terracotta-soft text-terracotta' },
};

const CREATE_KEY_PRESETS = [
    { key: 'register_otp', label: 'register_otp' },
    { key: 'forgot_password_otp', label: 'forgot_password_otp' },
    { key: 'order_created', label: 'order_created' },
    { key: 'payment_success', label: 'payment_success' },
    { key: 'order_cancelled', label: 'order_cancelled' },
];

const DEFAULT_CREATE_VARIABLES = [
    { key: 'name', label: 'Nama Pelanggan', sample: 'Nadia Kusuma' },
    { key: 'email', label: 'Email Pelanggan', sample: 'nadia@example.com' },
    { key: 'otp', label: 'Kode OTP 6 Digit', sample: '482910' },
    { key: 'order_number', label: 'Nomor Pesanan', sample: 'KLD-20261211-AB12' },
    { key: 'total_amount', label: 'Total Tagihan', sample: 'Rp 1.890.000' },
    { key: 'expired_at', label: 'Masa Berlaku', sample: '5 menit' },
    { key: 'app_name', label: 'Nama Studio', sample: 'KALDA' },
];

function renderWithSamples(text, variables = []) {
    let result = String(text ?? '');
    const map = { app_name: 'KALDA' };

    for (const v of variables) {
        if (v?.key) {
            map[v.key] = v.sample ?? `{${v.key}}`;
        }
    }

    for (const [key, sample] of Object.entries(map)) {
        result = result.replaceAll(`{${key}}`, sample);
    }

    return result;
}

function formatWhatsAppInline(line) {
    const tokens = String(line).split(/(\*[^*\n]+\*|_[^_\n]+_)/g);

    return tokens.map((token, idx) => {
        if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
            return (
                <strong key={idx} className="font-semibold text-[#111B21]">
                    {token.slice(1, -1)}
                </strong>
            );
        }

        if (token.startsWith('_') && token.endsWith('_') && token.length > 2) {
            return (
                <em key={idx} className="italic text-[#3B4A54]">
                    {token.slice(1, -1)}
                </em>
            );
        }

        return <Fragment key={idx}>{token}</Fragment>;
    });
}

function formatLastSent(value) {
    if (!value) {
        return null;
    }

    return new Date(value).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
}

function ToggleSwitch({ checked, onChange, disabled = false, label }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
                checked ? 'border-olive bg-olive' : 'border-line-strong bg-subtle'
            }`}
        >
            <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                    checked ? 'translate-x-4' : 'translate-x-0.5'
                }`}
            />
        </button>
    );
}

export default function AdminMessagesIndex({ templates = [], stats = {} }) {
    const [activeSubTab, setActiveSubTab] = useState('all'); // 'all' | 'history'
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [togglingKey, setTogglingKey] = useState(null);

    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [createTab, setCreateTab] = useState('whatsapp'); // 'whatsapp' | 'email'
    const createWaRef = useRef(null);
    const createEmailRef = useRef(null);

    const createForm = useForm({
        name: '',
        key: '',
        description: '',
        wa_enabled: true,
        wa_template: '',
        email_enabled: true,
        email_subject: '',
        email_template: '',
    });

    const [editingTemplate, setEditingTemplate] = useState(null);
    const [modalTab, setModalTab] = useState('whatsapp'); // 'whatsapp' | 'email' | 'test'

    const waTextareaRef = useRef(null);
    const emailTextareaRef = useRef(null);

    const editForm = useForm({
        wa_enabled: true,
        wa_template: '',
        email_enabled: true,
        email_subject: '',
        email_template: '',
    });

    const testForm = useForm({
        channel: 'whatsapp',
        target: '',
    });

    const filteredTemplates = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        const list = templates.filter((item) => {
            if (activeSubTab === 'history' && (item.sent_count ?? 0) <= 0) {
                return false;
            }

            if (statusFilter !== 'all' && item.channel_status !== statusFilter) {
                return false;
            }

            if (query === '') {
                return true;
            }

            return (
                item.name.toLowerCase().includes(query) ||
                item.description.toLowerCase().includes(query) ||
                item.key.toLowerCase().includes(query)
            );
        });

        if (activeSubTab === 'history') {
            return [...list].sort((a, b) => {
                const ta = a.last_sent_at ? new Date(a.last_sent_at).getTime() : 0;
                const tb = b.last_sent_at ? new Date(b.last_sent_at).getTime() : 0;
                return tb - ta;
            });
        }

        return list;
    }, [templates, activeSubTab, statusFilter, searchQuery]);

    const sentTemplatesCount = useMemo(
        () => templates.filter((item) => (item.sent_count ?? 0) > 0).length,
        [templates],
    );

    const handleQuickToggle = (template, channel, nextEnabled) => {
        const key = `${template.id}-${channel}`;
        setTogglingKey(key);

        router.patch(
            `/admin/messages/${template.id}/toggle`,
            { channel, enabled: nextEnabled },
            {
                preserveScroll: true,
                onFinish: () => setTogglingKey(null),
            },
        );
    };

    const openCreateModal = () => {
        createForm.clearErrors();
        createForm.reset();
        setCreateTab('whatsapp');
        setCreateModalOpen(true);
    };

    const closeCreateModal = () => {
        if (createForm.processing) {
            return;
        }
        setCreateModalOpen(false);
    };

    const handleCreateSubmit = (e) => {
        e.preventDefault();
        createForm.post('/admin/messages', {
            preserveScroll: true,
            onSuccess: () => {
                setCreateModalOpen(false);
                createForm.reset();
            },
        });
    };

    const handleDeleteTemplate = (template) => {
        if (!window.confirm(`Hapus template "${template.name}" (${template.key})?`)) {
            return;
        }

        router.delete(`/admin/messages/${template.id}`, {
            preserveScroll: true,
        });
    };

    const openEditorModal = (template) => {
        setEditingTemplate(template);
        setModalTab('whatsapp');
        editForm.clearErrors();
        editForm.setData({
            wa_enabled: Boolean(template.wa_enabled),
            wa_template: template.wa_template ?? '',
            email_enabled: Boolean(template.email_enabled),
            email_subject: template.email_subject ?? '',
            email_template: template.email_template ?? '',
        });
        testForm.clearErrors();
        testForm.setData({
            channel: template.wa_enabled ? 'whatsapp' : 'email',
            target: '',
        });
    };

    const closeEditorModal = () => {
        if (editForm.processing || testForm.processing) {
            return;
        }
        setEditingTemplate(null);
    };

    const insertAtCursor = (form, ref, field, variableKey) => {
        const token = `{${variableKey}}`;
        const textarea = ref.current;
        const currentValue = form.data[field] ?? '';

        if (!textarea || typeof textarea.selectionStart !== 'number') {
            form.setData(field, `${currentValue}${token}`);
            return;
        }

        const start = textarea.selectionStart;
        const end = textarea.selectionEnd ?? start;
        const nextValue = currentValue.slice(0, start) + token + currentValue.slice(end);
        form.setData(field, nextValue);

        window.requestAnimationFrame(() => {
            textarea.focus();
            const pos = start + token.length;
            textarea.setSelectionRange(pos, pos);
        });
    };

    const handleSaveTemplate = (e) => {
        e.preventDefault();
        if (!editingTemplate) {
            return;
        }

        editForm.put(`/admin/messages/${editingTemplate.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setEditingTemplate(null);
            },
        });
    };

    const handleSendTest = (e) => {
        e.preventDefault();
        if (!editingTemplate) {
            return;
        }

        testForm.post(`/admin/messages/${editingTemplate.id}/test`, {
            preserveScroll: true,
        });
    };

    const currentVariables = editingTemplate?.available_variables ?? [];
    const previewWaText = renderWithSamples(editForm.data.wa_template, currentVariables);
    const previewEmailSubject = renderWithSamples(editForm.data.email_subject, currentVariables);
    const previewEmailBody = renderWithSamples(editForm.data.email_template, currentVariables);

    const createPreviewWa = renderWithSamples(createForm.data.wa_template, DEFAULT_CREATE_VARIABLES);
    const createPreviewSubject = renderWithSamples(createForm.data.email_subject, DEFAULT_CREATE_VARIABLES);
    const createPreviewBody = renderWithSamples(createForm.data.email_template, DEFAULT_CREATE_VARIABLES);

    return (
        <AdminLayout title="Messages">
            <Head title="Messages — KALDA Studio" />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="max-w-2xl text-sm text-muted">
                        Kelola template pesan WhatsApp (Fonnte) dan Email (SMTP) untuk setiap event transaksi maupun autentikasi di KALDA Studio
                    </p>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="btn-primary cursor-pointer"
                    >
                        <Plus className="h-4 w-4" strokeWidth={1.8} />
                        <span>Buat Template Pesan</span>
                    </button>
                </div>

                {/* 4 Kartu Statistik Ringkas */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="surface-card p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-muted">Total Pemicu Event</span>
                            <Bell className="h-4 w-4 text-muted" strokeWidth={1.7} />
                        </div>
                        <p className="mt-3 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.03em] text-ink">
                            {stats?.total_events ?? templates.length}
                        </p>
                    </div>

                    <div className="surface-card p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-muted">Saluran WhatsApp Aktif</span>
                            <MessageSquare className="h-4 w-4 text-olive" strokeWidth={1.7} />
                        </div>
                        <p className="mt-3 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.03em] text-ink">
                            {stats?.wa_active ?? 0}
                        </p>
                    </div>

                    <div className="surface-card p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-muted">Saluran Email Aktif</span>
                            <Mail className="h-4 w-4 text-slate" strokeWidth={1.7} />
                        </div>
                        <p className="mt-3 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.03em] text-ink">
                            {stats?.email_active ?? 0}
                        </p>
                    </div>

                    <div className="surface-card p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-muted">Nonaktif Penuh</span>
                            <BellOff className="h-4 w-4 text-terracotta" strokeWidth={1.7} />
                        </div>
                        <p className="mt-3 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.03em] text-ink">
                            {stats?.fully_disabled ?? 0}
                        </p>
                    </div>
                </div>

                {/* Sub-Tab: Semua Template vs Riwayat Terkirim */}
                <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
                    <button
                        type="button"
                        onClick={() => setActiveSubTab('all')}
                        className={`cursor-pointer rounded-md px-4 py-2 text-xs font-medium transition-colors ${
                            activeSubTab === 'all'
                                ? 'bg-ink text-white'
                                : 'border border-line-strong bg-surface text-muted hover:text-ink'
                        }`}
                    >
                        Semua Template ({templates.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveSubTab('history')}
                        className={`cursor-pointer rounded-md px-4 py-2 text-xs font-medium transition-colors ${
                            activeSubTab === 'history'
                                ? 'bg-ink text-white'
                                : 'border border-line-strong bg-surface text-muted hover:text-ink'
                        }`}
                    >
                        Riwayat Terkirim ({sentTemplatesCount})
                    </button>
                </div>

                {/* Filter & Pencarian */}
                <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
                    <select
                        aria-label="Filter status saluran"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="rounded-md border border-line-strong bg-surface px-3 py-2 text-xs font-medium text-ink focus:border-ink focus:outline-none"
                    >
                        <option value="all">Semua Saluran</option>
                        <option value="dual">Dual-Channel</option>
                        <option value="whatsapp">Hanya WhatsApp</option>
                        <option value="email">Hanya Email</option>
                        <option value="disabled">Nonaktif</option>
                    </select>

                    <div className="relative w-full max-w-xs">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari event notifikasi..."
                            className="w-full rounded-md border border-line-strong bg-surface py-2 pl-8 pr-3 text-xs text-ink placeholder:text-[#A3A19A] focus:border-ink focus:outline-none"
                        />
                    </div>
                </div>

                {/* Tabel Daftar Event */}
                <div className="surface-card overflow-hidden">
                    {templates.length === 0 ? (
                        <div className="px-6 py-14 text-center text-sm text-muted">
                            Belum ada template pesan. Klik &apos;+ Buat Template Pesan&apos; untuk menambahkan.
                        </div>
                    ) : filteredTemplates.length === 0 ? (
                        <div className="px-6 py-12 text-center text-sm text-muted">
                            Tidak ada event notifikasi yang sesuai filter.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-xs">
                                <thead>
                                    <tr className="border-b border-line bg-subtle/60 text-[11px] font-medium uppercase tracking-wider text-muted">
                                        <th className="px-4 py-3">NO</th>
                                        <th className="px-4 py-3">EVENT</th>
                                        <th className="px-4 py-3">WHATSAPP</th>
                                        <th className="px-4 py-3">EMAIL</th>
                                        <th className="px-4 py-3">STATUS SALURAN</th>
                                        <th className="px-4 py-3 text-right">AKSI</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                    {filteredTemplates.map((template, idx) => {
                                        const Icon = EVENT_ICONS[template.icon] ?? Bell;
                                        const statusMeta =
                                            CHANNEL_STATUS_META[template.channel_status] ?? CHANNEL_STATUS_META.disabled;

                                        return (
                                            <tr key={template.id} className="hover:bg-subtle/35">
                                                <td className="px-4 py-3.5 font-mono text-muted">
                                                    {String(idx + 1).padStart(2, '0')}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-start gap-3">
                                                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-subtle text-ink">
                                                            <Icon className="h-4 w-4" strokeWidth={1.7} />
                                                        </span>
                                                        <div>
                                                            <p className="font-semibold text-ink">{template.name}</p>
                                                            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                                                                {template.description}
                                                            </p>
                                                            <p className="mt-1 text-[11px] text-muted">
                                                                {(template.sent_count ?? 0) > 0 && template.last_sent_at
                                                                    ? `Terakhir dikirim: ${formatLastSent(template.last_sent_at)} • Total: ${template.sent_count} terkirim`
                                                                    : `Belum pernah dikirim • Total: ${template.sent_count ?? 0} terkirim`}
                                                            </p>
                                                            <span className="mt-1 inline-block font-mono text-[10px] text-muted">
                                                                {template.key}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-2">
                                                        <ToggleSwitch
                                                            checked={template.wa_enabled}
                                                            disabled={togglingKey === `${template.id}-whatsapp`}
                                                            label={`Toggle WhatsApp untuk ${template.name}`}
                                                            onChange={(next) =>
                                                                handleQuickToggle(template, 'whatsapp', next)
                                                            }
                                                        />
                                                        <span
                                                            className={`badge ${
                                                                template.wa_enabled
                                                                    ? 'bg-olive-soft text-olive'
                                                                    : 'bg-subtle text-muted'
                                                            }`}
                                                        >
                                                            {template.wa_enabled ? 'Aktif' : 'Nonaktif'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-2">
                                                        <ToggleSwitch
                                                            checked={template.email_enabled}
                                                            disabled={togglingKey === `${template.id}-email`}
                                                            label={`Toggle Email untuk ${template.name}`}
                                                            onChange={(next) =>
                                                                handleQuickToggle(template, 'email', next)
                                                            }
                                                        />
                                                        <span
                                                            className={`badge ${
                                                                template.email_enabled
                                                                    ? 'bg-olive-soft text-olive'
                                                                    : 'bg-subtle text-muted'
                                                            }`}
                                                        >
                                                            {template.email_enabled ? 'Aktif' : 'Nonaktif'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span className={`badge ${statusMeta.tone}`}>{statusMeta.label}</span>
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3.5 text-right">
                                                    <div className="inline-flex items-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditorModal(template)}
                                                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white"
                                                        >
                                                            <SlidersHorizontal className="h-3.5 w-3.5" />
                                                            <span>Atur Pesan</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteTemplate(template)}
                                                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-terracotta transition-colors hover:border-terracotta hover:bg-terracotta-soft"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                            <span>Hapus</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* MODAL BUAT TEMPLATE PESAN */}
            <AdminModal
                open={createModalOpen}
                onClose={closeCreateModal}
                title="Buat Template Pesan Baru"
                busy={createForm.processing}
                maxWidth="max-w-5xl"
            >
                <form onSubmit={handleCreateSubmit} className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="create_name" className="field-label">
                                Nama Event
                            </label>
                            <input
                                id="create_name"
                                type="text"
                                required
                                value={createForm.data.name}
                                onChange={(e) => createForm.setData('name', e.target.value)}
                                placeholder="Aktivasi Pendaftaran dengan OTP"
                                className="field-input"
                            />
                            {createForm.errors.name && <p className="field-error">{createForm.errors.name}</p>}
                        </div>

                        <div>
                            <label htmlFor="create_key" className="field-label">
                                Key Event (huruf kecil &amp; garis bawah)
                            </label>
                            <input
                                id="create_key"
                                type="text"
                                required
                                value={createForm.data.key}
                                onChange={(e) => createForm.setData('key', e.target.value)}
                                placeholder="register_otp"
                                className="field-input font-mono text-xs"
                            />
                            <div className="mt-1.5 flex flex-wrap gap-1">
                                {CREATE_KEY_PRESETS.map((preset) => (
                                    <button
                                        key={preset.key}
                                        type="button"
                                        onClick={() => createForm.setData('key', preset.key)}
                                        className="cursor-pointer rounded border border-line-strong bg-subtle/60 px-2 py-0.5 font-mono text-[10px] text-muted hover:border-ink hover:text-ink"
                                    >
                                        {preset.label}
                                    </button>
                                ))}
                            </div>
                            {createForm.errors.key && <p className="field-error">{createForm.errors.key}</p>}
                        </div>
                    </div>

                    <div>
                        <label htmlFor="create_description" className="field-label">
                            Deskripsi Singkat Pemicu
                        </label>
                        <input
                            id="create_description"
                            type="text"
                            required
                            value={createForm.data.description}
                            onChange={(e) => createForm.setData('description', e.target.value)}
                            placeholder="Dikirim saat pelanggan baru mendaftar akun."
                            className="field-input"
                        />
                        {createForm.errors.description && (
                            <p className="field-error">{createForm.errors.description}</p>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
                        <button
                            type="button"
                            onClick={() => setCreateTab('whatsapp')}
                            className={`inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                                createTab === 'whatsapp'
                                    ? 'bg-ink text-white'
                                    : 'border border-line-strong bg-surface text-muted hover:text-ink'
                            }`}
                        >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>Pesan WhatsApp</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setCreateTab('email')}
                            className={`inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                                createTab === 'email'
                                    ? 'bg-ink text-white'
                                    : 'border border-line-strong bg-surface text-muted hover:text-ink'
                            }`}
                        >
                            <Mail className="h-3.5 w-3.5" />
                            <span>Pesan Email</span>
                        </button>
                    </div>

                    {createTab === 'whatsapp' && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between rounded-lg border border-line bg-subtle/60 px-4 py-3">
                                <span className="text-xs font-semibold text-ink">
                                    Kirim Notifikasi via WhatsApp
                                </span>
                                <ToggleSwitch
                                    checked={createForm.data.wa_enabled}
                                    label="Aktifkan WhatsApp"
                                    onChange={(val) => createForm.setData('wa_enabled', val)}
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                                <div className="space-y-3 lg:col-span-7">
                                    <div>
                                        <label htmlFor="create_wa_template" className="field-label">
                                            Template Teks WhatsApp
                                        </label>
                                        <textarea
                                            id="create_wa_template"
                                            ref={createWaRef}
                                            rows={7}
                                            required
                                            value={createForm.data.wa_template}
                                            onChange={(e) => createForm.setData('wa_template', e.target.value)}
                                            placeholder="Halo *{name}*, kode OTP Anda adalah *{otp}*."
                                            className="field-input font-mono text-xs leading-relaxed"
                                        />
                                        {createForm.errors.wa_template && (
                                            <p className="field-error">{createForm.errors.wa_template}</p>
                                        )}
                                    </div>

                                    <div className="rounded-lg border border-line bg-subtle/50 p-3">
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                                            Variabel Tersedia (Klik untuk Menempelkan)
                                        </p>
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                            {DEFAULT_CREATE_VARIABLES.map((v) => (
                                                <button
                                                    key={v.key}
                                                    type="button"
                                                    onClick={() =>
                                                        insertAtCursor(createForm, createWaRef, 'wa_template', v.key)
                                                    }
                                                    className="cursor-pointer rounded border border-line-strong bg-surface px-2.5 py-1 font-mono text-[11px] text-ink hover:border-ink hover:bg-ink hover:text-white"
                                                >
                                                    {`{${v.key}}`}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="lg:col-span-5">
                                    <p className="mb-1.5 text-[13px] font-medium text-muted">Live Preview WhatsApp</p>
                                    <div className="overflow-hidden rounded-xl border border-line-strong shadow-sm">
                                        <div className="flex items-center gap-2.5 bg-[#075E54] px-4 py-2.5 text-white">
                                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
                                                K
                                            </span>
                                            <div>
                                                <p className="text-xs font-semibold leading-tight">KALDA Notifier</p>
                                                <p className="text-[10px] text-white/75">Business Account</p>
                                            </div>
                                        </div>
                                        <div className="min-h-[210px] bg-[#ECE5DD] p-4">
                                            <div className="max-w-[92%] rounded-lg rounded-tl-none bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#111B21] shadow-xs">
                                                {(createPreviewWa || 'Pratinjau pesan WhatsApp...').split('\n').map((line, idx) => (
                                                    <p key={idx} className={line === '' ? 'h-2.5' : 'break-words'}>
                                                        {formatWhatsAppInline(line)}
                                                    </p>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {createTab === 'email' && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between rounded-lg border border-line bg-subtle/60 px-4 py-3">
                                <span className="text-xs font-semibold text-ink">Kirim Notifikasi via Email</span>
                                <ToggleSwitch
                                    checked={createForm.data.email_enabled}
                                    label="Aktifkan Email"
                                    onChange={(val) => createForm.setData('email_enabled', val)}
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                                <div className="space-y-3 lg:col-span-7">
                                    <div>
                                        <label htmlFor="create_email_subject" className="field-label">
                                            Subjek Email
                                        </label>
                                        <input
                                            id="create_email_subject"
                                            type="text"
                                            required
                                            value={createForm.data.email_subject}
                                            onChange={(e) => createForm.setData('email_subject', e.target.value)}
                                            placeholder="KALDA — Notifikasi Resmi"
                                            className="field-input"
                                        />
                                        {createForm.errors.email_subject && (
                                            <p className="field-error">{createForm.errors.email_subject}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label htmlFor="create_email_template" className="field-label">
                                            Isi Pesan Email
                                        </label>
                                        <textarea
                                            id="create_email_template"
                                            ref={createEmailRef}
                                            rows={6}
                                            required
                                            value={createForm.data.email_template}
                                            onChange={(e) => createForm.setData('email_template', e.target.value)}
                                            placeholder="Halo {name}, ..."
                                            className="field-input font-mono text-xs leading-relaxed"
                                        />
                                        {createForm.errors.email_template && (
                                            <p className="field-error">{createForm.errors.email_template}</p>
                                        )}
                                    </div>

                                    <div className="rounded-lg border border-line bg-subtle/50 p-3">
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                                            Variabel Tersedia (Klik untuk Menempelkan)
                                        </p>
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                            {DEFAULT_CREATE_VARIABLES.map((v) => (
                                                <button
                                                    key={v.key}
                                                    type="button"
                                                    onClick={() =>
                                                        insertAtCursor(createForm, createEmailRef, 'email_template', v.key)
                                                    }
                                                    className="cursor-pointer rounded border border-line-strong bg-surface px-2.5 py-1 font-mono text-[11px] text-ink hover:border-ink hover:bg-ink hover:text-white"
                                                >
                                                    {`{${v.key}}`}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="lg:col-span-5">
                                    <p className="mb-1.5 text-[13px] font-medium text-muted">
                                        Live Preview Email KALDA Studio
                                    </p>
                                    <div className="overflow-hidden rounded-xl border border-line-strong bg-[#F5F5F4] p-4">
                                        <div className="mb-2.5 rounded-md border border-line bg-white px-3 py-2 text-[11px]">
                                            <span className="text-muted">Subjek: </span>
                                            <span className="font-semibold text-ink">
                                                {createPreviewSubject || 'Subjek Email'}
                                            </span>
                                        </div>
                                        <div className="border border-[#DCD9D2] bg-white">
                                            <div className="border-b border-[#E5E5E5] px-5 py-3">
                                                <p className="font-[family-name:var(--font-display)] text-base font-bold uppercase tracking-[0.18em] text-[#111111]">
                                                    KALDA
                                                </p>
                                            </div>
                                            <div className="whitespace-pre-wrap px-5 py-4 text-xs leading-relaxed text-[#111111]">
                                                {createPreviewBody || 'Pratinjau isi email...'}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
                        <button
                            type="button"
                            onClick={closeCreateModal}
                            disabled={createForm.processing}
                            className="btn-secondary cursor-pointer"
                        >
                            Batal
                        </button>
                        <button type="submit" disabled={createForm.processing} className="btn-primary cursor-pointer">
                            {createForm.processing ? 'Menyimpan...' : 'Simpan Template'}
                        </button>
                    </div>
                </form>
            </AdminModal>

            {/* MODAL EDITOR TEMPLATE */}
            <AdminModal
                open={Boolean(editingTemplate)}
                onClose={closeEditorModal}
                title={editingTemplate ? `Atur Template: ${editingTemplate.name}` : 'Atur Template'}
                busy={editForm.processing || testForm.processing}
                maxWidth="max-w-5xl"
            >
                {editingTemplate && (
                    <div className="space-y-5">
                        {/* 3 Tab Modal */}
                        <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
                            <button
                                type="button"
                                onClick={() => setModalTab('whatsapp')}
                                className={`inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                                    modalTab === 'whatsapp'
                                        ? 'bg-ink text-white'
                                        : 'border border-line-strong bg-surface text-muted hover:text-ink'
                                }`}
                            >
                                <MessageSquare className="h-3.5 w-3.5" />
                                <span>Pesan WhatsApp</span>
                                <span
                                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                        editForm.data.wa_enabled
                                            ? 'bg-olive text-white'
                                            : 'bg-subtle text-muted'
                                    }`}
                                >
                                    {editForm.data.wa_enabled ? 'Aktif' : 'Nonaktif'}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setModalTab('email')}
                                className={`inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                                    modalTab === 'email'
                                        ? 'bg-ink text-white'
                                        : 'border border-line-strong bg-surface text-muted hover:text-ink'
                                }`}
                            >
                                <Mail className="h-3.5 w-3.5" />
                                <span>Pesan Email</span>
                                <span
                                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                        editForm.data.email_enabled
                                            ? 'bg-olive text-white'
                                            : 'bg-subtle text-muted'
                                    }`}
                                >
                                    {editForm.data.email_enabled ? 'Aktif' : 'Nonaktif'}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setModalTab('test')}
                                className={`inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                                    modalTab === 'test'
                                        ? 'bg-ink text-white'
                                        : 'border border-line-strong bg-surface text-muted hover:text-ink'
                                }`}
                            >
                                <Send className="h-3.5 w-3.5" />
                                <span>Uji Coba Kirim</span>
                            </button>
                        </div>

                        {/* TAB 1: PESAN WHATSAPP */}
                        {modalTab === 'whatsapp' && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between rounded-lg border border-line bg-subtle/60 px-4 py-3">
                                    <div>
                                        <p className="text-xs font-semibold text-ink">
                                            Kirim Notifikasi via WhatsApp
                                        </p>
                                        <p className="text-[11px] text-muted">
                                            Aktifkan untuk mengirim pesan otomatis melalui gateway Fonnte.
                                        </p>
                                    </div>
                                    <ToggleSwitch
                                        checked={editForm.data.wa_enabled}
                                        label="Kirim Notifikasi via WhatsApp"
                                        onChange={(val) => editForm.setData('wa_enabled', val)}
                                    />
                                </div>

                                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                                    <div className="space-y-3 lg:col-span-7">
                                        <div>
                                            <label htmlFor="wa_template" className="field-label">
                                                Template Teks WhatsApp (mendukung *tebal* dan _miring_)
                                            </label>
                                            <textarea
                                                id="wa_template"
                                                ref={waTextareaRef}
                                                rows={8}
                                                value={editForm.data.wa_template}
                                                onChange={(e) => editForm.setData('wa_template', e.target.value)}
                                                className="field-input font-mono text-xs leading-relaxed"
                                            />
                                            {editForm.errors.wa_template && (
                                                <p className="field-error">{editForm.errors.wa_template}</p>
                                            )}
                                        </div>

                                        <div className="rounded-lg border border-line bg-subtle/50 p-3.5">
                                            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                                                Variabel Tersedia (Klik untuk Menempelkan)
                                            </p>
                                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                                                {currentVariables.map((v) => (
                                                    <button
                                                        key={v.key}
                                                        type="button"
                                                        onClick={() =>
                                                            insertAtCursor(editForm, waTextareaRef, 'wa_template', v.key)
                                                        }
                                                        title={v.label}
                                                        className="cursor-pointer rounded border border-line-strong bg-surface px-2.5 py-1 font-mono text-[11px] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white"
                                                    >
                                                        {`{${v.key}}`}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Live Preview Bubble Chat WhatsApp */}
                                    <div className="lg:col-span-5">
                                        <p className="mb-1.5 text-[13px] font-medium text-muted">
                                            Live Preview WhatsApp
                                        </p>
                                        <div className="overflow-hidden rounded-xl border border-line-strong shadow-sm">
                                            <div className="flex items-center gap-2.5 bg-[#075E54] px-4 py-2.5 text-white">
                                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
                                                    K
                                                </span>
                                                <div>
                                                    <p className="text-xs font-semibold leading-tight">KALDA Notifier</p>
                                                    <p className="text-[10px] text-white/75">Business Account</p>
                                                </div>
                                            </div>
                                            <div className="min-h-[240px] bg-[#ECE5DD] p-4">
                                                <div className="max-w-[92%] rounded-lg rounded-tl-none bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#111B21] shadow-xs">
                                                    {previewWaText.split('\n').map((line, lineIdx) => (
                                                        <p key={lineIdx} className={line === '' ? 'h-2.5' : 'break-words'}>
                                                            {formatWhatsAppInline(line)}
                                                        </p>
                                                    ))}
                                                    <p className="mt-1.5 text-right text-[10px] text-[#667781]">
                                                        14:30 ✓✓
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* TAB 2: PESAN EMAIL */}
                        {modalTab === 'email' && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between rounded-lg border border-line bg-subtle/60 px-4 py-3">
                                    <div>
                                        <p className="text-xs font-semibold text-ink">
                                            Kirim Notifikasi via Email
                                        </p>
                                        <p className="text-[11px] text-muted">
                                            Aktifkan untuk mengirim email melalui konfigurasi SMTP aktif.
                                        </p>
                                    </div>
                                    <ToggleSwitch
                                        checked={editForm.data.email_enabled}
                                        label="Kirim Notifikasi via Email"
                                        onChange={(val) => editForm.setData('email_enabled', val)}
                                    />
                                </div>

                                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                                    <div className="space-y-3 lg:col-span-7">
                                        <div>
                                            <label htmlFor="email_subject" className="field-label">
                                                Subjek Email
                                            </label>
                                            <input
                                                id="email_subject"
                                                type="text"
                                                value={editForm.data.email_subject}
                                                onChange={(e) => editForm.setData('email_subject', e.target.value)}
                                                className="field-input"
                                            />
                                            {editForm.errors.email_subject && (
                                                <p className="field-error">{editForm.errors.email_subject}</p>
                                            )}
                                        </div>

                                        <div>
                                            <label htmlFor="email_template" className="field-label">
                                                Isi Pesan Email
                                            </label>
                                            <textarea
                                                id="email_template"
                                                ref={emailTextareaRef}
                                                rows={7}
                                                value={editForm.data.email_template}
                                                onChange={(e) => editForm.setData('email_template', e.target.value)}
                                                className="field-input font-mono text-xs leading-relaxed"
                                            />
                                            {editForm.errors.email_template && (
                                                <p className="field-error">{editForm.errors.email_template}</p>
                                            )}
                                        </div>

                                        <div className="rounded-lg border border-line bg-subtle/50 p-3.5">
                                            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                                                Variabel Tersedia (Klik untuk Menempelkan)
                                            </p>
                                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                                                {currentVariables.map((v) => (
                                                    <button
                                                        key={v.key}
                                                        type="button"
                                                        onClick={() =>
                                                            insertAtCursor(editForm, emailTextareaRef, 'email_template', v.key)
                                                        }
                                                        title={v.label}
                                                        className="cursor-pointer rounded border border-line-strong bg-surface px-2.5 py-1 font-mono text-[11px] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white"
                                                    >
                                                        {`{${v.key}}`}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Live Preview Kartu Email KALDA Studio */}
                                    <div className="lg:col-span-5">
                                        <p className="mb-1.5 text-[13px] font-medium text-muted">
                                            Live Preview Email KALDA Studio
                                        </p>
                                        <div className="overflow-hidden rounded-xl border border-line-strong bg-[#F5F5F4] p-4">
                                            <div className="mb-2.5 rounded-md border border-line bg-white px-3 py-2 text-[11px]">
                                                <span className="text-muted">Subjek: </span>
                                                <span className="font-semibold text-ink">{previewEmailSubject}</span>
                                            </div>
                                            <div className="border border-[#DCD9D2] bg-white">
                                                <div className="border-b border-[#E5E5E5] px-5 py-4">
                                                    <p className="font-[family-name:var(--font-display)] text-base font-bold uppercase tracking-[0.18em] text-[#111111]">
                                                        KALDA
                                                    </p>
                                                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#7A7873]">
                                                        Jakarta Studio Archive
                                                    </p>
                                                </div>
                                                <div className="whitespace-pre-wrap px-5 py-4 text-xs leading-relaxed text-[#111111]">
                                                    {previewEmailBody}
                                                </div>
                                                <div className="border-t border-[#E5E5E5] bg-[#FAF9F6] px-5 py-3 text-[10px] text-[#8C8982]">
                                                    Pesan resmi dari KALDA Studio.
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* TAB 3: UJI COBA KIRIM */}
                        {modalTab === 'test' && (
                            <form onSubmit={handleSendTest} className="space-y-4">
                                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                                    <div className="space-y-4 lg:col-span-6">
                                        <div>
                                            <label className="field-label">Saluran Uji Coba</label>
                                            <div className="grid grid-cols-2 gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => testForm.setData('channel', 'whatsapp')}
                                                    className={`cursor-pointer rounded-md border px-3 py-2 text-xs font-semibold uppercase tracking-wider ${
                                                        testForm.data.channel === 'whatsapp'
                                                            ? 'border-ink bg-ink text-white'
                                                            : 'border-line-strong bg-surface text-muted'
                                                    }`}
                                                >
                                                    WhatsApp (Fonnte)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => testForm.setData('channel', 'email')}
                                                    className={`cursor-pointer rounded-md border px-3 py-2 text-xs font-semibold uppercase tracking-wider ${
                                                        testForm.data.channel === 'email'
                                                            ? 'border-ink bg-ink text-white'
                                                            : 'border-line-strong bg-surface text-muted'
                                                    }`}
                                                >
                                                    Email (SMTP)
                                                </button>
                                            </div>
                                        </div>

                                        <div>
                                            <label htmlFor="test-target" className="field-label">
                                                {testForm.data.channel === 'whatsapp'
                                                    ? 'Nomor WhatsApp Tujuan'
                                                    : 'Alamat Email Tujuan'}
                                            </label>
                                            <input
                                                id="test-target"
                                                type="text"
                                                required
                                                value={testForm.data.target}
                                                onChange={(e) => testForm.setData('target', e.target.value)}
                                                placeholder={
                                                    testForm.data.channel === 'whatsapp'
                                                        ? '083171715438'
                                                        : 'tester@kalda.id'
                                                }
                                                className="field-input"
                                            />
                                            {testForm.errors.target && (
                                                <p className="field-error">{testForm.errors.target}</p>
                                            )}
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={testForm.processing}
                                            className="btn-primary cursor-pointer"
                                        >
                                            <Send className="h-4 w-4" />
                                            <span>
                                                {testForm.processing ? 'Mengirim Uji Coba...' : 'Kirim Uji Coba Sekarang'}
                                            </span>
                                        </button>
                                    </div>

                                    <div className="rounded-lg border border-line bg-subtle/50 p-4 lg:col-span-6">
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                                            Preview Data Sampel ({testForm.data.channel === 'whatsapp' ? 'WhatsApp' : 'Email'})
                                        </p>
                                        {testForm.data.channel === 'email' && (
                                            <p className="mt-2 text-xs font-semibold text-ink">
                                                [TEST] {previewEmailSubject}
                                            </p>
                                        )}
                                        <div className="mt-2 whitespace-pre-wrap rounded-md border border-line bg-surface p-3 text-xs leading-relaxed text-ink">
                                            {testForm.data.channel === 'whatsapp' ? previewWaText : previewEmailBody}
                                        </div>
                                    </div>
                                </div>
                            </form>
                        )}

                        {/* Footer Modal */}
                        <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
                            <button
                                type="button"
                                onClick={closeEditorModal}
                                disabled={editForm.processing || testForm.processing}
                                className="btn-secondary cursor-pointer"
                            >
                                Tutup
                            </button>
                            {modalTab !== 'test' && (
                                <button
                                    type="button"
                                    disabled={editForm.processing}
                                    onClick={handleSaveTemplate}
                                    className="btn-primary cursor-pointer"
                                >
                                    {editForm.processing ? 'Menyimpan...' : 'Simpan Pengaturan'}
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </AdminModal>
        </AdminLayout>
    );
}
