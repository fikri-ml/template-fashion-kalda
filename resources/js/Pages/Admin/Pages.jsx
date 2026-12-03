import { Head, router, useForm } from '@inertiajs/react';
import { FileText, FolderOpen, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import AdminFilterBar from '../../Components/AdminFilterBar';
import AdminModal from '../../Components/AdminModal';
import AdminPagination from '../../Components/AdminPagination';
import MediaPickerModal from '../../Components/MediaPickerModal';
import AdminLayout from '../../Layouts/AdminLayout';

const emptyPage = () => ({
    title: '',
    slug: '',
    meta_title: '',
    meta_description: '',
    is_published: false,
    sort_order: 0,
});

const emptySection = () => ({
    section_key: '',
    type: 'editorial_text',
    title: '',
    subtitle: '',
    body: '',
    media_asset_id: '',
    image_path: '',
    payload_json: { items: [] },
    is_active: true,
    sort_order: 0,
});

export default function Pages({ pages = [], filters = {} }) {
    const rows = Array.isArray(pages) ? pages : (pages?.data ?? []);

    const [editingPageId, setEditingPageId] = useState(null);
    const [pageModalOpen, setPageModalOpen] = useState(false);
    const pageForm = useForm(emptyPage());

    const [activePageId, setActivePageId] = useState(null);
    const [editingSectionId, setEditingSectionId] = useState(null);
    const [sectionModalOpen, setSectionModalOpen] = useState(false);
    const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
    const sectionForm = useForm(emptySection());

    const openCreatePage = () => {
        setEditingPageId(null);
        pageForm.clearErrors();
        pageForm.setData(emptyPage());
        setPageModalOpen(true);
    };

    const openEditPage = (page) => {
        setEditingPageId(page.id);
        pageForm.clearErrors();
        pageForm.setData({
            title: page.title ?? '',
            slug: page.slug ?? '',
            meta_title: page.meta_title ?? '',
            meta_description: page.meta_description ?? '',
            is_published: Boolean(page.is_published),
            sort_order: page.sort_order ?? 0,
        });
        setPageModalOpen(true);
    };

    const handlePageSubmit = (e) => {
        e.preventDefault();
        const opts = {
            preserveScroll: true,
            onSuccess: () => setPageModalOpen(false),
        };
        if (editingPageId) {
            pageForm.put(`/admin/pages/${editingPageId}`, opts);
        } else {
            pageForm.post('/admin/pages', opts);
        }
    };

    const handleDeletePage = (page) => {
        if (!window.confirm(`Delete page "${page.title}" and all its sections?`)) return;
        router.delete(`/admin/pages/${page.id}`, { preserveScroll: true });
    };

    const openCreateSection = (page) => {
        setActivePageId(page.id);
        setEditingSectionId(null);
        sectionForm.clearErrors();
        sectionForm.setData(emptySection());
        setSectionModalOpen(true);
    };

    const openEditSection = (page, section) => {
        setActivePageId(page.id);
        setEditingSectionId(section.id);
        sectionForm.clearErrors();
        sectionForm.setData({
            section_key: section.section_key ?? '',
            type: section.type ?? 'editorial_text',
            title: section.title ?? '',
            subtitle: section.subtitle ?? '',
            body: section.body ?? '',
            media_asset_id: section.media_asset_id ?? '',
            image_path: section.image_path ?? '',
            payload_json: section.payload_json ?? { items: [] },
            is_active: Boolean(section.is_active),
            sort_order: section.sort_order ?? 0,
        });
        setSectionModalOpen(true);
    };

    const handleSectionSubmit = (e) => {
        e.preventDefault();
        const opts = {
            preserveScroll: true,
            onSuccess: () => setSectionModalOpen(false),
        };
        if (editingSectionId) {
            sectionForm.put(`/admin/sections/${editingSectionId}`, opts);
        } else {
            sectionForm.post(`/admin/pages/${activePageId}/sections`, opts);
        }
    };

    const handleDeleteSection = (section) => {
        if (!window.confirm(`Delete section "${section.section_key}"?`)) return;
        router.delete(`/admin/sections/${section.id}`, { preserveScroll: true });
    };

    const faqItems = sectionForm.data.payload_json?.items ?? [];

    const addFaqItem = () => {
        sectionForm.setData('payload_json', {
            ...(sectionForm.data.payload_json ?? {}),
            items: [...faqItems, { question: '', answer: '' }],
        });
    };

    const updateFaqItem = (idx, field, value) => {
        const next = [...faqItems];
        next[idx] = { ...next[idx], [field]: value };
        sectionForm.setData('payload_json', {
            ...(sectionForm.data.payload_json ?? {}),
            items: next,
        });
    };

    const removeFaqItem = (idx) => {
        sectionForm.setData('payload_json', {
            ...(sectionForm.data.payload_json ?? {}),
            items: faqItems.filter((_, i) => i !== idx),
        });
    };

    return (
        <AdminLayout title="CMS Pages & Sections">
            <Head title="Admin CMS Pages" />

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                    Manage editorial pages, SEO metadata, and ordered content blocks.
                </p>
                <button type="button" onClick={openCreatePage} className="btn-primary px-4 py-2 text-sm">
                    <Plus className="h-4 w-4" />
                    New page
                </button>
            </div>

            <AdminFilterBar
                routeUrl="/admin/pages"
                filters={filters}
                searchPlaceholder="Search page title or slug…"
            />

            {rows.length === 0 ? (
                <div className="surface-card p-12 text-center">
                    <FileText className="mx-auto h-6 w-6 text-muted" />
                    <h2 className="mt-3 text-base font-medium text-ink">No CMS pages yet</h2>
                </div>
            ) : (
                <div className="space-y-4">
                    {rows.map((page) => (
                        <article key={page.id} className="surface-card overflow-hidden">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-base font-semibold text-ink">{page.title}</h2>
                                        <span className="badge bg-subtle text-muted">/{page.slug}</span>
                                        <span
                                            className={`badge ${
                                                page.is_published
                                                    ? 'bg-olive-soft text-olive'
                                                    : 'bg-slate-soft text-slate'
                                            }`}
                                        >
                                            {page.is_published ? 'Published' : 'Draft'}
                                        </span>
                                    </div>
                                    {page.meta_title && (
                                        <p className="mt-1 text-xs text-muted">{page.meta_title}</p>
                                    )}
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => openCreateSection(page)}
                                        className="btn-secondary py-1.5 px-3 text-xs"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        Add section
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => openEditPage(page)}
                                        className="btn-secondary py-1.5 px-3 text-xs"
                                    >
                                        Edit page
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDeletePage(page)}
                                        className="rounded-md border border-line-strong p-1.5 text-muted hover:border-terracotta hover:text-terracotta"
                                        aria-label={`Delete ${page.title}`}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>

                            <div className="divide-y divide-line bg-canvas/50 px-5">
                                {(page.sections ?? []).length === 0 ? (
                                    <p className="py-4 text-xs text-muted">No sections attached to this page.</p>
                                ) : (
                                    page.sections.map((section) => (
                                        <div
                                            key={section.id}
                                            className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                                        >
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-xs font-semibold text-ink">
                                                        {section.title || section.section_key}
                                                    </span>
                                                    <span className="badge bg-subtle text-muted">
                                                        {section.section_key}
                                                    </span>
                                                    <span className="badge bg-subtle text-muted">{section.type}</span>
                                                    <span
                                                        className={`badge ${
                                                            section.is_active
                                                                ? 'bg-olive-soft text-olive'
                                                                : 'bg-terracotta-soft text-terracotta'
                                                        }`}
                                                    >
                                                        {section.is_active ? 'Active' : 'Hidden'}
                                                    </span>
                                                </div>
                                                {section.subtitle && (
                                                    <p className="mt-0.5 text-xs text-muted">{section.subtitle}</p>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditSection(page, section)}
                                                    className="btn-secondary py-1.5 px-3 text-xs"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteSection(section)}
                                                    className="rounded-md p-1.5 text-muted hover:text-terracotta"
                                                    aria-label={`Delete ${section.section_key}`}
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {!Array.isArray(pages) && <AdminPagination paginator={pages} />}

            <AdminModal
                open={pageModalOpen}
                onClose={() => !pageForm.processing && setPageModalOpen(false)}
                title={editingPageId ? 'Edit CMS page' : 'Create CMS page'}
                busy={pageForm.processing}
                maxWidth="max-w-lg"
            >
                <form onSubmit={handlePageSubmit} className="space-y-4">
                    <div>
                        <label className="field-label">Title</label>
                        <input
                            type="text"
                            value={pageForm.data.title}
                            onChange={(e) => pageForm.setData('title', e.target.value)}
                            className="field-input"
                            required
                        />
                        {pageForm.errors.title && <p className="field-error">{pageForm.errors.title}</p>}
                    </div>
                    <div>
                        <label className="field-label">Slug</label>
                        <input
                            type="text"
                            value={pageForm.data.slug}
                            onChange={(e) => pageForm.setData('slug', e.target.value)}
                            className="field-input"
                            placeholder="auto-generated if blank"
                        />
                        {pageForm.errors.slug && <p className="field-error">{pageForm.errors.slug}</p>}
                    </div>
                    <div>
                        <label className="field-label">Meta title</label>
                        <input
                            type="text"
                            value={pageForm.data.meta_title}
                            onChange={(e) => pageForm.setData('meta_title', e.target.value)}
                            className="field-input"
                        />
                    </div>
                    <div>
                        <label className="field-label">Meta description</label>
                        <textarea
                            rows={2}
                            value={pageForm.data.meta_description}
                            onChange={(e) => pageForm.setData('meta_description', e.target.value)}
                            className="field-input"
                        />
                    </div>
                    <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-sm font-medium text-ink">
                            <input
                                type="checkbox"
                                checked={pageForm.data.is_published}
                                onChange={(e) => pageForm.setData('is_published', e.target.checked)}
                                className="accent-ink"
                            />
                            Published
                        </label>
                        <input
                            type="number"
                            min="0"
                            value={pageForm.data.sort_order}
                            onChange={(e) => pageForm.setData('sort_order', Number(e.target.value))}
                            className="field-input w-24"
                            aria-label="Sort order"
                        />
                    </div>
                    <div className="flex justify-end gap-3 border-t border-line pt-4">
                        <button
                            type="button"
                            onClick={() => setPageModalOpen(false)}
                            className="btn-secondary"
                        >
                            Cancel
                        </button>
                        <button type="submit" disabled={pageForm.processing} className="btn-primary">
                            {pageForm.processing ? 'Saving…' : 'Save page'}
                        </button>
                    </div>
                </form>
            </AdminModal>

            <AdminModal
                open={sectionModalOpen}
                onClose={() => !sectionForm.processing && setSectionModalOpen(false)}
                title={editingSectionId ? 'Edit section' : 'Add section'}
                busy={sectionForm.processing}
                maxWidth="max-w-2xl"
            >
                <form onSubmit={handleSectionSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label className="field-label">Section key</label>
                            <input
                                type="text"
                                value={sectionForm.data.section_key}
                                onChange={(e) => sectionForm.setData('section_key', e.target.value)}
                                placeholder="e.g. faq_list"
                                className="field-input"
                                required
                            />
                            {sectionForm.errors.section_key && (
                                <p className="field-error">{sectionForm.errors.section_key}</p>
                            )}
                        </div>
                        <div>
                            <label className="field-label">Type</label>
                            <select
                                value={sectionForm.data.type}
                                onChange={(e) => sectionForm.setData('type', e.target.value)}
                                className="field-input"
                            >
                                <option value="editorial_text">Editorial text</option>
                                <option value="faq_group">FAQ group</option>
                                <option value="media_split">Media split</option>
                                <option value="feature_list">Feature list</option>
                            </select>
                        </div>
                        <div>
                            <label className="field-label">Title</label>
                            <input
                                type="text"
                                value={sectionForm.data.title}
                                onChange={(e) => sectionForm.setData('title', e.target.value)}
                                className="field-input"
                            />
                        </div>
                        <div>
                            <label className="field-label">Subtitle / Eyebrow</label>
                            <input
                                type="text"
                                value={sectionForm.data.subtitle}
                                onChange={(e) => sectionForm.setData('subtitle', e.target.value)}
                                className="field-input"
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="field-label">Body</label>
                            <textarea
                                rows={3}
                                value={sectionForm.data.body}
                                onChange={(e) => sectionForm.setData('body', e.target.value)}
                                className="field-input"
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="field-label">Image path (optional)</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={sectionForm.data.image_path}
                                    onChange={(e) => sectionForm.setData('image_path', e.target.value)}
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
                    </div>

                    {sectionForm.data.type === 'faq_group' && (
                        <div className="space-y-3 border-t border-line pt-4">
                            <div className="flex items-center justify-between">
                                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
                                    FAQ Items
                                </h3>
                                <button
                                    type="button"
                                    onClick={addFaqItem}
                                    className="btn-secondary py-1 px-2.5 text-xs"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    Add FAQ
                                </button>
                            </div>
                            {faqItems.map((item, idx) => (
                                <div key={idx} className="space-y-2 rounded-md border border-line bg-canvas p-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <input
                                            type="text"
                                            value={item.question}
                                            onChange={(e) => updateFaqItem(idx, 'question', e.target.value)}
                                            placeholder="Question"
                                            className="field-input flex-1"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => removeFaqItem(idx)}
                                            className="p-1.5 text-muted hover:text-terracotta"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <textarea
                                        rows={2}
                                        value={item.answer}
                                        onChange={(e) => updateFaqItem(idx, 'answer', e.target.value)}
                                        placeholder="Answer"
                                        className="field-input"
                                    />
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="flex items-center justify-between border-t border-line pt-4">
                        <label className="flex items-center gap-2 text-sm font-medium text-ink">
                            <input
                                type="checkbox"
                                checked={sectionForm.data.is_active}
                                onChange={(e) => sectionForm.setData('is_active', e.target.checked)}
                                className="accent-ink"
                            />
                            Active
                        </label>
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => setSectionModalOpen(false)}
                                className="btn-secondary"
                            >
                                Cancel
                            </button>
                            <button type="submit" disabled={sectionForm.processing} className="btn-primary">
                                {sectionForm.processing ? 'Saving…' : 'Save section'}
                            </button>
                        </div>
                    </div>
                </form>
            </AdminModal>

            <MediaPickerModal
                open={mediaPickerOpen}
                onClose={() => setMediaPickerOpen(false)}
                defaultFolder="cms"
                onSelect={(asset) => {
                    sectionForm.setData('media_asset_id', asset.id);
                    sectionForm.setData('image_path', asset.path);
                }}
            />
        </AdminLayout>
    );
}
