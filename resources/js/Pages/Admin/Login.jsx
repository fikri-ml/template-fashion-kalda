import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

export default function Login() {
    const { flash } = usePage().props;
    const [showPassword, setShowPassword] = useState(false);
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

            <div className="min-h-screen bg-[#F5F5F4] text-[#111111]">
                <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
                    {/* Left: Editorial studio identity */}
                    <section className="relative flex min-h-[540px] flex-col justify-between overflow-hidden bg-[#111111] px-6 py-8 text-[#F5F5F4] sm:px-10 lg:col-span-6 lg:min-h-screen lg:px-12 xl:col-span-7 xl:px-16">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 opacity-[0.06]"
                            style={{
                                backgroundImage:
                                    'linear-gradient(#F5F5F4 1px, transparent 1px), linear-gradient(90deg, #F5F5F4 1px, transparent 1px)',
                                backgroundSize: '68px 68px',
                            }}
                        />
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -right-24 top-1/3 h-80 w-80 rounded-full border border-[#F5F5F4]/10"
                        />

                        <div className="relative z-10">
                            <Link href="/" className="inline-flex items-center gap-3">
                                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#F5F5F4]/30 font-[family-name:var(--font-display)] text-sm font-bold uppercase tracking-[0.12em] text-[#F5F5F4]">
                                    K
                                </span>
                                <span>
                                    <span className="block font-[family-name:var(--font-display)] text-xl font-bold uppercase tracking-[0.22em]">
                                        KALDA
                                    </span>
                                    <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.32em] text-[#F5F5F4]/45">
                                        JKT • ARCHIVE
                                    </span>
                                </span>
                            </Link>
                        </div>

                        <div className="relative z-10 my-14 max-w-xl lg:my-auto">
                            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#5C6B52]">
                                Private studio workspace
                            </p>
                            <h1 className="mt-5 font-[family-name:var(--font-display)] text-4xl xl:text-5xl font-bold tracking-tight leading-[1.08] text-[#F5F5F4]">
                                Curated Footwear &amp; Editorial Archive Workspace.
                            </h1>
                            <p className="mt-5 max-w-md text-sm leading-relaxed text-[#F5F5F4]/55">
                                A private workspace to manage catalog, editorial lookbooks, and orders across the
                                KALDA archive.
                            </p>
                        </div>

                        <div className="relative z-10 border border-white/15 bg-white/5 p-4">
                            <div className="flex items-center gap-3">
                                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#5C6B52] shadow-[0_0_0_4px_rgba(92,107,82,0.16)]" />
                                <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#F5F5F4]/70">
                                    SYSTEM STATUS • JAKARTA STUDIO WORKSPACE
                                </span>
                            </div>
                        </div>
                    </section>

                    {/* Right: Architectural login form */}
                    <section className="flex flex-col bg-[#F5F5F4] px-6 py-8 sm:px-10 lg:col-span-6 lg:px-12 xl:col-span-5 xl:px-16">
                        <div className="flex justify-end">
                            <Link
                                href="/"
                                className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-[#EAE8E3]/60 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#111111] transition-colors hover:border-[#111111] hover:bg-[#111111] hover:text-[#F5F5F4]"
                            >
                                ← Back to store
                            </Link>
                        </div>

                        <div className="flex flex-1 items-center justify-center py-10">
                            <div className="w-full max-w-[460px] border border-black/15 bg-[#FFFFFF] p-8 shadow-[0_24px_80px_rgba(17,17,17,0.06)] md:p-10">
                                <p className="inline-flex border border-black/15 bg-[#EAE8E3] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.24em] text-[#111111]">
                                    STUDIO ACCESS • 01
                                </p>
                                <h2 className="mt-5 font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight text-[#111111]">
                                    Welcome back
                                </h2>
                                <p className="mt-2 text-sm leading-relaxed text-black/50">
                                    Sign in to manage products, editorial looks, and orders.
                                </p>

                                {flash?.success && (
                                    <div
                                        className="mt-6 border border-[#5C6B52]/25 bg-[#5C6B52]/10 px-4 py-3 text-sm text-[#45523D]"
                                        role="status"
                                    >
                                        {flash.success}
                                    </div>
                                )}

                                <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                                    <div>
                                        <label
                                            htmlFor="email"
                                            className="font-mono text-[10px] uppercase tracking-[0.2em] text-black/55"
                                        >
                                            Email
                                        </label>
                                        <input
                                            id="email"
                                            type="email"
                                            value={data.email}
                                            onChange={(e) => setData('email', e.target.value)}
                                            className="mt-2 w-full rounded-none border border-black/20 bg-[#F5F5F4]/60 px-3.5 py-3 text-sm text-[#111111] outline-none transition-colors placeholder:text-black/30 focus:border-[#111111] focus:bg-[#FFFFFF]"
                                            autoComplete="email"
                                            required
                                            autoFocus
                                        />
                                        {errors.email && (
                                            <p
                                                className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#9B3B2E]"
                                                role="alert"
                                            >
                                                {errors.email}
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="password"
                                            className="font-mono text-[10px] uppercase tracking-[0.2em] text-black/55"
                                        >
                                            Password
                                        </label>
                                        <div className="relative mt-2">
                                            <input
                                                id="password"
                                                type={showPassword ? 'text' : 'password'}
                                                value={data.password}
                                                onChange={(e) => setData('password', e.target.value)}
                                                className="w-full rounded-none border border-black/20 bg-[#F5F5F4]/60 px-3.5 py-3 pr-12 text-sm text-[#111111] outline-none transition-colors placeholder:text-black/30 focus:border-[#111111] focus:bg-[#FFFFFF]"
                                                autoComplete="current-password"
                                                required
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword((visible) => !visible)}
                                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-black/40 transition-colors hover:text-[#111111] focus:outline-none focus-visible:text-[#111111]"
                                            >
                                                {showPassword ? (
                                                    <EyeOff className="h-4 w-4" strokeWidth={1.6} />
                                                ) : (
                                                    <Eye className="h-4 w-4" strokeWidth={1.6} />
                                                )}
                                            </button>
                                        </div>
                                        {errors.password && (
                                            <p
                                                className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#9B3B2E]"
                                                role="alert"
                                            >
                                                {errors.password}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                                        <label className="flex cursor-pointer items-center gap-2 text-black/55">
                                            <input
                                                type="checkbox"
                                                checked={data.remember}
                                                onChange={(e) => setData('remember', e.target.checked)}
                                                className="h-3.5 w-3.5 rounded-none border border-black/30 accent-[#111111]"
                                            />
                                            Keep me signed in
                                        </label>
                                        <Link
                                            href="/admin/forgot-password"
                                            className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#111111] underline decoration-black/25 underline-offset-4 transition-colors hover:decoration-[#111111]"
                                        >
                                            Forgot password?
                                        </Link>
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="w-full bg-[#111111] py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#F5F5F4] transition-colors hover:bg-[#5C6B52] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {processing ? 'Signing in...' : 'Sign in →'}
                                    </button>
                                </form>

                                <p className="mt-6 border-t border-black/10 pt-4 font-mono text-[9px] uppercase tracking-[0.18em] text-black/35">
                                    Authorized studio personnel only
                                </p>
                            </div>
                        </div>
                    </section>
                </div>
            </div>
        </>
    );
}
