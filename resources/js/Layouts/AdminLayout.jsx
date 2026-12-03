import { Link, router, usePage } from '@inertiajs/react';

export default function AdminLayout({ children, title }) {
    const { url, props } = usePage();
    const { auth, flash } = props;

    const navItems = [
        { label: 'Products', href: '/admin/products' },
        { label: 'Looks', href: '/admin/looks' },
        { label: 'Orders', href: '/admin/orders' },
    ];

    const handleLogout = () => {
        router.post('/admin/logout');
    };

    return (
        <div className="min-h-screen bg-[#F5F5F4] text-[#111111] flex flex-col">
            <header className="sticky top-0 z-40 bg-[#FFFFFF] border-b border-[#E5E5E5]">
                <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-6 md:px-10">
                    <div className="flex items-center gap-6">
                        <Link
                            href="/admin/products"
                            className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-[0.16em] uppercase text-[#111111]"
                        >
                            KALDA ADMIN
                        </Link>
                        <nav className="flex items-center gap-5 text-xs uppercase tracking-[0.14em]">
                            {navItems.map((item) => {
                                const active = url.startsWith(item.href);
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        className={`py-1 transition-colors ${
                                            active
                                                ? 'border-b border-[#111111] font-medium text-[#111111]'
                                                : 'text-[#7A7873] hover:text-[#111111]'
                                        }`}
                                    >
                                        {item.label}
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>

                    <div className="flex items-center gap-5 text-xs uppercase tracking-[0.12em]">
                        <span className="hidden md:inline text-[#7A7873]">
                            {auth?.user?.email}
                        </span>
                        <Link
                            href="/"
                            className="text-[#7A7873] hover:text-[#111111] transition-colors"
                        >
                            Storefront →
                        </Link>
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="border border-[#DCDAD5] px-3 py-1.5 text-[11px] text-[#111111] hover:border-[#111111]"
                        >
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-8 md:px-10">
                {title && (
                    <div className="mb-6 border-b border-[#E5E5E5] pb-4">
                        <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold uppercase tracking-tight text-[#111111]">
                            {title}
                        </h1>
                    </div>
                )}

                {flash?.success && (
                    <div className="mb-6 border border-[#111111] bg-[#FFFFFF] px-4 py-3 text-xs text-[#111111]">
                        {flash.success}
                    </div>
                )}

                {flash?.error && (
                    <div className="mb-6 border border-red-800 bg-[#FFFFFF] px-4 py-3 text-xs text-red-800">
                        {flash.error}
                    </div>
                )}

                {children}
            </main>
        </div>
    );
}
