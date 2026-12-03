import { Head, Link, useForm, usePage } from '@inertiajs/react';
import AdminAuthShell from '../../Components/AdminAuthShell';

export default function ForgotPassword() {
    const { flash } = usePage().props;
    const { data, setData, post, processing, errors } = useForm({
        email: '',
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post('/admin/forgot-password');
    };

    return (
        <>
            <Head title="Admin Forgot Password" />
            <AdminAuthShell>
                <p className="text-xs font-medium text-olive">Account recovery</p>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[-0.03em] text-ink">
                    Reset your password
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                    Enter the email linked to your studio account and we will send a secure reset link.
                </p>

                {flash?.success && (
                    <div
                        className="mt-5 rounded-md border border-olive/20 bg-olive-soft px-4 py-3 text-sm text-olive"
                        role="status"
                    >
                        {flash.success}
                    </div>
                )}

                {flash?.error && (
                    <div
                        className="mt-5 rounded-md border border-terracotta/20 bg-terracotta-soft px-4 py-3 text-sm text-terracotta"
                        role="alert"
                    >
                        {flash.error}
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
                            autoFocus
                        />
                        {errors.email && <p className="field-error">{errors.email}</p>}
                    </div>

                    <button type="submit" disabled={processing} className="btn-primary w-full">
                        {processing ? 'Sending…' : 'Send reset link'}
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
