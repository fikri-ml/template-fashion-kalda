import { Link, usePage } from '@inertiajs/react';
import { createContext, useContext, useState } from 'react';
import BagDrawer from '../Components/BagDrawer';

const BagDrawerContext = createContext({
    openBag: () => {},
    closeBag: () => {},
});

export function useBagDrawer() {
    return useContext(BagDrawerContext);
}

const faqs = [
    {
        question: 'Apakah semua produk di KALDA dijamin original?',
        answer: 'Ya. Setiap pasang sepatu dan rilisan arsip telah melalui proses kurasi dan verifikasi keaslian secara ketat oleh tim studio kami.',
    },
    {
        question: 'Bagaimana estimasi waktu pengiriman pesanan?',
        answer: 'Pesanan diproses dalam 1×24 jam pada hari kerja. Area Jabodetabek 1–2 hari kerja, luar kota 2–5 hari kerja.',
    },
    {
        question: 'Apakah ukuran yang sudah dibeli dapat ditukar?',
        answer: 'Penukaran ukuran maksimal 3 hari setelah barang diterima, selama kondisi belum dipakai, tag terpasang, dan kotak utuh.',
    },
    {
        question: 'Metode pembayaran apa saja yang diterima?',
        answer: 'Virtual Account bank utama di Indonesia, QRIS, serta kartu kredit/debit dalam mata uang IDR.',
    },
];

const WHATSAPP_NUMBER = '6281200000000'; // Ganti dengan nomor WA kamu (format 62...)

export default function StorefrontLayout({ children }) {
    const { bag } = usePage().props;
    const { url } = usePage();
    const [isBagOpen, setIsBagOpen] = useState(false);
    const [openFaqIndex, setOpenFaqIndex] = useState(0);
    const [waMessage, setWaMessage] = useState('');
    const bagCount = bag?.count ?? 0;

    const isHomePage = url === '/' || url.startsWith('/#');

    const handleWhatsAppSubmit = (e) => {
        e.preventDefault();
        const text = waMessage.trim()
            ? waMessage.trim()
            : 'Halo KALDA Studio, saya ingin bertanya mengenai koleksi/pesanan.';
        window.open(
            `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`,
            '_blank',
            'noopener,noreferrer'
        );
        setWaMessage('');
    };

    return (
        <BagDrawerContext.Provider
            value={{
                openBag: () => setIsBagOpen(true),
                closeBag: () => setIsBagOpen(false),
            }}
        >
            <div className="min-h-screen bg-[#F5F5F4] text-[#111111] flex flex-col">
                <header className="sticky top-0 z-40 border-b border-[#E5E5E5] bg-[#F5F5F4]/95 backdrop-blur-sm">
                    <div className="grid h-14 w-full grid-cols-[1fr_auto_1fr] items-center px-4 md:px-6">
                        {/* Kiri: KALDA */}
                        <div className="ml-3 flex justify-start">
                            <Link
                                href="/"
                                className="font-[family-name:var(--font-display)] text-xl md:text-2xl font-semibold tracking-[0.18em] uppercase text-[#111111]"
                            >
                                KALDA
                            </Link>
                        </div>

                        {/* Tengah: Lookbook & Sneakers */}
                        <nav className="flex items-center justify-center gap-6 sm:gap-8 text-[11px] uppercase tracking-[0.15em] text-[#7A7873]">
                            <a
                                href="/#lookbook"
                                className="hover:text-[#111111] transition-colors"
                            >
                                Lookbook
                            </a>
                            <a
                                href="/#sneakers"
                                className="hover:text-[#111111] transition-colors"
                            >
                                Sneakers
                            </a>
                        </nav>

                        {/* Kanan: Bag */}
                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={() => setIsBagOpen(true)}
                                className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.15em] font-medium text-[#111111] hover:opacity-70 transition-opacity cursor-pointer"
                            >
                                <span>Bag</span>
                                <span className="text-[#7A7873]">({bagCount})</span>
                            </button>
                        </div>
                    </div>
                </header>

                <main className="flex-1">
                    {children}

                    {/* FAQ TERPISAH DI LUAR KOTAK FOOTER */}
                    {isHomePage && (
                        <section
                            id="faq"
                            className="mx-auto max-w-[1440px] border-t border-[#E5E5E5] px-6 py-16 md:px-10 md:py-20"
                        >
                            <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
                                <div className="md:col-span-4 space-y-2">
                                    <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#7A7873]">
                                        Support & Informasi
                                    </span>
                                    <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                        FAQ
                                    </h2>
                                    <p className="text-xs leading-relaxed text-[#7A7873] max-w-xs">
                                        Pertanyaan umum seputar keaslian arsip, pengiriman, dan penukaran ukuran.
                                    </p>
                                </div>

                                <div className="md:col-span-8 divide-y divide-[#E5E5E5] border-t border-b border-[#E5E5E5]">
                                    {faqs.map((item, idx) => {
                                        const isOpen = openFaqIndex === idx;
                                        return (
                                            <div key={idx} className="py-4">
                                                <button
                                                    type="button"
                                                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                                                    className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
                                                >
                                                    <span className="text-xs sm:text-sm font-medium uppercase tracking-[0.08em] text-[#111111]">
                                                        {item.question}
                                                    </span>
                                                    <span className="text-sm text-[#7A7873]">
                                                        {isOpen ? '−' : '+'}
                                                    </span>
                                                </button>
                                                {isOpen && (
                                                    <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#7A7873] max-w-2xl">
                                                        {item.answer}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </section>
                    )}
                </main>

                {/* FOOTER CARD: HANYA ABOUT & KONTAK (WARNA WARM STONE EDITORIAL) */}
                <footer className="mx-auto w-full max-w-[1440px] px-4 pb-10 pt-12 md:px-10 md:pt-20">
                    <div className="overflow-hidden rounded-3xl border border-[#DCD9D2] bg-[#EAE8E3] text-[#111111]">
                        {/* Bagian Utama */}
                        <div className="relative px-7 py-10 md:px-12 md:py-12">
                            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-8">
                                {/* Kolom Kiri: Brand & Direct WhatsApp Submit */}
                                <div className="lg:col-span-5 space-y-5">
                                    <div>
                                        <Link
                                            href="/"
                                            className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-[0.18em] uppercase text-[#111111]"
                                        >
                                            KALDA
                                        </Link>
                                        <p className="mt-1.5 text-xs text-[#6E6C67]">
                                            Jakarta Studio Archive — Kurasi Alas Kaki Pilihan.
                                        </p>
                                    </div>

                                    <div className="space-y-2 pt-1">
                                        <p className="text-xs font-medium text-[#111111]">
                                            Tanya Langsung via WhatsApp
                                        </p>
                                        <p className="text-[11px] leading-relaxed text-[#6E6C67] max-w-sm">
                                            Tulis pertanyaan ukuran atau ketersediaan artikel, lalu klik submit untuk langsung terhubung ke WhatsApp studio.
                                        </p>
                                    </div>

                                    {/* Input Pill + Tombol Submit WA */}
                                    <form
                                        onSubmit={handleWhatsAppSubmit}
                                        className="flex max-w-sm items-center rounded-full border border-[#D4D1C9] bg-[#FFFFFF] p-1.5 pl-4"
                                    >
                                        <input
                                            type="text"
                                            value={waMessage}
                                            onChange={(e) => setWaMessage(e.target.value)}
                                            placeholder="Tulis pesan untuk WhatsApp..."
                                            className="w-full bg-transparent text-xs text-[#111111] placeholder:text-[#8C8982] focus:outline-none"
                                        />
                                        <button
                                            type="submit"
                                            className="shrink-0 rounded-full bg-[#111111] px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F5F5F4] hover:opacity-85 transition-opacity cursor-pointer"
                                        >
                                            Submit
                                        </button>
                                    </form>
                                </div>

                                {/* Kolom Kanan: About & Kontak */}
                                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-8 lg:pl-8">
                                    {/* Kolom About */}
                                    <div id="about" className="space-y-3">
                                        <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#111111]">
                                            About
                                        </h3>
                                        <p className="text-xs leading-relaxed text-[#6E6C67]">
                                            KALDA adalah ruang arsip dan kurasi sepatu kontemporer di Jakarta yang mengedepankan siluet minimalis, material pilihan, serta inspeksi autentikasi ketat pada setiap rilisan.
                                        </p>
                                        <ul className="space-y-1.5 pt-1 text-[11px] text-[#4A4844]">
                                            <li>• Kurasi & Autentikasi Studio</li>
                                            <li>• Jakarta Selatan, Indonesia</li>
                                            <li>• Currency — IDR</li>
                                        </ul>
                                    </div>

                                    {/* Kolom Kontak */}
                                    <div id="contact" className="space-y-3">
                                        <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#111111]">
                                            Kontak
                                        </h3>
                                        <ul className="space-y-2.5 text-xs text-[#6E6C67]">
                                            <li>
                                                <a
                                                    href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Halo KALDA Studio, saya ingin bertanya mengenai koleksi/pesanan.')}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1.5 font-medium text-[#111111] hover:underline"
                                                >
                                                    <span>WhatsApp: +62 831 7171 5438</span>
                                                    <span>↗</span>
                                                </a>
                                            </li>
                                            <li>
                                                <a
                                                    href="mailto:studio@kalda-archive.id"
                                                    className="hover:text-[#111111] transition-colors"
                                                >
                                                    Email: studio@kalda-archive.id
                                                </a>
                                            </li>
                                            <li>Senin – Sabtu, 10:00 – 19:00 WIB</li>
                                            <li>Kunjungan Studio dengan Janji Temu</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Baris Bawah Putih/Terang di Dalam Card */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-t border-[#DCD9D2] bg-[#FFFFFF] px-7 py-4 md:px-12 text-[11px] text-[#7A7873]">
                            <span>
                                © {new Date().getFullYear()} KALDA — Jakarta Studio Archive. All Rights Reserved.
                            </span>
                            <span className="uppercase tracking-[0.14em] text-[10px] font-medium text-[#111111]">
                                Jakarta • Indonesia
                            </span>
                        </div>
                    </div>
                </footer>

                <BagDrawer open={isBagOpen} onClose={() => setIsBagOpen(false)} />
            </div>
        </BagDrawerContext.Provider>
    );
}