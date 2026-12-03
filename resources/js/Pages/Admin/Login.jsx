import { Head, Link, useForm } from '@inertiajs/react';

export default function Login() {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post('/admin/login');
    };

    return (
        <>
            <Head title="Admin Login" />
            <div className="min-h-screen bg-[#F5F5F4] text-[#111111] flex flex-col justify-between p-6 md:p-10">
                <header className="flex items-center justify-between border-b border-[#E5E5E5] pb-4">
                    <Link
                        href="/"
                        className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[0.16em] uppercase"
                    >
                        KALDA
                    </Link>
                    <Link
                        href="/"
                        className="text-xs uppercase tracking-[0.14em] text-[#7A7873] hover:text-[#111111]"
                    >
                        ← Back to Storefront
                    </Link>
                </header>

                <div className="mx-auto my-auto w-full max-w-sm border border-[#E5E5E5] bg-[#FFFFFF] p-8">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#7A7873]">
                        Studio Console
                    </p>
                    <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold uppercase tracking-tight">
                        Admin Sign In
                    </h1>

                    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                        <div>
                            <label className="block text-[11px] uppercase tracking-wider text-[#7A7873] mb-1.5">
                                Email
                            </label>
                            <input
                                type="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                className="w-full border border-[#DCDAD5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
                                required
                                autoFocus
                            />
                            {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email}</p>}
                        </div>

                        <div>
                            <label className="block text-[11px] uppercase tracking-wider text-[#7A7873] mb-1.5">
                                Password
                            </label>
                            <input
                                type="password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                className="w-full border border-[#DCDAD5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
                                required
                            />
                            {errors.password && <p className="mt-1 text-xs text-red-700">{errors.password}</p>}
                        </div>

                        <label className="flex items-center gap-2 text-xs text-[#7A7873]">
                            <input
                                type="checkbox"
                                checked={data.remember}
                                onChange={(e) => setData('remember', e.target.checked)}
                                className="accent-[#111111]"
                            />
                            Keep session active
                        </label>

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full bg-[#111111] py-3.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FFFFFF] hover:bg-[#1C1C1C] disabled:opacity-50"
                        >
                            {processing ? 'Signing in...' : 'Sign In'}
                        </button>
                    </form>
                </div>

                <footer className="border-t border-[#E5E5E5] pt-4 text-[11px] uppercase tracking-[0.14em] text-[#7A7873]">
                    KALDA — Restricted Studio Access
                </footer>
            </div>
        </>
    );
}
