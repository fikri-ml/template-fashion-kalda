import { Head, Link, useForm } from '@inertiajs/react';
import AdminAuthShell from '../../Components/AdminAuthShell';

export default function ResetPassword({ token = '', email = '' }) {
    const { data, setData, post, processing, errors } = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post('/admin/reset-password');
    };

    return (
        <>
            <Head title="Admin Reset Password" />
            <AdminAuthShell>
                <p className="text-xs font-medium text-olive">Account recovery</p>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.03em] text-ink">
                    Choose a new password
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                    Set a new password for your studio account. This link expires after 60 minutes or once your
                    password changes.
                </p>

                {errors.token && (
                    <div
                        className="mt-5 rounded-md border border-terracotta/20 bg-terracotta-soft px-4 py-3 text-sm text-terracotta"
                        role="alert"
                    >
                        {errors.token}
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
                            autoComplete="email"
                            className="field-input"
                            required
                        />
                        {errors.email && <p className="field-error">{errors.email}</p>}
                    </div>

                    <div>
                        <label htmlFor="password" className="field-label">
                            New password
                        </label>
                        <input
                            id="password"
                            type="password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            autoComplete="new-password"
                            className="field-input"
                            required
                            autoFocus
                        />
                        {errors.password && <p className="field-error">{errors.password}</p>}
                    </div>

                    <div>
                        <label htmlFor="password_confirmation" className="field-label">
                            Confirm new password
                        </label>
                        <input
                            id="password_confirmation"
                            type="password"
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            autoComplete="new-password"
                            className="field-input"
                            required
                        />
                        {errors.password_confirmation && (
                            <p className="field-error">{errors.password_confirmation}</p>
                        )}
                    </div>

                    <button type="submit" disabled={processing} className="btn-primary w-full">
                        {processing ? 'Updating…' : 'Update password'}
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-muted">
                    <Link
                        href="/admin/login"
                        className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
                    >
                        Return to sign in
                    </Link>
                </p>
            </AdminAuthShell>
        </>
    );
}
