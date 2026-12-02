import { Head, Link, useForm, usePage } from '@inertiajs/react';
import AdminAuthShell from '../../Components/AdminAuthShell';

export default function Login() {
    const { flash } = usePage().props;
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
            <AdminAuthShell>
                <p className="text-xs font-medium text-olive">Studio access</p>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.03em] text-ink">
                    Welcome back
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                    Sign in to manage products, editorial looks, and orders.
                </p>

                {flash?.success && (
                    <div
                        className="mt-5 rounded-md border border-olive/20 bg-olive-soft px-4 py-3 text-sm text-olive"
                        role="status"
                    >
                        {flash.success}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <div>
                        <label htmlFor="email" className="field-label">
                            Email
                        </label>
                        <input
                            id="email"
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className="field-input"
                            autoComplete="email"
                            required
                            autoFocus
                        />
                        {errors.email && <p className="field-error">{errors.email}</p>}
                    </div>

                    <div>
                        <label htmlFor="password" className="field-label">
                            Password
                        </label>
                        <input
                            id="password"
                            type="password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            className="field-input"
                            autoComplete="current-password"
                            required
                        />
                        {errors.password && <p className="field-error">{errors.password}</p>}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                        <label className="flex items-center gap-2 text-muted">
                            <input
                                type="checkbox"
                                checked={data.remember}
                                onChange={(e) => setData('remember', e.target.checked)}
                                className="h-4 w-4 rounded border-line-strong accent-ink"
                            />
                            Keep me signed in
                        </label>
                        <Link
                            href="/admin/forgot-password"
                            className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
                        >
                            Forgot password?
                        </Link>
                    </div>

                    <button type="submit" disabled={processing} className="btn-primary w-full">
                        {processing ? 'Signing in…' : 'Sign in'}
                    </button>
                </form>
            </AdminAuthShell>
        </>
    );
}
