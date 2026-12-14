import { useForm } from '@inertiajs/react';
import { CreditCard, ShieldCheck } from 'lucide-react';

export default function MidtransConfigurationCard({ midtransSettings = {} }) {
    const { data, setData, put, processing, errors } = useForm({
        midtrans_active: Boolean(midtransSettings.midtrans_active ?? false),
        midtrans_is_production: Boolean(midtransSettings.midtrans_is_production ?? false),
        midtrans_client_key: midtransSettings.midtrans_client_key ?? '',
        midtrans_server_key: '',
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        put('/admin/settings/midtrans', {
            preserveScroll: true,
            onSuccess: () => {
                setData('midtrans_server_key', '');
            },
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <section className="surface-card p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
                    <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-subtle text-ink">
                            <CreditCard className="h-5 w-5" strokeWidth={1.7} />
                        </span>
                        <div>
                            <h2 className="text-base font-semibold text-ink">Midtrans Snap Payment Gateway</h2>
                            <p className="mt-1 text-xs text-muted">
                                Konfigurasi kredensial Midtrans Snap untuk pembayaran otomatis saat checkout.
                            </p>
                        </div>
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-line-strong bg-subtle/60 px-3.5 py-1.5 text-xs font-medium text-ink">
                        <input
                            type="checkbox"
                            checked={data.midtrans_active}
                            onChange={(e) => setData('midtrans_active', e.target.checked)}
                            className="h-4 w-4 accent-[#111111]"
                        />
                        <span>Aktifkan Midtrans</span>
                    </label>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                        <label htmlFor="midtrans_is_production" className="field-label">
                            Environment
                        </label>
                        <select
                            id="midtrans_is_production"
                            value={data.midtrans_is_production ? 'production' : 'sandbox'}
                            onChange={(e) => setData('midtrans_is_production', e.target.value === 'production')}
                            className="field-input"
                        >
                            <option value="sandbox">Sandbox (Uji Coba)</option>
                            <option value="production">Production (Live)</option>
                        </select>
                        {errors.midtrans_is_production && (
                            <p className="field-error">{errors.midtrans_is_production}</p>
                        )}
                    </div>

                    <div>
                        <label htmlFor="midtrans_client_key" className="field-label">
                            Client Key
                        </label>
                        <input
                            id="midtrans_client_key"
                            type="text"
                            value={data.midtrans_client_key}
                            onChange={(e) => setData('midtrans_client_key', e.target.value)}
                            placeholder="SB-Mid-client-xxxxxxxxxxxx"
                            className="field-input font-mono text-xs"
                        />
                        {errors.midtrans_client_key && (
                            <p className="field-error">{errors.midtrans_client_key}</p>
                        )}
                    </div>

                    <div className="sm:col-span-2">
                        <div className="flex items-center justify-between">
                            <label htmlFor="midtrans_server_key" className="field-label">
                                Server Key
                            </label>
                            {midtransSettings.has_midtrans_server_key && (
                                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-olive">
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    Tersimpan: {midtransSettings.midtrans_server_key_masked}
                                </span>
                            )}
                        </div>
                        <input
                            id="midtrans_server_key"
                            type="password"
                            value={data.midtrans_server_key}
                            onChange={(e) => setData('midtrans_server_key', e.target.value)}
                            placeholder={
                                midtransSettings.has_midtrans_server_key
                                    ? 'Kosongkan jika tidak ingin mengubah Server Key'
                                    : 'SB-Mid-server-xxxxxxxxxxxx'
                            }
                            autoComplete="new-password"
                            className="field-input font-mono text-xs"
                        />
                        {errors.midtrans_server_key && (
                            <p className="field-error">{errors.midtrans_server_key}</p>
                        )}
                    </div>
                </div>
            </section>

            <div className="flex justify-end">
                <button type="submit" disabled={processing} className="btn-primary cursor-pointer">
                    {processing ? 'Menyimpan...' : 'Simpan Pengaturan Midtrans'}
                </button>
            </div>
        </form>
    );
}
