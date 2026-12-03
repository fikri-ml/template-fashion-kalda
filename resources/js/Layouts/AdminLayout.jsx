import { Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle2,
    ClipboardList,
    FileText,
    Image as ImageIcon,
    Images,
    KeyRound,
    LogOut,
    Megaphone,
    Menu,
    Package,
    Settings,
    Store,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import AdminModal from '../Components/AdminModal';

const navItems = [
    { label: 'Products', href: '/admin/products', icon: Package },
    { label: 'Looks', href: '/admin/looks', icon: Images },
    { label: 'Orders', href: '/admin/orders', icon: ClipboardList },
];

const contentNavItems = [
    { label: 'Settings', href: '/admin/settings', icon: Settings },
    { label: 'Banners', href: '/admin/banners', icon: Megaphone },
    { label: 'Pages', href: '/admin/pages', icon: FileText },
    { label: 'Media', href: '/admin/media', icon: ImageIcon },
];

function SidebarContent({ url, email, onNavigate, onLogout, onChangePassword }) {
    const initial = (email || 'K').charAt(0).toUpperCase();

    return (
        <div className="flex h-full flex-col bg-surface">
            <div className="border-b border-line px-6 py-6">
                <Link
                    href="/admin/products"
                    onClick={onNavigate}
                    className="inline-flex items-center gap-2 font-[family-name:var(--font-display)] text-xl font-semibold tracking-[-0.03em] text-ink"
                >
                    Kalda
                    <span className="rounded-full bg-olive-soft px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] text-olive">
                        Studio
                    </span>
                </Link>
                <p className="mt-1.5 text-xs text-muted">Workspace</p>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label="Admin navigation">
                <p className="px-3 pb-2 text-[11px] font-medium text-muted">Manage</p>
                <ul className="space-y-1">
                    {navItems.map((item) => {
                        const active =
                            url === item.href ||
                            url.startsWith(`${item.href}/`) ||
                            url.startsWith(`${item.href}?`);
                        const Icon = item.icon;

                        return (
                            <li key={item.href}>
                                <Link
                                    href={item.href}
                                    onClick={onNavigate}
                                    aria-current={active ? 'page' : undefined}
                                    className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                                        active
                                            ? 'bg-subtle font-medium text-ink'
                                            : 'text-muted hover:bg-subtle/60 hover:text-ink'
                                    }`}
                                >
                                    <Icon
                                        className={`h-4 w-4 ${active ? 'text-olive' : 'text-muted'}`}
                                        strokeWidth={1.7}
                                    />
                                    <span>{item.label}</span>
                                    {active && (
                                        <span className="ml-auto h-1.5 w-1.5 rounded-full bg-olive" aria-hidden="true" />
                                    )}
                                </Link>
                            </li>
                        );
                    })}
                </ul>

                <p className="mt-6 px-3 pb-2 text-[11px] font-medium text-muted">Content</p>
                <ul className="space-y-1">
                    {contentNavItems.map((item) => {
                        const active =
                            url === item.href ||
                            url.startsWith(`${item.href}/`) ||
                            url.startsWith(`${item.href}?`);
                        const Icon = item.icon;

                        return (
                            <li key={item.href}>
                                <Link
                                    href={item.href}
                                    onClick={onNavigate}
                                    aria-current={active ? 'page' : undefined}
                                    className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                                        active
                                            ? 'bg-subtle font-medium text-ink'
                                            : 'text-muted hover:bg-subtle/60 hover:text-ink'
                                    }`}
                                >
                                    <Icon
                                        className={`h-4 w-4 ${active ? 'text-olive' : 'text-muted'}`}
                                        strokeWidth={1.7}
                                    />
                                    <span>{item.label}</span>
                                    {active && (
                                        <span className="ml-auto h-1.5 w-1.5 rounded-full bg-olive" aria-hidden="true" />
                                    )}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            <div className="border-t border-line p-3">
                <div className="flex items-center gap-3 rounded-md px-3 py-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-xs font-semibold text-ink">
                        {initial}
                    </span>
                    <div className="min-w-0">
                        <p className="text-[11px] text-muted">Signed in as</p>
                        <p className="truncate text-xs font-medium text-ink" title={email || 'admin@kalda.id'}>
                            {email || 'admin@kalda.id'}
                        </p>
                    </div>
                </div>

                <div className="mt-2 space-y-1">
                    <button
                        type="button"
                        onClick={onChangePassword}
                        className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-muted transition-colors hover:bg-subtle/60 hover:text-ink"
                    >
                        <KeyRound className="h-4 w-4" strokeWidth={1.7} />
                        Change password
                    </button>
                    <Link
                        href="/"
                        onClick={onNavigate}
                        className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted transition-colors hover:bg-subtle/60 hover:text-ink"
                    >
                        <Store className="h-4 w-4" strokeWidth={1.7} />
                        View store
                    </Link>
                    <button
                        type="button"
                        onClick={onLogout}
                        className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-muted transition-colors hover:bg-terracotta-soft hover:text-terracotta"
                    >
                        <LogOut className="h-4 w-4" strokeWidth={1.7} />
                        Log out
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function AdminLayout({ children, title }) {
    const { url, props } = usePage();
    const { auth, flash } = props;
    const [mobileOpen, setMobileOpen] = useState(false);
    const [passwordModalOpen, setPasswordModalOpen] = useState(false);
    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    useEffect(() => {
        setMobileOpen(false);
    }, [url]);

    const handleLogout = () => {
        router.post('/admin/logout');
    };

    const openPasswordModal = () => {
        setMobileOpen(false);
        passwordForm.clearErrors();
        passwordForm.reset();
        setPasswordModalOpen(true);
    };

    const closePasswordModal = () => {
        if (passwordForm.processing) return;

        setPasswordModalOpen(false);
        passwordForm.reset();
        passwordForm.clearErrors();
    };

    const handlePasswordSubmit = (e) => {
        e.preventDefault();

        passwordForm.put('/admin/password', {
            preserveScroll: true,
            onSuccess: () => {
                setPasswordModalOpen(false);
                passwordForm.reset();
            },
        });
    };

    return (
        <div className="min-h-screen bg-canvas text-ink lg:flex">
            <div className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-surface/95 px-4 py-3 backdrop-blur-md lg:hidden">
                <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line-strong text-ink transition-colors hover:border-ink"
                    aria-label="Open navigation menu"
                    aria-expanded={mobileOpen}
                    aria-controls="admin-mobile-sidebar"
                >
                    <Menu className="h-4 w-4" strokeWidth={1.7} />
                </button>
                <Link
                    href="/admin/products"
                    className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-[-0.03em] text-ink"
                >
                    Kalda <span className="text-muted">Studio</span>
                </Link>
                <div className="w-9" aria-hidden="true" />
            </div>

            <div
                className={`fixed inset-0 z-50 lg:hidden ${mobileOpen ? '' : 'pointer-events-none'}`}
                aria-hidden={!mobileOpen}
            >
                <div
                    className={`absolute inset-0 bg-ink/25 transition-opacity duration-200 ${
                        mobileOpen ? 'opacity-100' : 'opacity-0'
                    }`}
                    onClick={() => setMobileOpen(false)}
                />
                <aside
                    id="admin-mobile-sidebar"
                    className={`absolute inset-y-0 left-0 w-[272px] max-w-[85vw] border-r border-line shadow-xl transition-transform duration-200 ${
                        mobileOpen ? 'translate-x-0' : '-translate-x-full'
                    }`}
                    aria-label="Mobile admin sidebar"
                >
                    <button
                        type="button"
                        onClick={() => setMobileOpen(false)}
                        className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-md border border-line-strong bg-surface text-muted transition-colors hover:border-ink hover:text-ink"
                        aria-label="Close navigation menu"
                    >
                        <X className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                    <SidebarContent
                        url={url}
                        email={auth?.user?.email}
                        onNavigate={() => setMobileOpen(false)}
                        onLogout={handleLogout}
                        onChangePassword={openPasswordModal}
                    />
                </aside>
            </div>

            <aside className="hidden w-[272px] shrink-0 border-r border-line lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
                <SidebarContent
                    url={url}
                    email={auth?.user?.email}
                    onLogout={handleLogout}
                    onChangePassword={openPasswordModal}
                />
            </aside>

            <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 md:px-8 lg:px-10 lg:py-10">
                <div className="mx-auto w-full max-w-[1320px]">
                    {title && (
                        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <p className="text-xs font-medium text-muted">Studio</p>
                                <h1 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-3xl">
                                    {title}
                                </h1>
                            </div>
                        </div>
                    )}

                    {flash?.success && (
                        <div
                            className="mb-6 flex items-start gap-2.5 rounded-md border border-olive/20 bg-olive-soft px-4 py-3 text-sm text-olive"
                            role="status"
                        >
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                            <span>{flash.success}</span>
                        </div>
                    )}

                    {flash?.error && (
                        <div
                            className="mb-6 flex items-start gap-2.5 rounded-md border border-terracotta/20 bg-terracotta-soft px-4 py-3 text-sm text-terracotta"
                            role="alert"
                        >
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                            <span>{flash.error}</span>
                        </div>
                    )}

                    {children}
                </div>
            </main>

            <AdminModal
                open={passwordModalOpen}
                onClose={closePasswordModal}
                title="Change password"
                busy={passwordForm.processing}
                maxWidth="max-w-md"
            >
                <form onSubmit={handlePasswordSubmit} className="space-y-4">
                    <p className="text-sm leading-relaxed text-muted">
                        Choose a new password for your studio account. Use at least eight characters.
                    </p>

                    <div>
                        <label htmlFor="current_password" className="field-label">
                            Current password
                        </label>
                        <input
                            id="current_password"
                            type="password"
                            value={passwordForm.data.current_password}
                            onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                            autoComplete="current-password"
                            className="field-input"
                            required
                        />
                        {passwordForm.errors.current_password && (
                            <p className="field-error">{passwordForm.errors.current_password}</p>
                        )}
                    </div>

                    <div>
                        <label htmlFor="new_password" className="field-label">
                            New password
                        </label>
                        <input
                            id="new_password"
                            type="password"
                            value={passwordForm.data.password}
                            onChange={(e) => passwordForm.setData('password', e.target.value)}
                            autoComplete="new-password"
                            className="field-input"
                            required
                        />
                        {passwordForm.errors.password && (
                            <p className="field-error">{passwordForm.errors.password}</p>
                        )}
                    </div>

                    <div>
                        <label htmlFor="password_confirmation" className="field-label">
                            Confirm new password
                        </label>
                        <input
                            id="password_confirmation"
                            type="password"
                            value={passwordForm.data.password_confirmation}
                            onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                            autoComplete="new-password"
                            className="field-input"
                            required
                        />
                        {passwordForm.errors.password_confirmation && (
                            <p className="field-error">{passwordForm.errors.password_confirmation}</p>
                        )}
                    </div>

                    <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
                        <button
                            type="button"
                            onClick={closePasswordModal}
                            disabled={passwordForm.processing}
                            className="btn-secondary"
                        >
                            Cancel
                        </button>
                        <button type="submit" disabled={passwordForm.processing} className="btn-primary">
                            {passwordForm.processing ? 'Updating…' : 'Update password'}
                        </button>
                    </div>
                </form>
            </AdminModal>
        </div>
    );
}
