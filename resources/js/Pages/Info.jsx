// resources/js/Pages/Info.jsx
import { Head, useForm } from '@inertiajs/react';
import { useState } from 'react';
import StorefrontLayout from '../Layouts/StorefrontLayout';

const faqs = [
    {
        question: 'Apakah semua produk di KALDA dijamin original?',
        answer: 'Ya. Setiap pasang sepatu dan rilisan arsip yang tersedia telah melalui proses kurasi dan verifikasi keaslian secara ketat oleh tim studio kami.',
    },
    {
        question: 'Bagaimana estimasi waktu pengiriman pesanan?',
        answer: 'Pesanan diproses dalam 1×24 jam pada hari kerja. Pengiriman area Jabodetabek memakan waktu 1–2 hari kerja, sedangkan luar kota 2–5 hari kerja.',
    },
    {
        question: 'Apakah ukuran yang sudah dibeli dapat ditukar?',
        answer: 'Penukaran ukuran dapat dilakukan maksimal 3 hari setelah barang diterima, selama kondisi produk belum dipakai, tag masih terpasang, dan kotak asli dalam keadaan utuh.',
    },
    {
        question: 'Metode pembayaran apa saja yang diterima?',
        answer: 'Kami menerima pembayaran melalui Virtual Account bank utama di Indonesia, QRIS, serta kartu kredit/debit dalam mata uang IDR.',
    },
];

export default function Info() {
    const [openIndex, setOpenIndex] = useState(0);

    const { data, setData, post, processing, reset, recentlySuccessful } = useForm({
        name: '',
        email: '',
        subject: '',
        message: '',
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post('/contact', {
            preserveScroll: true,
            onSuccess: () => reset(),
        });
    };

    return (
        <StorefrontLayout>
            <Head title="About, FAQ & Kontak — KALDA" />

            <div className="mx-auto max-w-[1440px] divide-y divide-[#E5E5E5] px-6 md:px-10">
                {/* SECTION 01: ABOUT */}
                <section id="about" className="scroll-mt-20 py-16 md:py-24">
                    <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
                        <div className="md:col-span-4 space-y-3">
                            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#7A7873]">
                                01 / Archive
                            </span>
                            <h1 className="font-[family-name:var(--font-display)] text-2xl md:text-3xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                About KALDA
                            </h1>
                        </div>

                        <div className="md:col-span-8 max-w-2xl space-y-6 text-sm leading-relaxed text-[#7A7873]">
                            <p className="text-[#111111] font-medium">
                                KALDA adalah ruang arsip dan kurasi alas kaki kontemporer yang berbasis di Jakarta.
                            </p>
                            <p>
                                Kami berfokus pada rilisan sepatu pilihan dengan pendekatan desain minimalis, material berkualitas tinggi, dan proporsi yang tak lekang oleh waktu. Setiap koleksi dikurasi untuk menjembatani fungsi harian dengan estetika arsitektural.
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[#E5E5E5] pt-8 mt-8">
                                <div>
                                    <h2 className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#111111] mb-2">
                                        Kurasi & Autentikasi
                                    </h2>
                                    <p className="text-xs leading-relaxed">
                                        Seluruh artikel melewati proses inspeksi detail untuk memastikan keaslian dan standar kualitas studio.
                                    </p>
                                </div>
                                <div>
                                    <h2 className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#111111] mb-2">
                                        Jakarta Studio
                                    </h2>
                                    <p className="text-xs leading-relaxed">
                                        Beroperasi secara daring dan melayani janji temu privat untuk eksplorasi arsip di Jakarta.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* SECTION 02: FAQ */}
                <section id="faq" className="scroll-mt-20 py-16 md:py-24">
                    <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
                        <div className="md:col-span-4 space-y-3">
                            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#7A7873]">
                                02 / Support
                            </span>
                            <h2 className="font-[family-name:var(--font-display)] text-2xl md:text-3xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                FAQ
                            </h2>
                            <p className="text-xs leading-relaxed text-[#7A7873] max-w-xs">
                                Pertanyaan yang paling sering diajukan seputar pemesanan, pengiriman, dan kebijakan studio.
                            </p>
                        </div>

                        <div className="md:col-span-8 divide-y divide-[#E5E5E5] border-t border-b border-[#E5E5E5]">
                            {faqs.map((item, idx) => {
                                const isOpen = openIndex === idx;
                                return (
                                    <div key={idx} className="py-5">
                                        <button
                                            type="button"
                                            onClick={() => setOpenIndex(isOpen ? null : idx)}
                                            className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
                                        >
                                            <span className="text-xs sm:text-sm font-medium uppercase tracking-[0.1em] text-[#111111]">
                                                {item.question}
                                            </span>
                                            <span className="text-sm text-[#7A7873]">
                                                {isOpen ? '−' : '+'}
                                            </span>
                                        </button>
                                        {isOpen && (
                                            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-[#7A7873] max-w-2xl">
                                                {item.answer}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* SECTION 03: KONTAK */}
                <section id="contact" className="scroll-mt-20 py-16 md:py-24">
                    <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
                        <div className="md:col-span-5 space-y-8">
                            <div className="space-y-3">
                                <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#7A7873]">
                                    03 / Inquiries
                                </span>
                                <h2 className="font-[family-name:var(--font-display)] text-2xl md:text-3xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                    Kontak
                                </h2>
                            </div>

                            <div className="space-y-6 text-xs uppercase tracking-[0.14em] text-[#7A7873]">
                                <div>
                                    <h3 className="text-[10px] font-medium text-[#111111] mb-1">Email</h3>
                                    <p>studio@kalda-archive.id</p>
                                </div>
                                <div>
                                    <h3 className="text-[10px] font-medium text-[#111111] mb-1">WhatsApp</h3>
                                    <p>+62 812 0000 0000</p>
                                </div>
                                <div>
                                    <h3 className="text-[10px] font-medium text-[#111111] mb-1">Jam Operasional</h3>
                                    <p>Senin – Sabtu, 10:00 – 19:00 WIB</p>
                                </div>
                                <div>
                                    <h3 className="text-[10px] font-medium text-[#111111] mb-1">Lokasi</h3>
                                    <p>Jakarta Selatan, Indonesia</p>
                                </div>
                            </div>
                        </div>

                        <div className="md:col-span-7">
                            <form onSubmit={handleSubmit} className="space-y-6 max-w-xl">
                                <div>
                                    <label className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#111111] mb-2">
                                        Nama
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        placeholder="Nama lengkap"
                                        className="w-full border border-[#E5E5E5] bg-transparent px-4 py-3 text-xs text-[#111111] placeholder:text-[#7A7873] focus:border-[#111111] focus:outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#111111] mb-2">
                                        Email
                                    </label>
                                    <input
                                        type="email"
                                        required
                                        value={data.email}
                                        onChange={(e) => setData('email', e.target.value)}
                                        placeholder="nama@email.com"
                                        className="w-full border border-[#E5E5E5] bg-transparent px-4 py-3 text-xs text-[#111111] placeholder:text-[#7A7873] focus:border-[#111111] focus:outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#111111] mb-2">
                                        Subjek
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={data.subject}
                                        onChange={(e) => setData('subject', e.target.value)}
                                        placeholder="Pertanyaan pesanan / Ketersediaan ukuran"
                                        className="w-full border border-[#E5E5E5] bg-transparent px-4 py-3 text-xs text-[#111111] placeholder:text-[#7A7873] focus:border-[#111111] focus:outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#111111] mb-2">
                                        Pesan
                                    </label>
                                    <textarea
                                        rows="4"
                                        required
                                        value={data.message}
                                        onChange={(e) => setData('message', e.target.value)}
                                        placeholder="Tulis pesan Anda..."
                                        className="w-full border border-[#E5E5E5] bg-transparent px-4 py-3 text-xs text-[#111111] placeholder:text-[#7A7873] focus:border-[#111111] focus:outline-none"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="bg-[#111111] px-8 py-3.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#F5F5F4] hover:opacity-85 transition-opacity cursor-pointer disabled:opacity-50"
                                >
                                    {processing ? 'Mengirim...' : 'Kirim Pesan'}
                                </button>

                                {recentlySuccessful && (
                                    <p className="text-xs text-[#111111]">
                                        Pesan berhasil dikirim. Tim studio akan segera menghubungi Anda.
                                    </p>
                                )}
                            </form>
                        </div>
                    </div>
                </section>
            </div>
        </StorefrontLayout>
    );
}