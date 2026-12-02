import { Link, router, usePage } from '@inertiajs/react';
import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';

const navItems = [
    { label: 'PRODUCTS', href: '/admin/products' },
    { label: 'LOOKS', href: '/admin/looks' },
    { label: 'ORDERS', href: '/admin/orders' },
];

function SidebarContent({ url, email, onNavigate, onLogout }) {
    return (
        <div className="flex h-full flex-col bg-[#FFFFFF]">
            <div className="border-b border-[#E5E5E5] px-6 py-5">
                <Link
                    href="/admin/products"
                    onClick={onNavigate}
                    className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[0.16em] uppercase text-[#111111]"
                >
                    KALDA ADMIN
                </Link>
                <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-[#7A7873]">
                    Studio Console
                </p>
            </div>

            <nav className="flex-1 overflow-y-auto px-4 py-6" aria-label="Admin navigation">
                <ul className="space-y-1">
                    {navItems.map((item) => {
                        const active = url === item.href || url.startsWith(`${item.href}/`) || url.startsWith(`${item.href}?`);
                        return (
                            <li key={item.href}>
                                <Link
                                    href={item.href}
                                    onClick={onNavigate}
                                    aria-current={active ? 'page' : undefined}
                                    className={`flex items-center border-l-2 px-4 py-2.5 text-xs uppercase tracking-[0.14em] transition-colors ${
                                        active
                                            ? 'border-[#111111] bg-[#F5F5F4] font-medium text-[#111111]'
                                            : 'border-transparent text-[#7A7873] hover:border-[#DCDAD5] hover:text-[#111111]'
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            <div className="border-t border-[#E5E5E5] px-6 py-5">
                <p className="truncate text-[11px] uppercase tracking-[0.12em] text-[#7A7873]" title={email || 'ADMIN@KALDA.ID'}>
                    {email || 'ADMIN@KALDA.ID'}
                </p>
                <div className="mt-4 flex flex-col gap-3 text-xs uppercase tracking-[0.12em]">
                    <Link
                        href="/"
                        onClick={onNavigate}
                        className="text-[#7A7873] transition-colors hover:text-[#111111]"
                    >
                        STOREFRONT -&gt;
                    </Link>
                    <button
                        type="button"
                        onClick={onLogout}
                        className="w-full border border-[#DCDAD5] px-3 py-2 text-[11px] uppercase tracking-[0.12em] text-[#111111] transition-colors hover:border-[#111111]"
                    >
                        Logout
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

    useEffect(() => {
        setMobileOpen(false);
    }, [url]);

    const handleLogout = () => {
        router.post('/admin/logout');
    };

    return (
        <div className="min-h-screen bg-[#F5F5F4] text-[#111111] lg:flex">
            {/* Mobile top bar */}
            <div className="sticky top-0 z-40 flex items-center justify-between border-b border-[#E5E5E5] bg-[#FFFFFF] px-4 py-3 lg:hidden">
                <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    className="inline-flex items-center justify-center border border-[#DCDAD5] p-2 text-[#111111] hover:border-[#111111]"
                    aria-label="Open navigation menu"
                    aria-expanded={mobileOpen}
                    aria-controls="admin-mobile-sidebar"
                >
                    <Menu className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <Link
                    href="/admin/products"
                    className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-[0.16em] uppercase text-[#111111]"
                >
                    KALDA ADMIN
                </Link>
                <div className="w-9" aria-hidden="true" />
            </div>

            {/* Mobile drawer */}
            <div className={`fixed inset-0 z-50 lg:hidden ${mobileOpen ? '' : 'pointer-events-none'}`} aria-hidden={!mobileOpen}>
                <div
                    className={`absolute inset-0 bg-[#111111]/30 transition-opacity duration-200 ${mobileOpen ? 'opacity-100' : 'opacity-0'}`}
                    onClick={() => setMobileOpen(false)}
                />
                <aside
                    id="admin-mobile-sidebar"
                    className={`absolute inset-y-0 left-0 w-[260px] max-w-[85vw] border-r border-[#E5E5E5] shadow-lg transition-transform duration-200 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
                    aria-label="Mobile admin sidebar"
                >
                    <button
                        type="button"
                        onClick={() => setMobileOpen(false)}
                        className="absolute right-3 top-3 z-10 inline-flex items-center justify-center border border-[#DCDAD5] bg-[#FFFFFF] p-1.5 text-[#7A7873] hover:border-[#111111] hover:text-[#111111]"
                        aria-label="Close navigation menu"
                    >
                        <X className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                    <SidebarContent
                        url={url}
                        email={auth?.user?.email}
                        onNavigate={() => setMobileOpen(false)}
                        onLogout={handleLogout}
                    />
                </aside>
            </div>

            {/* Desktop sidebar */}
            <aside className="hidden w-[260px] shrink-0 border-r border-[#E5E5E5] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
                <SidebarContent url={url} email={auth?.user?.email} onLogout={handleLogout} />
            </aside>

            {/* Main content */}
            <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 md:px-8 lg:px-10 lg:py-8">
                <div className="mx-auto w-full max-w-[1440px]">
                    {title && (
                        <div className="mb-6 border-b border-[#E5E5E5] pb-4">
                            <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold uppercase tracking-tight text-[#111111]">
                                {title}
                            </h1>
                        </div>
                    )}

                    {flash?.success && (
                        <div className="mb-6 border border-[#111111] bg-[#FFFFFF] px-4 py-3 text-xs text-[#111111]" role="status">
                            {flash.success}
                        </div>
                    )}

                    {flash?.error && (
                        <div className="mb-6 border border-red-800 bg-[#FFFFFF] px-4 py-3 text-xs text-red-700" role="alert">
                            {flash.error}
                        </div>
                    )}

                    {children}
                </div>
            </main>
        </div>
    );
}
