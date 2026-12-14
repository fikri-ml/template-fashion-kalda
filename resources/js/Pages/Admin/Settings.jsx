import { Head, useForm } from '@inertiajs/react';
import { CreditCard, FolderOpen, Mail, MessageCircle, Plus, Settings2, Trash2, Truck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import EmailConfigurationCard from '../../Components/EmailConfigurationCard';
import MediaPickerModal from '../../Components/MediaPickerModal';
import MidtransConfigurationCard from '../../Components/MidtransConfigurationCard';
import ShippingConfigurationCard from '../../Components/ShippingConfigurationCard';
import WhatsAppGatewayCard from '../../Components/WhatsAppGatewayCard';
import AdminLayout from '../../Layouts/AdminLayout';

const TABS = [
    { id: 'site', label: 'Site Setting', icon: Settings2 },
    { id: 'whatsapp', label: 'Whatsapp', icon: MessageCircle },
    { id: 'email', label: 'Email', icon: Mail },
    { id: 'midtrans', label: 'Payment / Midtrans', icon: CreditCard },
    { id: 'shipping', label: 'Shipping / Ongkir', icon: Truck },
];

const TAB_IDS = TABS.map((tab) => tab.id);

function resolveTab(value) {
    return TAB_IDS.includes(value) ? value : 'site';
}

export default function Settings({
    tab = 'site',
    settings = {},
    mailSettings = {},
    whatsAppSettings = {},
    midtransSettings = {},
    rajaOngkirSettings = {},
    availableCouriers = [],
    shippingOptions = [],
    paymentOptions = [],
}) {
    const [activeTab, setActiveTab] = useState(() => resolveTab(tab));

    const { data, setData, put, processing, errors } = useForm({
        brand_logo: settings['brand_logo'] ?? '',
        brand_logo_file: null,
        brand: {
            name: settings['brand.name'] ?? 'KALDA',
            tagline: settings['brand.tagline'] ?? '',
            about_title: settings['brand.about_title'] ?? 'About',
            about_eyebrow: settings['brand.about_eyebrow'] ?? '',
            about_heading: settings['brand.about_heading'] ?? settings['brand.about_title'] ?? '',
            about_body: settings['brand.about_body'] ?? '',
            about_secondary_body: settings['brand.about_secondary_body'] ?? '',
            about_bullets: settings['brand.about_bullets'] ?? [],
            location_label: settings['brand.location_label'] ?? '',
            copyright_text: settings['brand.copyright_text'] ?? '',
        },
        editorial: {
            lookbook_eyebrow: settings['editorial.lookbook_eyebrow'] ?? '',
            lookbook_title: settings['editorial.lookbook_title'] ?? 'Lookbook',
            sneaker_eyebrow: settings['editorial.sneaker_eyebrow'] ?? '',
            sneaker_title: settings['editorial.sneaker_title'] ?? 'Sneakers',
            faq_eyebrow: settings['editorial.faq_eyebrow'] ?? '',
            faq_title: settings['editorial.faq_title'] ?? 'FAQ',
            faq_subtitle: settings['editorial.faq_subtitle'] ?? '',
        },
        contact: {
            whatsapp_number: settings['contact.whatsapp_number'] ?? '',
            whatsapp_display: settings['contact.whatsapp_display'] ?? '',
            whatsapp_default_message: settings['contact.whatsapp_default_message'] ?? '',
            email: settings['contact.email'] ?? '',
            hours: settings['contact.hours'] ?? '',
            appointment_note: settings['contact.appointment_note'] ?? '',
            social_links: settings['contact.social_links'] ?? [],
        },
        seo: {
            meta_title: settings['seo.meta_title'] ?? '',
            meta_description: settings['seo.meta_description'] ?? '',
        },
        shipping_options: shippingOptions.length > 0 ? shippingOptions : [
            { code: 'regular', label: 'Regular Delivery (2–4 days)', cost_idr: 15000, is_active: true, sort_order: 1 },
        ],
        payment_options: paymentOptions.length > 0 ? paymentOptions : [
            { code: 'va_bca', label: 'BCA Virtual Account', hint: 'Simulated VA transfer', is_active: true, sort_order: 1 },
        ],
    });

    const updateGroup = (group, field, value) => {
        setData(group, {
            ...data[group],
            [field]: value,
        });
    };

    const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
    const [logoPreviewUrl, setLogoPreviewUrl] = useState('');
    const logoInputRef = useRef(null);

    useEffect(() => {
        setActiveTab(resolveTab(tab));
    }, [tab]);

    useEffect(() => {
        const syncFromUrl = () => {
            const value = new URLSearchParams(window.location.search).get('tab');
            setActiveTab(resolveTab(value));
        };

        window.addEventListener('popstate', syncFromUrl);

        return () => window.removeEventListener('popstate', syncFromUrl);
    }, []);

    const switchTab = (nextTab) => {
        const next = resolveTab(nextTab);
        setActiveTab(next);

        const url = new URL(window.location.href);
        url.searchParams.set('tab', next);
        window.history.pushState({ tab: next }, '', url.toString());
    };

    useEffect(() => {
        const file = data.brand_logo_file;

        if (!(file instanceof File)) {
            setLogoPreviewUrl('');

            return undefined;
        }

        const objectUrl = URL.createObjectURL(file);
        setLogoPreviewUrl(objectUrl);

        return () => URL.revokeObjectURL(objectUrl);
    }, [data.brand_logo_file]);

    const logoPreviewSrc = logoPreviewUrl || data.brand_logo;
    const brandInitial = (data.brand.name || 'K').trim().charAt(0).toUpperCase() || 'K';

    const handleSelectLogoAsset = (asset) => {
        setData('brand_logo', asset.path);
        setData('brand_logo_file', null);

        if (logoInputRef.current) {
            logoInputRef.current.value = '';
        }
    };

    const handleRemoveLogo = () => {
        setData('brand_logo', '');
        setData('brand_logo_file', null);

        if (logoInputRef.current) {
            logoInputRef.current.value = '';
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        put('/admin/settings', {
            preserveScroll: true,
            forceFormData: data.brand_logo_file instanceof File,
            onSuccess: (page) => {
                setData('brand_logo', page?.props?.settings?.brand_logo ?? '');
                setData('brand_logo_file', null);

                if (logoInputRef.current) {
                    logoInputRef.current.value = '';
                }
            },
        });
    };

    const addShippingOption = () => {
        setData('shipping_options', [
            ...data.shipping_options,
            {
                code: '',
                label: '',
                cost_idr: 0,
                is_active: true,
                sort_order: data.shipping_options.length + 1,
            },
        ]);
    };

    const updateShippingOption = (index, field, value) => {
        const next = [...data.shipping_options];
        next[index] = { ...next[index], [field]: value };
        setData('shipping_options', next);
    };

    const removeShippingOption = (index) => {
        if (data.shipping_options.length <= 1) return;
        setData('shipping_options', data.shipping_options.filter((_, idx) => idx !== index));
    };

    const addPaymentOption = () => {
        setData('payment_options', [
            ...data.payment_options,
            {
                code: '',
                label: '',
                hint: '',
                is_active: true,
                sort_order: data.payment_options.length + 1,
            },
        ]);
    };

    const updatePaymentOption = (index, field, value) => {
        const next = [...data.payment_options];
        next[index] = { ...next[index], [field]: value };
        setData('payment_options', next);
    };

    const removePaymentOption = (index) => {
        if (data.payment_options.length <= 1) return;
        setData('payment_options', data.payment_options.filter((_, idx) => idx !== index));
    };

    return (
        <AdminLayout
            title="Site Settings"
            subtitle="Pengaturan identitas brand, gateway WhatsApp Fonnte, dan server email SMTP"
        >
            <Head title="Admin Site Settings" />

            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                <div
                    className="flex flex-wrap items-center gap-2"
                    role="tablist"
                    aria-label="Web settings sections"
                >
                    {TABS.map((tabItem) => {
                        const Icon = tabItem.icon;
                        const active = activeTab === tabItem.id;

                        return (
                            <button
                                key={tabItem.id}
                                type="button"
                                role="tab"
                                id={`settings-tab-${tabItem.id}`}
                                aria-selected={active}
                                aria-controls={`settings-panel-${tabItem.id}`}
                                onClick={() => switchTab(tabItem.id)}
                                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                                    active
                                        ? 'bg-[#111111] text-white shadow-sm'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                }`}
                            >
                                <Icon className="h-4 w-4" strokeWidth={1.8} />
                                {tabItem.label}
                            </button>
                        );
                    })}
                </div>

                <div className="mt-6">
                    <div
                        role="tabpanel"
                        id="settings-panel-site"
                        aria-labelledby="settings-tab-site"
                        className={activeTab === 'site' ? '' : 'hidden'}
                    >
                        <form onSubmit={handleSubmit} className="space-y-6">
                <section className="surface-card p-6">
                    <h2 className="text-base font-semibold text-ink">Brand &amp; Editorial Copy</h2>
                    <p className="mt-1 text-xs text-muted">
                        Controls storefront identity, footer about copy, and section headings.
                    </p>

                    <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <div className="min-w-0">
                            <label className="field-label">Brand name</label>
                            <input
                                type="text"
                                value={data.brand.name}
                                onChange={(e) => updateGroup('brand', 'name', e.target.value)}
                                className="field-input"
                                required
                            />
                            {errors['brand.name'] && <p className="field-error">{errors['brand.name']}</p>}
                        </div>
                        <div className="min-w-0">
                            <label className="field-label">Location label</label>
                            <input
                                type="text"
                                value={data.brand.location_label}
                                onChange={(e) => updateGroup('brand', 'location_label', e.target.value)}
                                className="field-input"
                            />
                        </div>
                        <div className="min-w-0 sm:col-span-2">
                            <label className="field-label">Brand logo</label>
                            <div className="flex flex-wrap items-center gap-4 rounded-md border border-line bg-canvas p-3.5">
                                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-white">
                                    {logoPreviewSrc ? (
                                        <img
                                            src={logoPreviewSrc}
                                            alt="Brand logo preview"
                                            className="h-full w-full object-contain"
                                        />
                                    ) : (
                                        <span className="font-[family-name:var(--font-display)] text-lg font-bold uppercase text-ink">
                                            {brandInitial}
                                        </span>
                                    )}
                                </div>
                                <div className="min-w-0 flex-1 space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <input
                                            ref={logoInputRef}
                                            type="file"
                                            accept="image/png,image/webp,image/svg+xml,image/jpeg"
                                            onChange={(e) => setData('brand_logo_file', e.target.files?.[0] ?? null)}
                                            className="block w-full max-w-xs text-xs text-muted file:mr-3 file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-2 file:text-xs file:font-medium file:text-white hover:file:bg-[#2A2A2F] disabled:opacity-50 sm:w-auto"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setMediaPickerOpen(true)}
                                            className="btn-secondary px-3 py-2 text-xs"
                                        >
                                            <FolderOpen className="h-3.5 w-3.5" />
                                            Media Library
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleRemoveLogo}
                                            disabled={!logoPreviewSrc}
                                            className="btn-secondary px-3 py-2 text-xs disabled:opacity-40"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            Hapus Logo
                                        </button>
                                    </div>
                                    <p className="text-[11px] text-muted">
                                        PNG, WEBP, SVG, or JPG up to 1 MB. Displayed inside the storefront navbar pill.
                                    </p>
                                    {logoPreviewSrc && (
                                        <p className="truncate text-[11px] text-muted">
                                            {data.brand_logo_file instanceof File
                                                ? data.brand_logo_file.name
                                                : data.brand_logo}
                                        </p>
                                    )}
                                    {errors.brand_logo_file && <p className="field-error">{errors.brand_logo_file}</p>}
                                    {errors.brand_logo && <p className="field-error">{errors.brand_logo}</p>}
                                </div>
                            </div>
                        </div>
                        <div className="min-w-0 sm:col-span-2">
                            <label className="field-label">Tagline</label>
                            <input
                                type="text"
                                value={data.brand.tagline}
                                onChange={(e) => updateGroup('brand', 'tagline', e.target.value)}
                                className="field-input"
                            />
                        </div>
                        <div className="min-w-0">
                            <label className="field-label">About eyebrow</label>
                            <input
                                type="text"
                                value={data.brand.about_eyebrow}
                                onChange={(e) => updateGroup('brand', 'about_eyebrow', e.target.value)}
                                className="field-input"
                                placeholder="TENTANG STUDIO"
                            />
                        </div>
                        <div className="min-w-0">
                            <label className="field-label">About heading</label>
                            <input
                                type="text"
                                value={data.brand.about_heading}
                                onChange={(e) => updateGroup('brand', 'about_heading', e.target.value)}
                                className="field-input"
                                placeholder="Tentang KALDA"
                            />
                        </div>
                        <div className="min-w-0 sm:col-span-2">
                            <label className="field-label">About body</label>
                            <textarea
                                rows={3}
                                value={data.brand.about_body}
                                onChange={(e) => updateGroup('brand', 'about_body', e.target.value)}
                                className="field-input resize-y"
                            />
                        </div>
                        <div className="min-w-0 sm:col-span-2">
                            <label className="field-label">About secondary body</label>
                            <textarea
                                rows={3}
                                value={data.brand.about_secondary_body}
                                onChange={(e) => updateGroup('brand', 'about_secondary_body', e.target.value)}
                                className="field-input resize-y"
                            />
                        </div>
                        <div className="min-w-0 sm:col-span-2">
                            <label className="field-label">Copyright text</label>
                            <input
                                type="text"
                                value={data.brand.copyright_text}
                                onChange={(e) => updateGroup('brand', 'copyright_text', e.target.value)}
                                className="field-input"
                            />
                        </div>
                    </div>
                </section>

                <section className="surface-card p-6">
                    <h2 className="text-base font-semibold text-ink">Contact &amp; SEO</h2>
                    <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <div className="min-w-0">
                            <label className="field-label">WhatsApp number (62…)</label>
                            <input
                                type="text"
                                value={data.contact.whatsapp_number}
                                onChange={(e) => updateGroup('contact', 'whatsapp_number', e.target.value)}
                                className="field-input"
                                required
                            />
                            {errors['contact.whatsapp_number'] && (
                                <p className="field-error">{errors['contact.whatsapp_number']}</p>
                            )}
                        </div>
                        <div className="min-w-0">
                            <label className="field-label">WhatsApp display</label>
                            <input
                                type="text"
                                value={data.contact.whatsapp_display}
                                onChange={(e) => updateGroup('contact', 'whatsapp_display', e.target.value)}
                                className="field-input"
                            />
                        </div>
                        <div className="min-w-0">
                            <label className="field-label">Studio email</label>
                            <input
                                type="email"
                                value={data.contact.email}
                                onChange={(e) => updateGroup('contact', 'email', e.target.value)}
                                className="field-input"
                                required
                            />
                            {errors['contact.email'] && <p className="field-error">{errors['contact.email']}</p>}
                        </div>
                        <div className="min-w-0">
                            <label className="field-label">Operating hours</label>
                            <input
                                type="text"
                                value={data.contact.hours}
                                onChange={(e) => updateGroup('contact', 'hours', e.target.value)}
                                className="field-input"
                            />
                        </div>
                        <div className="min-w-0 sm:col-span-2">
                            <label className="field-label">Default SEO meta title</label>
                            <input
                                type="text"
                                value={data.seo.meta_title}
                                onChange={(e) => updateGroup('seo', 'meta_title', e.target.value)}
                                className="field-input"
                            />
                        </div>
                        <div className="min-w-0 sm:col-span-2">
                            <label className="field-label">Default SEO meta description</label>
                            <textarea
                                rows={2}
                                value={data.seo.meta_description}
                                onChange={(e) => updateGroup('seo', 'meta_description', e.target.value)}
                                className="field-input resize-y"
                            />
                        </div>
                    </div>
                </section>

                <section className="surface-card p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-base font-semibold text-ink">Shipping Methods</h2>
                            <p className="mt-1 text-xs text-muted">
                                Dynamically served on storefront checkout and validated on order placement.
                            </p>
                        </div>
                        <button type="button" onClick={addShippingOption} className="btn-secondary py-2 text-xs">
                            <Plus className="h-3.5 w-3.5" />
                            Add shipping
                        </button>
                    </div>

                    <div className="mt-4 space-y-3">
                        {data.shipping_options.map((opt, idx) => (
                            <div
                                key={idx}
                                className="grid grid-cols-1 gap-3 rounded-md border border-line bg-canvas p-3.5 sm:grid-cols-12 sm:items-end"
                            >
                                <div className="sm:col-span-3">
                                    <label className="field-label">Code</label>
                                    <input
                                        type="text"
                                        value={opt.code}
                                        onChange={(e) => updateShippingOption(idx, 'code', e.target.value)}
                                        className="field-input"
                                        required
                                    />
                                </div>
                                <div className="sm:col-span-4">
                                    <label className="field-label">Label</label>
                                    <input
                                        type="text"
                                        value={opt.label}
                                        onChange={(e) => updateShippingOption(idx, 'label', e.target.value)}
                                        className="field-input"
                                        required
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="field-label">Cost (IDR)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={opt.cost_idr}
                                        onChange={(e) => updateShippingOption(idx, 'cost_idr', Number(e.target.value))}
                                        className="field-input"
                                        required
                                    />
                                </div>
                                <div className="flex items-center justify-between gap-2 sm:col-span-3">
                                    <label className="flex items-center gap-2 text-xs font-medium text-ink">
                                        <input
                                            type="checkbox"
                                            checked={Boolean(opt.is_active)}
                                            onChange={(e) => updateShippingOption(idx, 'is_active', e.target.checked)}
                                            className="accent-ink"
                                        />
                                        Active
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => removeShippingOption(idx)}
                                        disabled={data.shipping_options.length <= 1}
                                        className="rounded-md p-2 text-muted hover:bg-terracotta-soft hover:text-terracotta disabled:opacity-40"
                                        aria-label="Remove shipping option"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="surface-card p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-base font-semibold text-ink">Payment Options</h2>
                            <p className="mt-1 text-xs text-muted">
                                Displayed on checkout and recorded on customer orders.
                            </p>
                        </div>
                        <button type="button" onClick={addPaymentOption} className="btn-secondary py-2 text-xs">
                            <Plus className="h-3.5 w-3.5" />
                            Add payment
                        </button>
                    </div>

                    <div className="mt-4 space-y-3">
                        {data.payment_options.map((opt, idx) => (
                            <div
                                key={idx}
                                className="grid grid-cols-1 gap-3 rounded-md border border-line bg-canvas p-3.5 sm:grid-cols-12 sm:items-end"
                            >
                                <div className="sm:col-span-2">
                                    <label className="field-label">Code</label>
                                    <input
                                        type="text"
                                        value={opt.code}
                                        onChange={(e) => updatePaymentOption(idx, 'code', e.target.value)}
                                        className="field-input"
                                        required
                                    />
                                </div>
                                <div className="sm:col-span-4">
                                    <label className="field-label">Label</label>
                                    <input
                                        type="text"
                                        value={opt.label}
                                        onChange={(e) => updatePaymentOption(idx, 'label', e.target.value)}
                                        className="field-input"
                                        required
                                    />
                                </div>
                                <div className="sm:col-span-3">
                                    <label className="field-label">Hint</label>
                                    <input
                                        type="text"
                                        value={opt.hint ?? ''}
                                        onChange={(e) => updatePaymentOption(idx, 'hint', e.target.value)}
                                        className="field-input"
                                    />
                                </div>
                                <div className="flex items-center justify-between gap-2 sm:col-span-3">
                                    <label className="flex items-center gap-2 text-xs font-medium text-ink">
                                        <input
                                            type="checkbox"
                                            checked={Boolean(opt.is_active)}
                                            onChange={(e) => updatePaymentOption(idx, 'is_active', e.target.checked)}
                                            className="accent-ink"
                                        />
                                        Active
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => removePaymentOption(idx)}
                                        disabled={data.payment_options.length <= 1}
                                        className="rounded-md p-2 text-muted hover:bg-terracotta-soft hover:text-terracotta disabled:opacity-40"
                                        aria-label="Remove payment option"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <div className="flex justify-end">
                    <button type="submit" disabled={processing} className="btn-primary">
                        {processing ? 'Saving…' : 'Save settings'}
                    </button>
                </div>
            </form>
                    </div>

                    <div
                        role="tabpanel"
                        id="settings-panel-whatsapp"
                        aria-labelledby="settings-tab-whatsapp"
                        className={activeTab === 'whatsapp' ? '' : 'hidden'}
                    >
                        <WhatsAppGatewayCard whatsAppSettings={whatsAppSettings} embedded />
                    </div>

                    <div
                        role="tabpanel"
                        id="settings-panel-email"
                        aria-labelledby="settings-tab-email"
                        className={activeTab === 'email' ? '' : 'hidden'}
                    >
                        <EmailConfigurationCard mailSettings={mailSettings} embedded />
                    </div>

                    <div
                        role="tabpanel"
                        id="settings-panel-midtrans"
                        aria-labelledby="settings-tab-midtrans"
                        className={activeTab === 'midtrans' ? '' : 'hidden'}
                    >
                        <MidtransConfigurationCard midtransSettings={midtransSettings} />
                    </div>

                    <div
                        role="tabpanel"
                        id="settings-panel-shipping"
                        aria-labelledby="settings-tab-shipping"
                        className={activeTab === 'shipping' ? '' : 'hidden'}
                    >
                        <ShippingConfigurationCard
                            rajaOngkirSettings={rajaOngkirSettings}
                            availableCouriers={availableCouriers}
                        />
                    </div>
                </div>
            </div>

            <MediaPickerModal
                open={mediaPickerOpen}
                onClose={() => setMediaPickerOpen(false)}
                defaultFolder="general"
                title="Select brand logo"
                onSelect={handleSelectLogoAsset}
            />
        </AdminLayout>
    );
}
