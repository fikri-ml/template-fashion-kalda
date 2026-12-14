import { useForm } from '@inertiajs/react';
import { MapPin, Search, ShieldCheck, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';

const COURIER_LABELS = {
    jne: 'JNE',
    jnt: 'J&T Express',
    sicepat: 'SiCepat',
    pos: 'POS Indonesia',
    tiki: 'TIKI',
    anteraja: 'AnterAja',
};

export default function ShippingConfigurationCard({
    rajaOngkirSettings = {},
    availableCouriers = ['jne', 'jnt', 'sicepat', 'pos', 'tiki', 'anteraja'],
}) {
    const { data, setData, put, processing, errors } = useForm({
        rajaongkir_active: Boolean(rajaOngkirSettings.rajaongkir_active ?? false),
        rajaongkir_api_key: '',
        rajaongkir_origin_id: rajaOngkirSettings.rajaongkir_origin_id ?? '',
        rajaongkir_origin_label: rajaOngkirSettings.rajaongkir_origin_label ?? '',
        rajaongkir_couriers: Array.isArray(rajaOngkirSettings.rajaongkir_couriers)
            ? rajaOngkirSettings.rajaongkir_couriers
            : ['jne', 'jnt', 'sicepat'],
        default_product_weight: Number(rajaOngkirSettings.default_product_weight ?? 300),
    });

    const [originQuery, setOriginQuery] = useState(rajaOngkirSettings.rajaongkir_origin_label ?? '');
    const [originResults, setOriginResults] = useState([]);
    const [searchingOrigin, setSearchingOrigin] = useState(false);
    const [originError, setOriginError] = useState('');
    const [showOriginDropdown, setShowOriginDropdown] = useState(false);

    useEffect(() => {
        const trimmed = originQuery.trim();
        if (!showOriginDropdown || trimmed.length < 3) {
            setOriginResults([]);
            setOriginError('');
            return;
        }

        const timer = setTimeout(async () => {
            setSearchingOrigin(true);
            setOriginError('');
            try {
                const params = new URLSearchParams({ search: trimmed });
                if (data.rajaongkir_api_key.trim() !== '') {
                    params.set('api_key', data.rajaongkir_api_key.trim());
                }
                const response = await fetch(`/shipping/destinations?${params.toString()}`, {
                    headers: { Accept: 'application/json' },
                });
                const payload = await response.json();
                if (!response.ok) {
                    setOriginError(payload.message || 'Gagal mencari wilayah asal.');
                    setOriginResults([]);
                } else {
                    setOriginResults(Array.isArray(payload.data) ? payload.data : []);
                }
            } catch {
                setOriginError('Tidak dapat terhubung ke server pencarian wilayah.');
                setOriginResults([]);
            } finally {
                setSearchingOrigin(false);
            }
        }, 350);

        return () => clearTimeout(timer);
    }, [originQuery, showOriginDropdown, data.rajaongkir_api_key]);

    const toggleCourier = (code) => {
        const current = Array.isArray(data.rajaongkir_couriers) ? data.rajaongkir_couriers : [];
        if (current.includes(code)) {
            setData(
                'rajaongkir_couriers',
                current.filter((item) => item !== code),
            );
        } else {
            setData('rajaongkir_couriers', [...current, code]);
        }
    };

    const handleSelectOrigin = (item) => {
        setData((prev) => ({
            ...prev,
            rajaongkir_origin_id: String(item.id),
            rajaongkir_origin_label: item.label,
        }));
        setOriginQuery(item.label);
        setShowOriginDropdown(false);
        setOriginResults([]);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        put('/admin/settings/shipping', {
            preserveScroll: true,
            onSuccess: () => {
                setData('rajaongkir_api_key', '');
            },
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <section className="surface-card p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
                    <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-subtle text-ink">
                            <Truck className="h-5 w-5" strokeWidth={1.7} />
                        </span>
                        <div>
                            <h2 className="text-base font-semibold text-ink">
                                RajaOngkir Shipping (API Komerce V2)
                            </h2>
                            <p className="mt-1 text-xs text-muted">
                                Hitung ongkos kirim domestik secara otomatis berdasarkan kecamatan/kota tujuan dan berat produk.
                            </p>
                        </div>
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-line-strong bg-subtle/60 px-3.5 py-1.5 text-xs font-medium text-ink">
                        <input
                            type="checkbox"
                            checked={data.rajaongkir_active}
                            onChange={(e) => setData('rajaongkir_active', e.target.checked)}
                            className="h-4 w-4 accent-[#111111]"
                        />
                        <span>Aktifkan RajaOngkir</span>
                    </label>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                        <div className="flex items-center justify-between">
                            <label htmlFor="rajaongkir_api_key" className="field-label">
                                API Key RajaOngkir
                            </label>
                            {rajaOngkirSettings.has_rajaongkir_api_key && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-olive">
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    Tersimpan ({rajaOngkirSettings.rajaongkir_api_key_masked})
                                </span>
                            )}
                        </div>
                        <input
                            id="rajaongkir_api_key"
                            type="password"
                            value={data.rajaongkir_api_key}
                            onChange={(e) => setData('rajaongkir_api_key', e.target.value)}
                            placeholder={
                                rajaOngkirSettings.has_rajaongkir_api_key
                                    ? 'Biarkan kosong jika tidak ingin mengganti API Key'
                                    : 'Masukkan API Key RajaOngkir Komerce V2'
                            }
                            className="field-input font-mono text-xs"
                        />
                        {errors.rajaongkir_api_key && (
                            <p className="field-error">{errors.rajaongkir_api_key}</p>
                        )}
                    </div>

                    <div className="relative sm:col-span-2">
                        <label htmlFor="rajaongkir_origin_search" className="field-label">
                            Kota / Kecamatan Asal Pengiriman (Origin)
                        </label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                            <input
                                id="rajaongkir_origin_search"
                                type="text"
                                value={originQuery}
                                onChange={(e) => {
                                    setOriginQuery(e.target.value);
                                    setShowOriginDropdown(true);
                                }}
                                onFocus={() => setShowOriginDropdown(true)}
                                placeholder="Ketik min. 3 huruf nama kota/kecamatan asal (misal: Bandung)"
                                className="field-input pl-9"
                            />
                        </div>

                        {data.rajaongkir_origin_id && (
                            <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-olive">
                                <MapPin className="h-3.5 w-3.5" />
                                Origin terpilih: <strong>{data.rajaongkir_origin_label}</strong> (ID: {data.rajaongkir_origin_id})
                            </p>
                        )}

                        {showOriginDropdown && (originQuery.trim().length >= 3 || searchingOrigin || originError) && (
                            <div className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-line-strong bg-white shadow-lg">
                                {searchingOrigin && (
                                    <div className="px-3.5 py-2.5 text-xs text-muted">
                                        Mencari wilayah…
                                    </div>
                                )}
                                {!searchingOrigin && originError && (
                                    <div className="px-3.5 py-2.5 text-xs text-terracotta">
                                        {originError}
                                    </div>
                                )}
                                {!searchingOrigin && !originError && originResults.length === 0 && (
                                    <div className="px-3.5 py-2.5 text-xs text-muted">
                                        Wilayah tidak ditemukan.
                                    </div>
                                )}
                                {!searchingOrigin &&
                                    originResults.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => handleSelectOrigin(item)}
                                            className="flex w-full items-center justify-between border-b border-line/60 px-3.5 py-2 text-left text-xs text-ink last:border-b-0 hover:bg-subtle"
                                        >
                                            <span>{item.label}</span>
                                            <span className="ml-2 shrink-0 font-mono text-[10px] text-muted">
                                                #{item.id}
                                            </span>
                                        </button>
                                    ))}
                            </div>
                        )}
                        {errors.rajaongkir_origin_id && (
                            <p className="field-error">{errors.rajaongkir_origin_id}</p>
                        )}
                    </div>

                    <div>
                        <label htmlFor="default_product_weight" className="field-label">
                            Berat Default per Produk (gram)
                        </label>
                        <input
                            id="default_product_weight"
                            type="number"
                            min="1"
                            value={data.default_product_weight}
                            onChange={(e) => setData('default_product_weight', Number(e.target.value) || 300)}
                            className="field-input"
                            required
                        />
                        <p className="mt-1 text-[11px] text-muted">
                            Dipakai jika produk belum memiliki berat khusus (default: 300 gram).
                        </p>
                        {errors.default_product_weight && (
                            <p className="field-error">{errors.default_product_weight}</p>
                        )}
                    </div>

                    <div>
                        <span className="field-label">Kurir Aktif</span>
                        <div className="mt-1.5 grid grid-cols-2 gap-2">
                            {availableCouriers.map((code) => {
                                const checked = (data.rajaongkir_couriers ?? []).includes(code);
                                return (
                                    <label
                                        key={code}
                                        className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                                            checked
                                                ? 'border-ink bg-subtle text-ink'
                                                : 'border-line bg-white text-muted hover:border-line-strong'
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => toggleCourier(code)}
                                            className="h-3.5 w-3.5 accent-[#111111]"
                                        />
                                        <span>{COURIER_LABELS[code] ?? code.toUpperCase()}</span>
                                    </label>
                                );
                            })}
                        </div>
                        {errors.rajaongkir_couriers && (
                            <p className="field-error">{errors.rajaongkir_couriers}</p>
                        )}
                    </div>
                </div>
            </section>

            <div className="flex justify-end">
                <button type="submit" disabled={processing} className="btn-primary">
                    {processing ? 'Menyimpan…' : 'Simpan Pengaturan Ongkir'}
                </button>
            </div>
        </form>
    );
}
