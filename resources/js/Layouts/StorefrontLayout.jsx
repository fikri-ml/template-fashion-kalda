import { Link, router, useForm, usePage } from '@inertiajs/react';
import { createContext, useContext, useEffect, useState } from 'react';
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

const WHATSAPP_NUMBER = '6283171715438';

const ANNOUNCEMENT_TONES = {
    ink: 'border-[#2A2A2A] bg-[#111111] text-[#F5F5F4]',
    stone: 'border-[#DCD9D2] bg-[#EAE8E3] text-[#111111]',
    olive: 'border-[#4D5A45] bg-[#5C6B52] text-[#F5F5F4]',
    surface: 'border-[#E5E5E5] bg-[#FFFFFF] text-[#111111]',
};

export default function StorefrontLayout({ children, homeSections = [] }) {
    const { bag, auth, siteSettings, announcements = [] } = usePage().props;
    const { url } = usePage();
    const user = auth?.user ?? null;

    const brand = siteSettings?.brand ?? {};
    const contact = siteSettings?.contact ?? {};
    const activeAnnouncement = Array.isArray(announcements) && announcements.length > 0 ? announcements[0] : null;
    const whatsappNumber = contact.whatsapp_number || WHATSAPP_NUMBER;
    const whatsappDisplay = contact.whatsapp_display || '+62 831 7171 5438';
    const whatsappDefaultMessage =
        contact.whatsapp_default_message ||
        'Halo KALDA Studio, saya ingin bertanya mengenai koleksi/pesanan.';
    const studioEmail = contact.email || 'studio@kalda-archive.id';
    const faqSection = Array.isArray(homeSections)
        ? homeSections.find((s) => s.section_key === 'faq_list')
        : null;
    const activeFaqs =
        faqSection?.payload_json?.items?.length > 0 ? faqSection.payload_json.items : faqs;

    const [isBagOpen, setIsBagOpen] = useState(false);
    const [isLoginOpen, setIsLoginOpen] = useState(false);
    const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
    const [registerStep, setRegisterStep] = useState('form'); // 'form' | 'otp'
    const [otpCountdown, setOtpCountdown] = useState(300);
    const [otpNotice, setOtpNotice] = useState('');
    const [otpError, setOtpError] = useState('');
    const [resendingOtp, setResendingOtp] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
    const [openFaqIndex, setOpenFaqIndex] = useState(0);
    const [waMessage, setWaMessage] = useState('');
    const bagCount = bag?.count ?? 0;

    const isHomePage = url === '/' || url.startsWith('/#');

    useEffect(() => {
        if (!isLoginOpen && !isAccountMenuOpen) {
            return undefined;
        }

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setIsLoginOpen(false);
                setIsAccountMenuOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isLoginOpen, isAccountMenuOpen]);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        role: 'customer',
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
        remember: false,
    });

    const otpForm = useForm({
        email: '',
        code: '',
    });

    const formatCountdown = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    };

    const handleRoleChange = (selectedRole) => {
        clearErrors();
        otpForm.clearErrors();
        setRegisterStep('form');
        setOtpNotice('');
        setOtpError('');
        setData('role', selectedRole);
        if (selectedRole === 'admin') {
            setAuthMode('login');
        }
    };

    const handleAuthModeSwitch = (mode) => {
        clearErrors();
        otpForm.clearErrors();
        setRegisterStep('form');
        setOtpNotice('');
        setOtpError('');
        setAuthMode(mode);
    };

    const handleAuthSubmit = (e) => {
        e.preventDefault();

        if (data.role === 'customer' && authMode === 'register') {
            post('/register/send-otp', {
                preserveScroll: true,
                onSuccess: () => {
                    otpForm.clearErrors();
                    otpForm.setData({ email: data.email, code: '' });
                    setRegisterStep('otp');
                    setOtpCountdown(300);
                    setOtpError('');
                    setOtpNotice(`Kode OTP 6 digit telah dikirim ke ${data.email}.`);
                },
            });

            return;
        }

        post('/login', {
            preserveScroll: true,
            onSuccess: () => {
                reset('password', 'password_confirmation');
                setAuthMode('login');
                setRegisterStep('form');
                setShowPassword(false);
                setIsLoginOpen(false);
            },
        });
    };

    const handleOtpVerifySubmit = (e) => {
        e.preventDefault();
        setOtpError('');
        otpForm.post('/register/verify-otp', {
            preserveScroll: true,
            onSuccess: () => {
                reset('name', 'email', 'password', 'password_confirmation');
                otpForm.reset();
                setAuthMode('login');
                setRegisterStep('form');
                setOtpNotice('');
                setOtpError('');
                setShowPassword(false);
                setIsLoginOpen(false);
            },
        });
    };

    const handleOtpResend = () => {
        if (!otpForm.data.email || resendingOtp) {
            return;
        }

        setResendingOtp(true);
        otpForm.clearErrors();
        setOtpNotice('');
        setOtpError('');

        router.post(
            '/register/resend-otp',
            { email: otpForm.data.email },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setOtpCountdown(300);
                    setOtpNotice(`Kode OTP baru telah dikirim ke ${otpForm.data.email}.`);
                },
                onError: (err) => {
                    if (err?.email) {
                        setOtpError(err.email);
                    } else {
                        setOtpError('Gagal mengirim ulang kode OTP. Silakan coba lagi.');
                    }
                },
                onFinish: () => setResendingOtp(false),
            },
        );
    };

    const handleLogout = () => {
        setIsAccountMenuOpen(false);
        router.post('/logout', {}, { preserveScroll: true });
    };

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

    const userInitials = user?.name
        ? user.name
              .split(' ')
              .map((n) => n[0])
              .slice(0, 2)
              .join('')
              .toUpperCase()
        : '';

    const isRegisteringUser = data.role === 'customer' && authMode === 'register';

    useEffect(() => {
        if (!isLoginOpen || !isRegisteringUser || registerStep !== 'otp' || otpCountdown <= 0) {
            return undefined;
        }

        const timer = window.setInterval(() => {
            setOtpCountdown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);

        return () => window.clearInterval(timer);
    }, [isLoginOpen, isRegisteringUser, registerStep, otpCountdown]);

    return (
        <BagDrawerContext.Provider
            value={{
                openBag: () => setIsBagOpen(true),
                closeBag: () => setIsBagOpen(false),
            }}
        >
            <div className="min-h-screen bg-[#F5F5F4] text-[#111111] flex flex-col">
                {activeAnnouncement && (
                    <div
                        className={`border-b px-4 py-2 text-center text-[11px] tracking-[0.12em] ${
                            ANNOUNCEMENT_TONES[activeAnnouncement.bg_tone] || ANNOUNCEMENT_TONES.ink
                        }`}
                    >
                        <span className="font-medium uppercase">{activeAnnouncement.title}</span>
                        {activeAnnouncement.link_label && activeAnnouncement.link_url && (
                            <a
                                href={activeAnnouncement.link_url}
                                className="ml-3 underline underline-offset-4 hover:opacity-80"
                            >
                                {activeAnnouncement.link_label}
                            </a>
                        )}
                    </div>
                )}

                <header className="sticky top-0 z-40 border-b border-[#E5E5E5] bg-[#F5F5F4]/95 backdrop-blur-sm">
                    <div className="grid h-16 w-full grid-cols-[1fr_auto_1fr] items-center px-6 md:px-10">
                        {/* Kiri: KALDA */}
                        <div className="flex justify-start">
                            <Link
                                href="/"
                                className="font-[family-name:var(--font-display)] text-2xl md:text-3xl font-semibold tracking-[0.18em] uppercase text-[#111111]"
                            >
                                {brand.name || 'KALDA'}
                            </Link>
                        </div>

                        {/* Tengah: Lookbook, Sneakers, About, FAQ */}
                        <nav className="flex items-center justify-center gap-6 sm:gap-9 text-xs uppercase tracking-[0.16em] text-[#7A7873]">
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
                            <a
                                href="/#about"
                                className="hover:text-[#111111] transition-colors"
                            >
                                About
                            </a>
                            <a
                                href="/#faq"
                                className="hidden sm:inline-block hover:text-[#111111] transition-colors"
                            >
                                FAQ
                            </a>
                        </nav>

                        {/* Kanan: Bag & Login Pill Button */}
                        <div className="flex items-center justify-end gap-4 sm:gap-5">
                            <button
                                type="button"
                                onClick={() => setIsBagOpen(true)}
                                className="flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] font-medium text-[#111111] hover:opacity-70 transition-opacity cursor-pointer"
                            >
                                <span>Bag</span>
                                <span className="text-[#7A7873]">({bagCount})</span>
                            </button>

                            {/* Tombol Login / Akun */}
                            <div className="relative">
                                {user ? (
                                    <button
                                        type="button"
                                        onClick={() => setIsAccountMenuOpen((prev) => !prev)}
                                        aria-label="Akun Pengguna"
                                        className="flex items-center gap-2 rounded-full border border-[#D4D1C9] bg-[#EAE8E3] py-1 pl-1.5 pr-3 text-[#111111] hover:border-[#111111] transition-all cursor-pointer"
                                    >
                                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] text-[10px] font-semibold tracking-wider text-[#F5F5F4]">
                                            {userInitials}
                                        </span>
                                        <span className="hidden md:inline-block max-w-[90px] truncate text-[11px] font-medium tracking-wide">
                                            {user.name.split(' ')[0]}
                                        </span>
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            viewBox="0 0 20 20"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.75"
                                            className={`h-3.5 w-3.5 text-[#7A7873] transition-transform ${
                                                isAccountMenuOpen ? 'rotate-180' : ''
                                            }`}
                                        >
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 7.5L10 12.5L15 7.5" />
                                        </svg>
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            clearErrors();
                                            otpForm.clearErrors();
                                            setAuthMode('login');
                                            setRegisterStep('form');
                                            setOtpNotice('');
                                            setShowPassword(false);
                                            setIsLoginOpen(true);
                                        }}
                                        aria-label="Masuk ke Akun"
                                        className="group flex items-center gap-2 rounded-full border border-[#D4D1C9] bg-[#EAE8E3]/80 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.15em] text-[#111111] hover:border-[#111111] hover:bg-[#111111] hover:text-[#F5F5F4] transition-all cursor-pointer"
                                    >
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.75"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="h-3.5 w-3.5 transition-transform group-hover:scale-105"
                                        >
                                            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                                            <circle cx="12" cy="7" r="4" />
                                        </svg>
                                        <span className="hidden sm:inline-block">Sign In</span>
                                    </button>
                                )}

                                {/* Dropdown jika sudah login */}
                                {user && isAccountMenuOpen && (
                                    <div className="absolute right-0 mt-3 w-60 rounded-2xl border border-[#DCD9D2] bg-[#F5F5F4] p-4 shadow-lg z-50">
                                        <div className="border-b border-[#E5E5E5] pb-3 mb-3 space-y-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="text-xs font-semibold text-[#111111] truncate">
                                                    {user.name}
                                                </p>
                                                <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#F5F5F4]">
                                                    {user.role === 'admin' ? 'Admin' : 'User'}
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-[#7A7873] truncate">
                                                {user.email}
                                            </p>
                                        </div>

                                        {user.role === 'admin' && (
                                            <Link
                                                href="/admin/products"
                                                onClick={() => setIsAccountMenuOpen(false)}
                                                className="flex items-center justify-between w-full pb-2.5 mb-2.5 border-b border-[#E5E5E5] text-left text-[11px] font-medium uppercase tracking-[0.16em] text-[#111111] hover:opacity-70 transition-opacity"
                                            >
                                                <span>Admin Dashboard</span>
                                                <span>↗</span>
                                            </Link>
                                        )}

                                        <button
                                            type="button"
                                            onClick={handleLogout}
                                            className="flex items-center justify-between w-full text-left text-[11px] font-medium uppercase tracking-[0.16em] text-red-700 hover:opacity-70 transition-opacity cursor-pointer"
                                        >
                                            <span>Logout</span>
                                            <span>→</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </header>

                <main className="flex-1">
                    {children}

                    {isHomePage && (
                        <>
                            {/* SECTION ABOUT */}
                            <section
                                id="about"
                                className="scroll-mt-24 mx-auto max-w-[1440px] border-t border-[#E5E5E5] px-6 py-20 md:px-12 md:py-28"
                            >
                                <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:gap-12 items-start">
                                    <div className="md:col-span-4 space-y-3">
                                        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#7A7873]">
                                            01 / Archive
                                        </span>
                                        <h2 className="font-[family-name:var(--font-display)] text-3xl md:text-4xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                            About KALDA
                                        </h2>
                                    </div>

                                    <div className="md:col-span-8 space-y-6 text-sm md:text-base leading-relaxed text-[#7A7873]">
                                        <p className="font-medium text-[#111111] text-base md:text-lg leading-relaxed">
                                            KALDA adalah ruang arsip dan kurasi sepatu kontemporer di Jakarta yang mengedepankan siluet minimalis, material pilihan, serta inspeksi autentikasi ketat pada setiap rilisan.
                                        </p>
                                        <p>
                                            Setiap koleksi dikurasi secara mendalam untuk menjembatani fungsi harian dengan estetika arsitektural yang tak lekang oleh waktu.
                                        </p>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-[#E5E5E5] pt-8 text-xs uppercase tracking-[0.14em] text-[#111111]">
                                            <div className="space-y-1.5">
                                                <span className="block text-[11px] text-[#7A7873]">
                                                    Standar
                                                </span>
                                                <p className="font-semibold">Kurasi & Autentikasi</p>
                                            </div>
                                            <div className="space-y-1.5">
                                                <span className="block text-[11px] text-[#7A7873]">
                                                    Lokasi
                                                </span>
                                                <p className="font-semibold">Jakarta Selatan</p>
                                            </div>
                                            <div className="space-y-1.5">
                                                <span className="block text-[11px] text-[#7A7873]">
                                                    Transaksi
                                                </span>
                                                <p className="font-semibold">Currency — IDR</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* SECTION FAQ */}
                            <section
                                id="faq"
                                className="scroll-mt-24 mx-auto max-w-[1440px] border-t border-[#E5E5E5] px-6 py-20 md:px-12 md:py-28"
                            >
                                <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:gap-12 items-start">
                                    <div className="md:col-span-4 space-y-3">
                                        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#7A7873]">
                                            02 / Support
                                        </span>
                                        <h2 className="font-[family-name:var(--font-display)] text-3xl md:text-4xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                            FAQ
                                        </h2>
                                        <p className="text-sm leading-relaxed text-[#7A7873] max-w-sm pt-1">
                                            Pertanyaan umum seputar keaslian arsip, pengiriman, dan penukaran ukuran.
                                        </p>
                                    </div>

                                    <div className="md:col-span-8 divide-y divide-[#E5E5E5] border-t border-b border-[#E5E5E5]">
                                        {activeFaqs.map((item, idx) => {
                                            const isOpen = openFaqIndex === idx;
                                            return (
                                                <div key={idx} className="py-5 md:py-6">
                                                    <button
                                                        type="button"
                                                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                                                        className="flex w-full items-center justify-between gap-6 text-left cursor-pointer"
                                                    >
                                                        <span className="text-sm md:text-base font-medium uppercase tracking-[0.08em] text-[#111111]">
                                                            {item.question}
                                                        </span>
                                                        <span className="text-lg font-light text-[#7A7873]">
                                                            {isOpen ? '−' : '+'}
                                                        </span>
                                                    </button>
                                                    {isOpen && (
                                                        <p className="mt-3.5 text-sm leading-relaxed text-[#7A7873] max-w-2xl">
                                                            {item.answer}
                                                        </p>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </section>
                        </>
                    )}
                </main>

                {/* FOOTER CARD */}
                <footer className="mx-auto w-full max-w-[1440px] px-4 pb-12 pt-16 md:px-12 md:pt-24">
                    <div className="overflow-hidden rounded-[2rem] border border-[#DCD9D2] bg-[#EAE8E3] text-[#111111]">
                        {/* Bagian Utama */}
                        <div className="px-8 py-14 md:px-16 md:py-16">
                            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-12 items-start">
                                {/* Kolom Kiri: Brand & Direct WhatsApp Submit */}
                                <div className="lg:col-span-6 space-y-6">
                                    <div>
                                        <Link
                                            href="/"
                                            className="font-[family-name:var(--font-display)] text-3xl md:text-4xl font-bold tracking-[0.18em] uppercase text-[#111111]"
                                        >
                                            KALDA
                                        </Link>
                                        <p className="mt-2 text-sm text-[#6E6C67]">
                                            Jakarta Studio Archive — Kurasi Alas Kaki Pilihan.
                                        </p>
                                    </div>

                                    <div className="space-y-2 pt-2">
                                        <p className="text-sm font-semibold text-[#111111]">
                                            Tanya Langsung via WhatsApp
                                        </p>
                                        <p className="text-xs md:text-sm leading-relaxed text-[#6E6C67] max-w-md">
                                            Tulis pertanyaan ukuran atau ketersediaan artikel, lalu klik submit untuk langsung terhubung ke WhatsApp studio.
                                        </p>
                                    </div>

                                    {/* Input Pill + Tombol Submit WA */}
                                    <form
                                        onSubmit={handleWhatsAppSubmit}
                                        className="flex max-w-lg items-center rounded-full border border-[#D4D1C9] bg-[#FFFFFF] p-2 pl-5 shadow-2xs"
                                    >
                                        <input
                                            type="text"
                                            value={waMessage}
                                            onChange={(e) => setWaMessage(e.target.value)}
                                            placeholder="Tulis pesan untuk WhatsApp..."
                                            className="w-full bg-transparent text-sm text-[#111111] placeholder:text-[#8C8982] focus:outline-none"
                                        />
                                        <button
                                            type="submit"
                                            className="shrink-0 rounded-full bg-[#111111] px-7 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-[#F5F5F4] hover:opacity-85 transition-opacity cursor-pointer"
                                        >
                                            Submit
                                        </button>
                                    </form>
                                </div>

                                {/* Kolom Kanan: Kontak & Studio */}
                                <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-10 lg:pl-10 lg:pt-2">
                                    {/* Kolom Kontak */}
                                    <div id="contact" className="space-y-4">
                                        <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#111111]">
                                            Kontak
                                        </h3>
                                        <ul className="space-y-3 text-sm text-[#6E6C67]">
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
                                        </ul>
                                    </div>

                                    {/* Kolom Studio & Operasional */}
                                    <div className="space-y-4">
                                        <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#111111]">
                                            Studio
                                        </h3>
                                        <ul className="space-y-3 text-sm text-[#6E6C67]">
                                            <li>Jakarta Selatan, Indonesia</li>
                                            <li>Senin – Sabtu, 10:00 – 19:00 WIB</li>
                                            <li>Kunjungan Studio dengan Janji Temu</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Baris Bawah Putih/Terang di Dalam Card */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-t border-[#DCD9D2] bg-[#FFFFFF] px-8 py-5 md:px-16 text-xs text-[#7A7873]">
                            <span>
                                © {new Date().getFullYear()} KALDA — Jakarta Studio Archive. All Rights Reserved.
                            </span>
                            <span className="uppercase tracking-[0.16em] text-[11px] font-semibold text-[#111111]">
                                Jakarta • Indonesia
                            </span>
                        </div>
                    </div>
                </footer>

                {/* MODAL POPUP LOGIN & REGISTER (EDITORIAL 2-COLUMN DESIGN) */}
                {isLoginOpen && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/55 backdrop-blur-sm p-4 overflow-y-auto"
                        onClick={() => setIsLoginOpen(false)}
                    >
                        <div
                            className="relative my-auto grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-[2rem] border border-[#DCD9D2] bg-[#F5F5F4] text-[#111111] shadow-2xl md:grid-cols-12"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Kolom Kiri: Editorial Brand Panel */}
                            <div className="hidden md:flex md:col-span-5 flex-col justify-between bg-[#181817] p-9 text-[#F5F5F4]">
                                <div className="space-y-4">
                                    <span className="inline-block rounded-full border border-[#32322F] bg-[#242422] px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#D6D4CF]">
                                        {data.role === 'admin' ? 'Staff Portal' : 'Member Archive'}
                                    </span>
                                    <h3 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-[0.18em] uppercase text-[#F5F5F4]">
                                        KALDA
                                    </h3>
                                    <p className="text-xs leading-relaxed text-[#A3A19C]">
                                        {data.role === 'admin'
                                            ? 'Akses khusus kurator dan tim studio untuk manajemen katalog, lookbook, serta pesanan.'
                                            : 'Akses personal untuk menyimpan riwayat transaksi, pelacakan pengiriman, dan rilis arsip pilihan.'}
                                    </p>
                                </div>

                                <div className="space-y-4 border-t border-[#2E2E2B] pt-6">
                                    <div className="space-y-1.5 text-[11px] text-[#A3A19C]">
                                        <p className="font-medium text-[#F5F5F4]">Jakarta Studio Archive</p>
                                        <p>Autentikasi Terverifikasi • IDR</p>
                                    </div>
                                </div>
                            </div>

                            {/* Kolom Kanan: Form Auth */}
                            <div className="relative md:col-span-7 p-7 sm:p-9 md:p-10">
                                {/* Tombol Tutup */}
                                <button
                                    type="button"
                                    onClick={() => setIsLoginOpen(false)}
                                    aria-label="Tutup modal"
                                    className="absolute right-6 top-6 flex h-9 w-9 items-center justify-center rounded-full border border-[#DCD9D2] bg-[#FFFFFF] text-[#7A7873] hover:border-[#111111] hover:text-[#111111] transition-colors cursor-pointer"
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.75"
                                        className="h-4 w-4"
                                    >
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>

                                <div className="space-y-1.5 mb-6 pr-8">
                                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#7A7873]">
                                        {data.role === 'admin' ? 'Administrator Access' : 'Customer Access'}
                                    </span>
                                    <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                        {isRegisteringUser
                                            ? registerStep === 'otp'
                                                ? 'Verifikasi OTP'
                                                : 'Create Account'
                                            : 'Sign In'}
                                    </h2>
                                    <p className="text-xs leading-relaxed text-[#7A7873]">
                                        {data.role === 'admin'
                                            ? 'Masuk menggunakan kredensial admin studio.'
                                            : isRegisteringUser
                                              ? registerStep === 'otp'
                                                  ? `Masukkan kode 6 digit yang dikirim ke ${otpForm.data.email}.`
                                                  : 'Lengkapi data di bawah untuk menerima kode verifikasi OTP via email.'
                                              : 'Masukkan email dan kata sandi akun Anda.'}
                                    </p>
                                </div>

                                {/* Switcher Pilihan Role: User vs Admin */}
                                <div className="mb-6 grid grid-cols-2 rounded-full border border-[#DCD9D2] bg-[#EAE8E3] p-1">
                                    <button
                                        type="button"
                                        onClick={() => handleRoleChange('customer')}
                                        className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[11px] font-semibold uppercase tracking-[0.15em] transition-all cursor-pointer ${
                                            data.role === 'customer'
                                                ? 'bg-[#111111] text-[#F5F5F4] shadow-2xs'
                                                : 'text-[#6E6C67] hover:text-[#111111]'
                                        }`}
                                    >
                                        <span>User</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleRoleChange('admin')}
                                        className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[11px] font-semibold uppercase tracking-[0.15em] transition-all cursor-pointer ${
                                            data.role === 'admin'
                                                ? 'bg-[#111111] text-[#F5F5F4] shadow-2xs'
                                                : 'text-[#6E6C67] hover:text-[#111111]'
                                        }`}
                                    >
                                        <span>Admin</span>
                                    </button>
                                </div>

                                {isRegisteringUser && registerStep === 'otp' ? (
                                    <form onSubmit={handleOtpVerifySubmit} className="space-y-4">
                                        {otpNotice && (
                                            <div className="rounded-xl border border-[#DCD9D2] bg-[#EAE8E3]/70 px-4 py-2.5 text-[11px] text-[#111111]">
                                                {otpNotice}
                                            </div>
                                        )}

                                        {otpError && (
                                            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-[11px] text-red-700">
                                                {otpError}
                                            </div>
                                        )}

                                        <div>
                                            <div className="mb-1.5 flex items-center justify-between">
                                                <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111]">
                                                    Kode OTP 6 Digit
                                                </label>
                                                <span className="text-[11px] font-medium text-[#7A7873]">
                                                    {otpCountdown > 0
                                                        ? `Berlaku ${formatCountdown(otpCountdown)}`
                                                        : 'Kode kedaluwarsa'}
                                                </span>
                                            </div>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                autoComplete="one-time-code"
                                                maxLength={6}
                                                required
                                                value={otpForm.data.code}
                                                onChange={(e) =>
                                                    otpForm.setData('code', e.target.value.replace(/\D/g, '').slice(0, 6))
                                                }
                                                placeholder="000000"
                                                className="w-full rounded-xl border border-[#D4D1C9] bg-[#FFFFFF] py-3.5 px-4 text-center font-mono text-lg font-semibold tracking-[0.35em] text-[#111111] placeholder:text-[#C4C1B9] focus:border-[#111111] focus:outline-none"
                                            />
                                            {(otpForm.errors.code || otpForm.errors.email) && (
                                                <p className="mt-1.5 text-[11px] text-red-600">
                                                    {otpForm.errors.code || otpForm.errors.email}
                                                </p>
                                            )}
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={otpForm.processing || otpForm.data.code.length !== 6}
                                            className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#111111] py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#F5F5F4] hover:opacity-85 transition-opacity cursor-pointer disabled:opacity-50"
                                        >
                                            <span>
                                                {otpForm.processing ? 'Memverifikasi...' : 'VERIFIKASI & DAFTAR'}
                                            </span>
                                            {!otpForm.processing && <span>→</span>}
                                        </button>

                                        <div className="flex items-center justify-between pt-1 text-[11px]">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    otpForm.clearErrors();
                                                    setOtpNotice('');
                                                    setRegisterStep('form');
                                                }}
                                                className="text-[#7A7873] underline underline-offset-4 hover:text-[#111111] cursor-pointer"
                                            >
                                                ← Ubah data daftar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleOtpResend}
                                                disabled={resendingOtp}
                                                className="font-semibold uppercase tracking-[0.12em] text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer disabled:opacity-50"
                                            >
                                                {resendingOtp ? 'Mengirim...' : 'KIRIM ULANG KODE'}
                                            </button>
                                        </div>
                                    </form>
                                ) : (
                                <form onSubmit={handleAuthSubmit} className="space-y-4">
                                    {/* Input Nama (Hanya tampil saat Register User) */}
                                    {isRegisteringUser && (
                                        <div>
                                            <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] mb-1.5">
                                                Nama Lengkap
                                            </label>
                                            <div className="relative">
                                                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[#8C8982]">
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="1.6"
                                                        className="h-4 w-4"
                                                    >
                                                        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                                                        <circle cx="12" cy="7" r="4" />
                                                    </svg>
                                                </span>
                                                <input
                                                    type="text"
                                                    required
                                                    value={data.name}
                                                    onChange={(e) => setData('name', e.target.value)}
                                                    placeholder="Nama lengkap Anda"
                                                    className="w-full rounded-xl border border-[#D4D1C9] bg-[#FFFFFF] py-3 pl-10 pr-4 text-xs text-[#111111] placeholder:text-[#8C8982] focus:border-[#111111] focus:outline-none"
                                                />
                                            </div>
                                            {errors.name && (
                                                <p className="mt-1.5 text-[11px] text-red-600">
                                                    {errors.name}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    <div>
                                        <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] mb-1.5">
                                            Email
                                        </label>
                                        <div className="relative">
                                            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[#8C8982]">
                                                <svg
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="1.6"
                                                    className="h-4 w-4"
                                                >
                                                    <rect width="20" height="16" x="2" y="4" rx="2" />
                                                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                                </svg>
                                            </span>
                                            <input
                                                type="email"
                                                required
                                                value={data.email}
                                                onChange={(e) => setData('email', e.target.value)}
                                                placeholder={
                                                    data.role === 'admin'
                                                        ? 'admin@kalda.id'
                                                        : 'nama@email.com'
                                                }
                                                className="w-full rounded-xl border border-[#D4D1C9] bg-[#FFFFFF] py-3 pl-10 pr-4 text-xs text-[#111111] placeholder:text-[#8C8982] focus:border-[#111111] focus:outline-none"
                                            />
                                        </div>
                                        {errors.email && (
                                            <p className="mt-1.5 text-[11px] text-red-600">
                                                {errors.email}
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] mb-1.5">
                                            Password
                                        </label>
                                        <div className="relative">
                                            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[#8C8982]">
                                                <svg
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="1.6"
                                                    className="h-4 w-4"
                                                >
                                                    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                                                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                                </svg>
                                            </span>
                                            <input
                                                type={showPassword ? 'text' : 'password'}
                                                required
                                                value={data.password}
                                                onChange={(e) => setData('password', e.target.value)}
                                                placeholder="••••••••"
                                                className="w-full rounded-xl border border-[#D4D1C9] bg-[#FFFFFF] py-3 pl-10 pr-10 text-xs text-[#111111] placeholder:text-[#8C8982] focus:border-[#111111] focus:outline-none"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword((prev) => !prev)}
                                                aria-label={
                                                    showPassword
                                                        ? 'Sembunyikan password'
                                                        : 'Lihat password'
                                                }
                                                className="absolute inset-y-0 right-3 flex items-center text-[#8C8982] hover:text-[#111111] cursor-pointer"
                                            >
                                                {showPassword ? (
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="1.6"
                                                        className="h-4 w-4"
                                                    >
                                                        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                                                        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                                                        <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                                                        <line x1="2" x2="22" y1="2" y2="22" />
                                                    </svg>
                                                ) : (
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="1.6"
                                                        className="h-4 w-4"
                                                    >
                                                        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                                                        <circle cx="12" cy="12" r="3" />
                                                    </svg>
                                                )}
                                            </button>
                                        </div>
                                        {errors.password && (
                                            <p className="mt-1.5 text-[11px] text-red-600">
                                                {errors.password}
                                            </p>
                                        )}
                                    </div>

                                    {/* Konfirmasi Password (Hanya tampil saat Register User) */}
                                    {isRegisteringUser && (
                                        <div>
                                            <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] mb-1.5">
                                                Konfirmasi Password
                                            </label>
                                            <div className="relative">
                                                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[#8C8982]">
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="1.6"
                                                        className="h-4 w-4"
                                                    >
                                                        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                                                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                                    </svg>
                                                </span>
                                                <input
                                                    type={showPassword ? 'text' : 'password'}
                                                    required
                                                    value={data.password_confirmation}
                                                    onChange={(e) =>
                                                        setData('password_confirmation', e.target.value)
                                                    }
                                                    placeholder="••••••••"
                                                    className="w-full rounded-xl border border-[#D4D1C9] bg-[#FFFFFF] py-3 pl-10 pr-4 text-xs text-[#111111] placeholder:text-[#8C8982] focus:border-[#111111] focus:outline-none"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {!isRegisteringUser && (
                                        <div className="flex items-center justify-between text-xs text-[#7A7873] pt-0.5">
                                            <label className="inline-flex items-center gap-2 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={data.remember}
                                                    onChange={(e) => setData('remember', e.target.checked)}
                                                    className="rounded border-[#D4D1C9] text-[#111111] focus:ring-0"
                                                />
                                                <span>Ingat saya</span>
                                            </label>
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#111111] py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#F5F5F4] hover:opacity-85 transition-opacity cursor-pointer disabled:opacity-50"
                                    >
                                        <span>
                                            {processing
                                                ? 'Memproses...'
                                                : data.role === 'admin'
                                                  ? 'Masuk sebagai Admin'
                                                  : isRegisteringUser
                                                    ? 'KIRIM KODE OTP'
                                                    : 'Masuk sebagai User'}
                                        </span>
                                        {!processing && <span>→</span>}
                                    </button>
                                </form>
                                )}

                                {/* Link Toggle Login / Register (Hanya tampil saat role User) */}
                                {data.role === 'customer' && (
                                    <div className="mt-6 border-t border-[#E5E5E5] pt-4 text-center text-xs text-[#7A7873]">
                                        {authMode === 'login' ? (
                                            <p>
                                                Belum punya akun?{' '}
                                                <button
                                                    type="button"
                                                    onClick={() => handleAuthModeSwitch('register')}
                                                    className="font-semibold text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer"
                                                >
                                                    Daftar sekarang
                                                </button>
                                            </p>
                                        ) : (
                                            <p>
                                                Sudah punya akun?{' '}
                                                <button
                                                    type="button"
                                                    onClick={() => handleAuthModeSwitch('login')}
                                                    className="font-semibold text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer"
                                                >
                                                    Masuk di sini
                                                </button>
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                <BagDrawer open={isBagOpen} onClose={() => setIsBagOpen(false)} />
            </div>
        </BagDrawerContext.Provider>
    );
}