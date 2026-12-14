import { Link, router, useForm, usePage } from '@inertiajs/react';
import { Search, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import CartDrawer from '../Components/CartDrawer';
import OtpCodeInput from '../Components/OtpCodeInput';
import SearchOverlay from '../Components/SearchOverlay';
import { CartProvider, useCart } from '../Contexts/CartContext';
import { LanguageProvider, useLanguage } from '../Contexts/LanguageContext';
import { useFlashToasts, useToast } from '../Contexts/ToastContext';

export function useBagDrawer() {
    return useCart();
}

const WHATSAPP_NUMBER = '6283171715438';

const formatIdr = (amount) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(amount ?? 0);

const formatOrderDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
};

const buildLocationCode = (label) => {
    const value = typeof label === 'string' ? label.trim() : '';

    if (!value) {
        return 'JKT • ARC';
    }

    const segments = value
        .split(/[•|,·/–—-]/)
        .map((segment) => segment.trim())
        .filter(Boolean);

    const toCode = (segment) => {
        const words = segment.split(/\s+/).filter(Boolean);

        if (words.length === 1) {
            return words[0].slice(0, 3).toUpperCase();
        }

        return words
            .map((word) => word.charAt(0))
            .join('')
            .slice(0, 3)
            .toUpperCase();
    };

    return segments.slice(0, 2).map(toCode).join(' • ') || value.slice(0, 8).toUpperCase();
};

export default function StorefrontLayout({ children, homeSections = [] }) {
    return (
        <LanguageProvider>
            <CartProvider>
                <StorefrontLayoutContent homeSections={homeSections}>{children}</StorefrontLayoutContent>
            </CartProvider>
        </LanguageProvider>
    );
}

function StorefrontLayoutContent({ children, homeSections = [] }) {
    const pageProps = usePage().props;
    const { auth, siteSettings, flash } = pageProps;
    const { url } = usePage();
    const user = auth?.user ?? null;
    const { count: bagCount, openCart } = useCart();
    const { lang, setLang, t } = useLanguage();
    const { toast } = useToast();

    useFlashToasts(flash);

    const brand = siteSettings?.brand ?? {};
    const contact = siteSettings?.contact ?? {};
    const brandName = (brand.name || 'KALDA').trim() || 'KALDA';
    const whatsappNumber = contact.whatsapp_number || WHATSAPP_NUMBER;
    const whatsappDisplay = contact.whatsapp_display || '+62 831 7171 5438';
    const whatsappDefaultMessage =
        contact.whatsapp_default_message ||
        `Halo ${brandName} Studio, saya ingin bertanya mengenai koleksi/pesanan.`;
    const studioEmail = contact.email || 'studio@kalda-archive.id';
    const socialLinks = Array.isArray(contact.social_links) ? contact.social_links : [];
    const instagramLink = socialLinks.find(
        (link) =>
            typeof link?.url === 'string' &&
            (link.url.includes('instagram.com') || String(link?.label ?? '').toLowerCase().includes('instagram')),
    );
    const instagramUrl = instagramLink?.url || 'https://instagram.com/kalda.archive';
    const instagramHandle = instagramUrl.replace(/\/+$/, '').split('/').pop() || 'kalda.archive';

    const brandInitial = brandName.charAt(0).toUpperCase();
    const brandLogo =
        typeof siteSettings?.brand_logo === 'string' ? siteSettings.brand_logo.trim() : '';
    const locationLabel = (brand.location_label || '').trim() || 'Jakarta • Indonesia';
    const locationCode = buildLocationCode(brand.location_label);
    const aboutEyebrow = brand.about_eyebrow || t.about.eyebrow;
    const aboutHeading = brand.about_heading || brand.about_title || t.about.title;
    const aboutBody = brand.about_body || t.about.lead;
    const aboutSecondaryBody = brand.about_secondary_body || t.about.body;
    const copyrightText =
        brand.copyright_text || `${brandName} — Jakarta Studio Archive. ${t.footer.rights}`;

    const [isLoginOpen, setIsLoginOpen] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [isOrderHistoryOpen, setIsOrderHistoryOpen] = useState(false);
    const [trackOrderInput, setTrackOrderInput] = useState('');
    const [authMode, setAuthMode] = useState('login'); // 'login' | 'register' | 'forgot'
    const [registerStep, setRegisterStep] = useState('form'); // 'form' | 'otp'
    const [otpCountdown, setOtpCountdown] = useState(300);
    const [otpNotice, setOtpNotice] = useState('');
    const [otpDestination, setOtpDestination] = useState(null); // { channel: 'whatsapp' | 'email', email: string, phone: string }
    const [otpError, setOtpError] = useState('');
    const [resendingOtp, setResendingOtp] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(0);
    const [forgotStep, setForgotStep] = useState('request'); // 'request' | 'otp' | 'reset'
    const [forgotMaskedTarget, setForgotMaskedTarget] = useState('');
    const [forgotOtpCountdown, setForgotOtpCountdown] = useState(300);
    const [forgotResendCooldown, setForgotResendCooldown] = useState(0);
    const [forgotNotice, setForgotNotice] = useState('');
    const [forgotResending, setForgotResending] = useState(false);
    const [forgotShowPassword, setForgotShowPassword] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
    const [openFaqIndex, setOpenFaqIndex] = useState(0);
    const [waMessage, setWaMessage] = useState('');

    const looks = Array.isArray(pageProps?.looks) ? pageProps.looks : [];
    const sneakers = Array.isArray(pageProps?.featuredSneakers) ? pageProps.featuredSneakers : [];
    const isHomePage = url === '/' || url.startsWith('/#');

    useEffect(() => {
        const handleGlobalSearchShortcut = (event) => {
            const target = event.target;
            const isEditable =
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable);

            if ((event.key === '/' && !isEditable) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
                event.preventDefault();
                setIsSearchOpen(true);
            }
        };

        window.addEventListener('keydown', handleGlobalSearchShortcut);
        return () => window.removeEventListener('keydown', handleGlobalSearchShortcut);
    }, []);

    // Riwayat pesanan akun selalu berasal dari backend dan sudah difilter per user login.
    const orders = Array.isArray(user?.orders) ? user.orders : [];
    const ordersCount = Number.isFinite(Number(user?.orders_count))
        ? Number(user.orders_count)
        : orders.length;

    const handleTrackOrderSubmit = (e) => {
        e.preventDefault();
        const code = trackOrderInput.trim().toUpperCase();
        if (!code) return;
        setTrackOrderInput('');
        setIsOrderHistoryOpen(false);
        router.visit(`/orders/${encodeURIComponent(code)}`);
    };

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        role: 'customer',
        name: '',
        email: '',
        phone: '',
        otp_channel: 'whatsapp',
        password: '',
        password_confirmation: '',
        remember: false,
    });

    const otpForm = useForm({
        email: '',
        code: '',
    });

    const forgotRequestForm = useForm({
        identifier: '',
        otp_channel: 'whatsapp',
    });

    const forgotVerifyForm = useForm({
        identifier: '',
        otp: '',
    });

    const forgotResetForm = useForm({
        identifier: '',
        reset_token: '',
        password: '',
        password_confirmation: '',
    });

    const formatCountdown = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    };

    const formatWhatsAppTarget = (phone) => {
        const digits = String(phone ?? '').replace(/\D/g, '');

        if (!digits) {
            return '';
        }

        if (digits.startsWith('62')) {
            return `+${digits}`;
        }

        if (digits.startsWith('0')) {
            return `+62${digits.slice(1)}`;
        }

        if (digits.startsWith('8')) {
            return `+62${digits}`;
        }

        return `+${digits}`;
    };

    const otpTargetLabel = (destination) => {
        if (!destination) {
            return '';
        }

        return destination.channel === 'whatsapp'
            ? `WhatsApp ${formatWhatsAppTarget(destination.phone)}`
            : `Email ${destination.email}`;
    };

    const handleRoleChange = (selectedRole) => {
        clearErrors();
        otpForm.clearErrors();
        setRegisterStep('form');
        setOtpNotice('');
        setOtpDestination(null);
        setOtpError('');
        setResendCooldown(0);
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
        setOtpDestination(null);
        setOtpError('');
        setResendCooldown(0);
        setAuthMode(mode);
    };

    const handleOtpChannelChange = (channel) => {
        clearErrors('phone');
        setData('otp_channel', channel);
        setOtpNotice('');
    };

    const handleAuthSubmit = (e) => {
        e.preventDefault();

        if (data.role === 'customer' && authMode === 'register') {
            post('/register/send-otp', {
                preserveScroll: true,
                onSuccess: () => {
                    const destination = {
                        channel: data.otp_channel,
                        email: data.email,
                        phone: data.phone,
                    };

                    otpForm.clearErrors();
                    otpForm.setData({ email: data.email, code: '' });
                    setOtpDestination(destination);
                    setRegisterStep('otp');
                    setOtpCountdown(300);
                    setResendCooldown(60);
                    setOtpError('');
                    setOtpNotice(`Kode OTP 6 digit telah dikirim ke ${otpTargetLabel(destination)}.`);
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
                reset('name', 'email', 'phone', 'password', 'password_confirmation');
                otpForm.reset();
                setAuthMode('login');
                setRegisterStep('form');
                setOtpNotice('');
                setOtpDestination(null);
                setOtpError('');
                setResendCooldown(0);
                setShowPassword(false);
                setIsLoginOpen(false);
            },
        });
    };

    const handleOtpResend = () => {
        if (!otpForm.data.email || resendingOtp || resendCooldown > 0) {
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
                    setResendCooldown(60);
                    setOtpNotice(
                        `Kode OTP baru telah dikirim ke ${otpTargetLabel(otpDestination) || otpForm.data.email}.`
                    );
                },
                onError: (err) => {
                    if (err?.phone || err?.email) {
                        setOtpError(err.phone || err.email);
                    } else {
                        setOtpError('Gagal mengirim ulang kode OTP. Silakan coba lagi.');
                    }
                },
                onFinish: () => setResendingOtp(false),
            },
        );
    };

    const handleOtpEditData = () => {
        otpForm.clearErrors();
        setOtpNotice('');
        setOtpError('');
        setRegisterStep('form');
    };

    const resetForgotPasswordState = () => {
        forgotRequestForm.clearErrors();
        forgotVerifyForm.clearErrors();
        forgotResetForm.clearErrors();
        forgotRequestForm.reset();
        forgotVerifyForm.reset();
        forgotResetForm.reset();
        setForgotStep('request');
        setForgotMaskedTarget('');
        setForgotOtpCountdown(300);
        setForgotResendCooldown(0);
        setForgotNotice('');
        setForgotResending(false);
        setForgotShowPassword(false);
    };

    const openForgotPasswordFlow = () => {
        clearErrors();
        otpForm.clearErrors();
        resetForgotPasswordState();

        const prefilledEmail = typeof data.email === 'string' ? data.email.trim() : '';
        if (prefilledEmail) {
            forgotRequestForm.setData('identifier', prefilledEmail);
        }

        setAuthMode('forgot');
    };

    const handleForgotRequestSubmit = (e) => {
        e.preventDefault();
        setForgotNotice('');
        forgotRequestForm.post('/forgot-password/send-otp', {
            preserveScroll: true,
            onSuccess: (page) => {
                const payload = page?.props?.forgotPasswordFlash ?? {};
                const channel = payload.channel || forgotRequestForm.data.otp_channel;
                const maskedTarget = payload.masked_target || forgotRequestForm.data.identifier;
                const channelLabel = channel === 'whatsapp' ? 'WhatsApp' : 'Email';

                forgotVerifyForm.clearErrors();
                forgotVerifyForm.setData({
                    identifier: forgotRequestForm.data.identifier,
                    otp: '',
                });
                setForgotMaskedTarget(maskedTarget);
                setForgotStep('otp');
                setForgotOtpCountdown(300);
                setForgotResendCooldown(60);
                setForgotNotice(`Kode OTP 6 digit telah dikirim ke ${channelLabel} ${maskedTarget}.`);
            },
        });
    };

    const handleForgotVerifySubmit = (e) => {
        e.preventDefault();
        forgotVerifyForm.post('/forgot-password/verify-otp', {
            preserveScroll: true,
            onSuccess: (page) => {
                const payload = page?.props?.forgotPasswordFlash ?? {};
                const resetToken = typeof payload.reset_token === 'string' ? payload.reset_token : '';

                forgotResetForm.clearErrors();
                forgotResetForm.setData({
                    identifier: forgotVerifyForm.data.identifier,
                    reset_token: resetToken,
                    password: '',
                    password_confirmation: '',
                });
                setForgotNotice('');
                setForgotStep('reset');
            },
        });
    };

    const handleForgotResend = () => {
        if (forgotResending || forgotResendCooldown > 0 || !forgotRequestForm.data.identifier) {
            return;
        }

        setForgotResending(true);
        forgotVerifyForm.clearErrors();
        setForgotNotice('');

        router.post(
            '/forgot-password/send-otp',
            {
                identifier: forgotRequestForm.data.identifier,
                otp_channel: forgotRequestForm.data.otp_channel,
            },
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    const payload = page?.props?.forgotPasswordFlash ?? {};
                    const channel = payload.channel || forgotRequestForm.data.otp_channel;
                    const maskedTarget = payload.masked_target || forgotMaskedTarget;
                    const channelLabel = channel === 'whatsapp' ? 'WhatsApp' : 'Email';

                    setForgotMaskedTarget(maskedTarget);
                    setForgotOtpCountdown(300);
                    setForgotResendCooldown(60);
                    setForgotNotice(`Kode OTP baru telah dikirim ke ${channelLabel} ${maskedTarget}.`);
                },
                onFinish: () => setForgotResending(false),
            },
        );
    };

    const handleForgotResetSubmit = (e) => {
        e.preventDefault();
        forgotResetForm.post('/forgot-password/reset', {
            preserveScroll: true,
            onSuccess: () => {
                const usedIdentifier = forgotResetForm.data.identifier.trim();
                resetForgotPasswordState();
                clearErrors();
                setAuthMode('login');
                setData('role', 'customer');
                setData('password', '');
                if (usedIdentifier.includes('@')) {
                    setData('email', usedIdentifier);
                }
            },
        });
    };

    const handleLogout = () => {
        setIsAccountMenuOpen(false);
        router.post('/logout', {}, { preserveScroll: true });
    };

    const handleWhatsAppSubmit = (e) => {
        e.preventDefault();
        const text = waMessage.trim() ? waMessage.trim() : whatsappDefaultMessage;
        window.open(
            `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`,
            '_blank',
            'noopener,noreferrer'
        );
        setWaMessage('');
        toast({
            type: 'info',
            title: 'WHATSAPP',
            message: 'Pesan Anda disiapkan di WhatsApp.',
        });
    };

    const isForgotMode = data.role === 'customer' && authMode === 'forgot';
    const isRegisteringUser = data.role === 'customer' && authMode === 'register';

    useEffect(() => {
        if (!isAccountMenuOpen) {
            return undefined;
        }

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setIsAccountMenuOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isAccountMenuOpen]);

    useEffect(() => {
        if (!isLoginOpen || !isRegisteringUser || registerStep !== 'otp' || otpCountdown <= 0) {
            return undefined;
        }

        const timer = window.setInterval(() => {
            setOtpCountdown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);

        return () => window.clearInterval(timer);
    }, [isLoginOpen, isRegisteringUser, registerStep, otpCountdown]);

    useEffect(() => {
        if (!isLoginOpen || !isRegisteringUser || registerStep !== 'otp' || resendCooldown <= 0) {
            return undefined;
        }

        const timer = window.setInterval(() => {
            setResendCooldown((previous) => (previous > 0 ? previous - 1 : 0));
        }, 1000);

        return () => window.clearInterval(timer);
    }, [isLoginOpen, isRegisteringUser, registerStep, resendCooldown]);

    useEffect(() => {
        if (!isLoginOpen || !isForgotMode || forgotStep !== 'otp' || forgotOtpCountdown <= 0) {
            return undefined;
        }

        const timer = window.setInterval(() => {
            setForgotOtpCountdown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);

        return () => window.clearInterval(timer);
    }, [isLoginOpen, isForgotMode, forgotStep, forgotOtpCountdown]);

    useEffect(() => {
        if (!isLoginOpen || !isForgotMode || forgotStep !== 'otp' || forgotResendCooldown <= 0) {
            return undefined;
        }

        const timer = window.setInterval(() => {
            setForgotResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);

        return () => window.clearInterval(timer);
    }, [isLoginOpen, isForgotMode, forgotStep, forgotResendCooldown]);

    return (
        <div className="min-h-screen bg-[#F5F5F4] text-[#111111] flex flex-col">
                <header className="sticky top-4 z-40 w-full px-3 sm:px-4 md:px-8 pointer-events-none">
                    <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-2 md:gap-4">
                        {/* Kapsul 1 — Kiri: Brand KALDA */}
                        <Link
                            href="/"
                            aria-label={`${brandName} home`}
                            className="pointer-events-auto inline-flex items-center gap-3 rounded-full border border-black/15 bg-[#FFFFFF]/95 py-1.5 pl-2 pr-5 shadow-[0_8px_24px_rgba(17,17,17,0.06)] backdrop-blur-md transition-all hover:border-black/40"
                        >
                            <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#111111] text-[#F5F5F4]">
                                {brandLogo ? (
                                    <img
                                        src={brandLogo}
                                        alt={brandName}
                                        className="h-full w-full object-contain"
                                    />
                                ) : (
                                    <>
                                        <span
                                            aria-hidden="true"
                                            className="absolute left-1.5 top-1.5 h-[1px] w-2.5 bg-[#5C6B52]"
                                        />
                                        <span className="font-[family-name:var(--font-display)] text-sm font-bold leading-none tracking-[0.12em]">
                                            {brandInitial}
                                        </span>
                                        <span
                                            aria-hidden="true"
                                            className="absolute bottom-1.5 right-1.5 h-1 w-1 rounded-full bg-[#5C6B52]"
                                        />
                                    </>
                                )}
                            </span>
                            <span className="font-[family-name:var(--font-display)] text-base font-bold uppercase tracking-[0.26em] text-[#111111] md:text-lg">
                                {brandName}
                            </span>
                            <span aria-hidden="true" className="hidden h-3.5 w-[1px] bg-black/15 xl:block" />
                            <span className="hidden font-mono text-[9px] tracking-[0.18em] text-black/50 xl:inline">
                                {locationCode}
                            </span>
                        </Link>

                        {/* Kapsul 2 — Tengah: Navigasi Utama */}
                        <nav
                            aria-label="Primary navigation"
                            className="pointer-events-auto hidden items-center gap-5 rounded-full border border-black/10 bg-[#FFFFFF]/95 px-6 py-2.5 shadow-[0_8px_24px_rgba(17,17,17,0.06)] backdrop-blur-md md:inline-flex md:gap-7"
                        >
                            <a
                                href="/#lookbook"
                                className="text-xs font-medium uppercase tracking-[0.06em] text-[#3F3E3A] transition-colors hover:text-[#111111]"
                            >
                                {t.nav.lookbook}
                            </a>
                            <a
                                href="/#sneakers"
                                className="text-xs font-medium uppercase tracking-[0.06em] text-[#3F3E3A] transition-colors hover:text-[#111111]"
                            >
                                {t.nav.sneakers}
                            </a>
                            {isHomePage && (
                                <a
                                    href="/#about"
                                    className="hidden text-xs font-medium uppercase tracking-[0.06em] text-[#3F3E3A] transition-colors hover:text-[#111111] lg:inline"
                                >
                                    {t.nav.about}
                                </a>
                            )}
                            {isHomePage && (
                                <a
                                    href="/#faq"
                                    className="hidden text-xs font-medium uppercase tracking-[0.06em] text-[#3F3E3A] transition-colors hover:text-[#111111] lg:inline"
                                >
                                    {t.nav.faq}
                                </a>
                            )}
                        </nav>

                        {/* Kapsul 3 — Kanan: Utilitas & Akun */}
                        <div className="pointer-events-auto relative inline-flex items-center gap-2 rounded-full border border-black/10 bg-[#FFFFFF]/95 px-3 py-2 shadow-[0_8px_24px_rgba(17,17,17,0.06)] backdrop-blur-md sm:gap-3 sm:px-4">
                            <div
                                role="group"
                                aria-label="Language switcher"
                                className="hidden h-8 items-center gap-1 font-mono text-[11px] uppercase tracking-[0.12em] xl:inline-flex"
                            >
                                <button
                                    type="button"
                                    onClick={() => setLang('id')}
                                    aria-pressed={lang === 'id'}
                                    className={`cursor-pointer transition-colors ${
                                        lang === 'id'
                                            ? 'font-semibold text-[#111111]'
                                            : 'text-black/40 hover:text-[#111111]'
                                    }`}
                                >
                                    ID
                                </button>
                                <span aria-hidden="true" className="text-black/25">
                                    /
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setLang('en')}
                                    aria-pressed={lang === 'en'}
                                    className={`cursor-pointer transition-colors ${
                                        lang === 'en'
                                            ? 'font-semibold text-[#111111]'
                                            : 'text-black/40 hover:text-[#111111]'
                                    }`}
                                >
                                    EN
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={() => setIsSearchOpen(true)}
                                aria-label="Search archive"
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-black/10 bg-[#F5F5F4] px-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#111111] transition-colors hover:border-black/30 lg:px-3"
                            >
                                <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                                <span className="hidden lg:inline">SEARCH</span>
                                <kbd className="hidden h-4 min-w-4 items-center justify-center rounded-full border border-black/15 bg-[#FFFFFF] px-1 font-mono text-[9px] leading-none text-black/55 lg:inline-flex">
                                    /
                                </kbd>
                            </button>

                            <button
                                type="button"
                                onClick={openCart}
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-black/15 bg-[#FFFFFF] px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#111111] transition-colors hover:bg-[#F5F5F4] sm:px-3.5 sm:text-[11px]"
                            >
                                <span>{t.nav.bag}</span>
                                <span className="font-mono text-[#7A7873]">({bagCount})</span>
                            </button>

                            {/* Tombol Login / Akun */}
                            <div className="relative flex h-8 items-center">
                                {user ? (
                                    <button
                                        type="button"
                                        onClick={() => setIsAccountMenuOpen((prev) => !prev)}
                                        aria-label="Akun Pengguna"
                                        aria-expanded={isAccountMenuOpen}
                                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#111111] px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FFFFFF] transition-colors hover:bg-[#2A2A2A] sm:px-4 sm:text-[11px]"
                                    >
                                        <User className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                                        <span className="hidden sm:inline">Account</span>
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            viewBox="0 0 20 20"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.75"
                                            className={`h-3 w-3 text-[#FFFFFF]/80 transition-transform duration-200 ${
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
                                            setOtpError('');
                                            resetForgotPasswordState();
                                            setShowPassword(false);
                                            setIsLoginOpen(true);
                                        }}
                                        aria-label="Masuk ke Akun"
                                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#111111] px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FFFFFF] transition-colors hover:bg-[#2A2A2A] sm:px-4 sm:text-[11px]"
                                    >
                                        <User className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                                        <span className="hidden sm:inline">{t.nav.signIn}</span>
                                        <span aria-hidden="true" className="font-mono text-xs leading-none">
                                            →
                                        </span>
                                    </button>
                                )}

                                {/* Dropdown jika sudah login */}
                                {user && isAccountMenuOpen && (
                                    <div className="lookbook-soft-in absolute right-0 top-full z-50 mt-3 w-64 rounded-2xl border border-black/10 bg-[#FFFFFF] p-4 shadow-[0_16px_36px_-10px_rgba(17,17,17,0.14)]">
                                        <div className="mb-3 space-y-1 border-b border-black/10 pb-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="truncate text-xs font-semibold text-[#111111]">
                                                    {user.name}
                                                </p>
                                                <span className="shrink-0 rounded-full bg-[#111111] px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#F5F5F4]">
                                                    {user.role === 'admin' ? 'Admin' : 'User'}
                                                </span>
                                            </div>
                                            <p className="truncate text-[11px] text-[#7A7873]">
                                                {user.email}
                                            </p>
                                        </div>

                                        <div className="space-y-1">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsAccountMenuOpen(false);
                                                    setIsOrderHistoryOpen(true);
                                                }}
                                                className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-[#111111] transition-colors hover:bg-[#F5F5F4]"
                                            >
                                                <span>{t.nav.orderHistory}</span>
                                                <span className="rounded-full bg-[#EAE8E3] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#111111]">
                                                    {ordersCount}
                                                </span>
                                            </button>

                                            {user.role === 'admin' && (
                                                <Link
                                                    href="/admin/products"
                                                    onClick={() => setIsAccountMenuOpen(false)}
                                                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-[#111111] transition-colors hover:bg-[#F5F5F4]"
                                                >
                                                    <span>{t.nav.adminDashboard}</span>
                                                    <span className="font-mono text-xs text-black/60">↗</span>
                                                </Link>
                                            )}

                                            <button
                                                type="button"
                                                onClick={handleLogout}
                                                className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-red-700 transition-colors hover:bg-red-700/8"
                                            >
                                                <span>{t.nav.logout}</span>
                                                <span className="font-mono text-xs">→</span>
                                            </button>
                                        </div>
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
                                            {aboutEyebrow}
                                        </span>
                                        <h2 className="font-[family-name:var(--font-display)] text-3xl md:text-4xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                            {aboutHeading}
                                        </h2>
                                    </div>

                                    <div className="md:col-span-8 space-y-6 text-sm md:text-base leading-relaxed text-[#7A7873]">
                                        <p className="font-medium text-[#111111] text-base md:text-lg leading-relaxed">
                                            {aboutBody}
                                        </p>
                                        <p>
                                            {aboutSecondaryBody}
                                        </p>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-[#E5E5E5] pt-8 text-xs uppercase tracking-[0.14em] text-[#111111]">
                                            <div className="space-y-1.5">
                                                <span className="block text-[11px] text-[#7A7873]">
                                                    {t.about.standardLabel}
                                                </span>
                                                <p className="font-semibold">{t.about.standardValue}</p>
                                            </div>
                                            <div className="space-y-1.5">
                                                <span className="block text-[11px] text-[#7A7873]">
                                                    {t.about.locationLabel}
                                                </span>
                                                <p className="font-semibold">{brand.location_label || t.about.locationValue}</p>
                                            </div>
                                            <div className="space-y-1.5">
                                                <span className="block text-[11px] text-[#7A7873]">
                                                    {t.about.currencyLabel}
                                                </span>
                                                <p className="font-semibold">{t.about.currencyValue}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* SECTION AUTHENTICATION PROTOCOL */}
                            <section
                                id="protocol"
                                className="scroll-mt-24 mx-auto max-w-[1440px] border-t border-black/15 px-6 py-20 md:px-12 md:py-24"
                            >
                                <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                                    <div className="space-y-2">
                                        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-black/50">
                                            {t.protocol.eyebrow}
                                        </span>
                                        <h2 className="font-[family-name:var(--font-display)] text-3xl md:text-4xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                            {t.protocol.title}
                                        </h2>
                                    </div>
                                    <p className="max-w-md text-xs md:text-sm leading-relaxed text-black/65">
                                        {t.protocol.subtitle}
                                    </p>
                                </div>

                                <div className="mt-10 grid grid-cols-1 divide-y divide-black/15 border border-black/15 bg-[#F8F8F6] md:grid-cols-3 md:divide-x md:divide-y-0 md:divide-black/15">
                                    {t.protocol.steps.map((step) => (
                                        <div
                                            key={step.number}
                                            className="flex flex-col justify-between gap-6 p-6 md:p-8"
                                        >
                                            <span className="font-mono text-2xl font-semibold tracking-[0.1em] text-[#111111]">
                                                {step.number}
                                            </span>
                                            <div className="space-y-2.5">
                                                <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-black/70">
                                                    {step.title}
                                                </h3>
                                                <p className="text-sm leading-relaxed text-black/75">
                                                    {step.description}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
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
                                            {t.faq.eyebrow}
                                        </span>
                                        <h2 className="font-[family-name:var(--font-display)] text-3xl md:text-4xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                            {t.faq.title}
                                        </h2>
                                        <p className="text-sm leading-relaxed text-[#7A7873] max-w-sm pt-1">
                                            {t.faq.subtitle}
                                        </p>
                                    </div>

                                    <div className="md:col-span-8 divide-y divide-[#E5E5E5] border-t border-b border-[#E5E5E5]">
                                        {t.faq.items.map((item, idx) => {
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

                <footer className="mt-16 w-full rounded-none border-t border-black/15 bg-[#E8E6DF] text-[#111111] md:mt-24">
                    <div className="mx-auto w-full max-w-[1440px] px-6 md:px-12">
                        <div className="grid grid-cols-1 divide-y divide-black/10 lg:grid-cols-12 lg:divide-x lg:divide-y-0 lg:divide-black/10">
                            <div className="flex flex-col justify-between gap-10 py-10 lg:col-span-6 lg:py-16 lg:pr-12">
                                <div>
                                    <Link
                                        href="/"
                                        className="inline-block font-[family-name:var(--font-display)] text-5xl font-bold uppercase leading-none tracking-[0.14em] text-[#111111] sm:text-6xl lg:text-7xl"
                                    >
                                        {brandName}
                                    </Link>
                                    <p className="mt-3 text-xs uppercase tracking-[0.2em] text-black/55">
                                        {brand.tagline || t.footer.tagline}
                                    </p>
                                    <p className="mt-4 max-w-md text-sm leading-relaxed text-black/65">
                                        {aboutBody}
                                    </p>
                                </div>

                                <div>
                                    <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.2em] text-black/50">
                                        {t.footer.waTitle}
                                    </h3>
                                    <p className="max-w-md text-sm leading-relaxed text-black/90">
                                        {t.footer.waDesc}
                                    </p>

                                    <form
                                        onSubmit={handleWhatsAppSubmit}
                                        className="mt-6 flex max-w-lg items-end gap-4 rounded-none border-b border-black/40 transition-colors duration-200 focus-within:border-black"
                                    >
                                        <input
                                            type="text"
                                            value={waMessage}
                                            onChange={(e) => setWaMessage(e.target.value)}
                                            placeholder={t.footer.waPlaceholder}
                                            aria-label={`WhatsApp message for ${brandName} Studio`}
                                            className="w-full rounded-none bg-transparent px-0 py-3 text-sm text-[#111111] placeholder:text-black/40 focus:outline-none"
                                        />
                                        <button
                                            type="submit"
                                            className="flex shrink-0 cursor-pointer items-center gap-2 rounded-none py-3 text-xs font-medium uppercase tracking-widest text-[#111111] transition-opacity hover:opacity-60"
                                        >
                                            <span>{t.footer.waSubmit}</span>
                                            <span aria-hidden="true" className="text-sm leading-none">
                                                ↗
                                            </span>
                                        </button>
                                    </form>
                                </div>
                            </div>

                            <div id="contact" className="py-10 lg:col-span-3 lg:px-10 lg:py-16">
                                <h3 className="mb-4 text-[11px] font-medium uppercase tracking-[0.2em] text-black/50">
                                    {t.footer.contactTitle}
                                </h3>
                                <ul className="space-y-5 text-sm leading-relaxed text-black/90">
                                    <li>
                                        <span className="mb-1 block text-[10px] uppercase tracking-widest text-black/45">
                                            WhatsApp
                                        </span>
                                        <a
                                            href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappDefaultMessage)}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="relative inline-block pb-0.5 text-sm text-black/90 after:absolute after:bottom-0 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-black after:transition-transform after:duration-300 after:content-[''] hover:after:scale-x-100"
                                        >
                                            {whatsappDisplay}
                                        </a>
                                    </li>
                                    <li>
                                        <span className="mb-1 block text-[10px] uppercase tracking-widest text-black/45">
                                            Email
                                        </span>
                                        <a
                                            href={`mailto:${studioEmail}`}
                                            className="relative inline-block pb-0.5 text-sm text-black/90 after:absolute after:bottom-0 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-black after:transition-transform after:duration-300 after:content-[''] hover:after:scale-x-100"
                                        >
                                            {studioEmail}
                                        </a>
                                    </li>
                                    <li>
                                        <span className="mb-1 block text-[10px] uppercase tracking-widest text-black/45">
                                            Instagram
                                        </span>
                                        <a
                                            href={instagramUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="relative inline-flex items-center gap-1 pb-0.5 text-sm text-black/90 after:absolute after:bottom-0 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-black after:transition-transform after:duration-300 after:content-[''] hover:after:scale-x-100"
                                        >
                                            <span>@{instagramHandle}</span>
                                            <span aria-hidden="true" className="text-xs leading-none">
                                                ↗
                                            </span>
                                        </a>
                                    </li>
                                </ul>
                            </div>

                            <div className="py-10 lg:col-span-3 lg:py-16 lg:pl-10">
                                <h3 className="mb-4 text-[11px] font-medium uppercase tracking-[0.2em] text-black/50">
                                    {t.footer.studioTitle}
                                </h3>
                                <ul className="space-y-5 text-sm leading-relaxed text-black/90">
                                    <li>
                                        <span className="mb-1 block text-[10px] uppercase tracking-widest text-black/45">
                                            {t.footer.locationLabel}
                                        </span>
                                        <span>{brand.location_label || t.footer.locationValue}</span>
                                    </li>
                                    <li>
                                        <span className="mb-1 block text-[10px] uppercase tracking-widest text-black/45">
                                            {t.footer.hoursLabel}
                                        </span>
                                        <span>{contact.hours || t.footer.hoursValue}</span>
                                    </li>
                                    <li>
                                        <span className="mb-1 block text-[10px] uppercase tracking-widest text-black/45">
                                            {t.footer.visitLabel}
                                        </span>
                                        <span>{contact.appointment_note || t.footer.visitValue}</span>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>

                    <div className="border-t border-black/15">
                        <div className="mx-auto flex w-full max-w-[1440px] flex-col items-start justify-between gap-2 px-6 py-5 sm:flex-row sm:items-center md:px-12">
                            <span className="text-xs text-black/55">
                                © {new Date().getFullYear()} {copyrightText}
                            </span>
                            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                                <a
                                    href="#privacy-policy"
                                    className="font-mono text-[10px] uppercase tracking-widest opacity-60 transition-opacity hover:opacity-100"
                                >
                                    PRIVACY POLICY
                                </a>
                                <a
                                    href="#terms"
                                    className="font-mono text-[10px] uppercase tracking-widest opacity-60 transition-opacity hover:opacity-100"
                                >
                                    TERMS
                                </a>
                                <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-black/80">
                                    {locationLabel}
                                </span>
                            </div>
                        </div>
                    </div>
                </footer>

                {/* MODAL RIWAYAT PESANAN */}
                {user && isOrderHistoryOpen && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/55 backdrop-blur-sm p-4 overflow-y-auto"
                    >
                        <div
                            className="relative my-auto w-full max-w-2xl overflow-hidden rounded-[2rem] border border-[#DCD9D2] bg-[#F5F5F4] text-[#111111] shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Header Modal */}
                            <div className="flex items-start justify-between border-b border-[#E5E5E5] px-7 py-6 sm:px-9">
                                <div className="space-y-1">
                                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#7A7873]">
                                        Archive Transactions
                                    </span>
                                    <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                        Riwayat Pesanan
                                    </h2>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setIsOrderHistoryOpen(false)}
                                    aria-label="Tutup riwayat pesanan"
                                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DCD9D2] bg-[#FFFFFF] text-[#7A7873] hover:border-[#111111] hover:text-[#111111] transition-colors cursor-pointer"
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
                            </div>

                            {/* Form Cari Nomor Pesanan */}
                            <div className="border-b border-[#E5E5E5] bg-[#EAE8E3]/50 px-7 py-4 sm:px-9">
                                <form onSubmit={handleTrackOrderSubmit} className="flex items-center gap-2.5">
                                    <input
                                        type="text"
                                        value={trackOrderInput}
                                        onChange={(e) => setTrackOrderInput(e.target.value)}
                                        placeholder="Masukkan nomor pesanan (cth: KLD-20261207-XXXX)"
                                        className="w-full rounded-xl border border-[#D4D1C9] bg-[#FFFFFF] px-4 py-2.5 text-xs text-[#111111] placeholder:text-[#8C8982] focus:border-[#111111] focus:outline-none"
                                    />
                                    <button
                                        type="submit"
                                        className="shrink-0 rounded-xl bg-[#111111] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#F5F5F4] hover:opacity-85 transition-opacity cursor-pointer"
                                    >
                                        Lacak
                                    </button>
                                </form>
                            </div>

                            {/* Isi Daftar Pesanan */}
                            <div className="max-h-[60vh] overflow-y-auto p-7 sm:p-9 space-y-4">
                                {orders.length === 0 ? (
                                    <div className="rounded-2xl border border-[#DCD9D2] bg-[#EAE8E3]/60 px-6 py-12 text-center space-y-3">
                                        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#111111]">
                                            Belum Ada Riwayat Pesanan
                                        </p>
                                        <p className="text-xs text-[#7A7873] max-w-sm mx-auto leading-relaxed">
                                            Transaksi yang Anda lakukan akan otomatis muncul di sini, atau masukkan nomor pesanan Anda pada kolom di atas.
                                        </p>
                                    </div>
                                ) : (
                                    orders.map((order) => (
                                        <div
                                            key={order.order_number}
                                            className="rounded-2xl border border-[#DCD9D2] bg-[#FFFFFF] p-5 sm:p-6 space-y-4"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E5E5] pb-3.5">
                                                <div className="space-y-1">
                                                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#111111]">
                                                        {order.order_number}
                                                    </p>
                                                    <p className="text-[11px] text-[#7A7873]">
                                                        {formatOrderDate(order.created_at)}
                                                    </p>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="rounded-full border border-[#DCD9D2] bg-[#EAE8E3] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                                        {order.status}
                                                    </span>
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${
                                                            order.payment_status === 'paid'
                                                                ? 'bg-[#EEF0EA] text-[#5C6B52]'
                                                                : order.payment_method === 'cod'
                                                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                                                  : 'border border-[#DCD9D2] bg-[#FEF9C3] text-[#854D0E]'
                                                        }`}
                                                    >
                                                        {order.payment_status === 'paid'
                                                            ? 'Sudah Dibayar'
                                                            : order.payment_method === 'cod'
                                                              ? 'Belum Dibayar (COD)'
                                                              : 'Belum Dibayar'}
                                                    </span>
                                                </div>
                                            </div>

                                            {order.payment_method === 'cod' && order.payment_status !== 'paid' && (
                                                <div className="rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#92400E]">
                                                    Pesanan COD — Mohon siapkan dana tunai sebesar{' '}
                                                    <strong>{formatIdr(order.total_idr)}</strong> saat kurir mengantarkan paket Anda.
                                                </div>
                                            )}

                                            {order.payment_status === 'paid' && (
                                                <p className="text-[11px] text-[#5C6B52]">
                                                    Sudah Dibayar · {order.payment_type || order.payment_method}
                                                    {order.paid_at ? ` · ${formatOrderDate(order.paid_at)}` : ''}
                                                </p>
                                            )}

                                            {/* Rincian Item */}
                                            {Array.isArray(order.items) && order.items.length > 0 && (
                                                <ul className="space-y-2 text-xs">
                                                    {order.items.map((item, i) => (
                                                        <li
                                                            key={item.id ?? i}
                                                            className="flex items-center justify-between gap-4 text-[#111111]"
                                                        >
                                                            <div className="truncate">
                                                                <span className="font-medium">
                                                                    {item.product_name_snapshot}
                                                                </span>
                                                                <span className="text-[#7A7873]">
                                                                    {' '}— Size {item.size_label_snapshot} × {item.quantity}
                                                                </span>
                                                            </div>
                                                            <span className="shrink-0 font-medium text-[#7A7873]">
                                                                {formatIdr(item.line_total_idr)}
                                                            </span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}

                                            {/* Total & Link Detail */}
                                            <div className="flex items-center justify-between border-t border-[#E5E5E5] pt-3.5">
                                                <div>
                                                    <span className="block text-[10px] uppercase tracking-[0.16em] text-[#7A7873]">
                                                        Total Pembayaran
                                                    </span>
                                                    <span className="text-sm font-semibold text-[#111111]">
                                                        {formatIdr(order.total_idr)}
                                                    </span>
                                                </div>

                                                <Link
                                                    href={`/orders/${order.order_number}`}
                                                    onClick={() => setIsOrderHistoryOpen(false)}
                                                    className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#F5F5F4] hover:opacity-85 transition-opacity"
                                                >
                                                    <span>Detail</span>
                                                    <span>↗</span>
                                                </Link>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* MODAL POPUP LOGIN & REGISTER (EDITORIAL 2-COLUMN DESIGN) */}
                {isLoginOpen && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/55 backdrop-blur-sm p-4 overflow-y-auto"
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
                                        {brandName}
                                    </h3>
                                    <p className="text-xs leading-relaxed text-[#A3A19C]">
                                        {data.role === 'admin'
                                            ? 'Akses khusus kurator dan tim studio untuk manajemen katalog, lookbook, serta pesanan.'
                                            : 'Akses personal untuk menyimpan riwayat transaksi, pelacakan pengiriman, dan rilis arsip pilihan.'}
                                    </p>
                                </div>

                                <div className="space-y-4 border-t border-[#2E2E2B] pt-6">
                                    <div className="space-y-1.5 text-[11px] text-[#A3A19C]">
                                        <p className="font-medium text-[#F5F5F4]">{brand.tagline || 'Jakarta Studio Archive'}</p>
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
                                        {data.role === 'admin'
                                            ? 'Administrator Access'
                                            : isForgotMode
                                              ? `Account Recovery • Langkah ${forgotStep === 'request' ? '1' : forgotStep === 'otp' ? '2' : '3'}/3`
                                              : 'Customer Access'}
                                    </span>
                                    <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                        {isForgotMode
                                            ? 'Reset Password'
                                            : isRegisteringUser
                                              ? registerStep === 'otp'
                                                  ? 'Verifikasi OTP'
                                                  : 'Create Account'
                                              : 'Sign In'}
                                    </h2>
                                    <p className="text-xs leading-relaxed text-[#7A7873]">
                                        {data.role === 'admin'
                                            ? 'Masuk menggunakan kredensial admin studio.'
                                            : isForgotMode
                                              ? forgotStep === 'request'
                                                  ? 'Masukkan email atau nomor WhatsApp terdaftar untuk menerima kode verifikasi.'
                                                  : forgotStep === 'otp'
                                                    ? `Masukkan 6 digit kode OTP yang dikirim ke ${forgotMaskedTarget}.`
                                                    : 'Buat password baru minimal 8 karakter untuk akun Anda.'
                                              : isRegisteringUser
                                                ? registerStep === 'otp'
                                                    ? `Masukkan kode 6 digit yang dikirim ke ${otpTargetLabel(otpDestination)}.`
                                                    : 'Lengkapi data di bawah untuk menerima kode verifikasi OTP.'
                                                : 'Masukkan email dan kata sandi akun Anda.'}
                                    </p>
                                </div>

                                {/* Switcher Pilihan Role: User vs Admin */}
                                {!isForgotMode && (
                                    <div className="mb-6 grid grid-cols-2 rounded-full border border-[#DCD9D2] bg-[#EAE8E3] p-1">
                                        <button
                                            type="button"
                                            onClick={() => handleRoleChange('customer')}
                                            className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[11px] font-semibold uppercase tracking-[0.15em] transition-all cursor-pointer ${data.role === 'customer'
                                                    ? 'bg-[#111111] text-[#F5F5F4] shadow-2xs'
                                                    : 'text-[#6E6C67] hover:text-[#111111]'
                                                }`}
                                        >
                                            <span>User</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleRoleChange('admin')}
                                            className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[11px] font-semibold uppercase tracking-[0.15em] transition-all cursor-pointer ${data.role === 'admin'
                                                    ? 'bg-[#111111] text-[#F5F5F4] shadow-2xs'
                                                    : 'text-[#6E6C67] hover:text-[#111111]'
                                                }`}
                                        >
                                            <span>Admin</span>
                                        </button>
                                    </div>
                                )}

                                {isForgotMode ? (
                                    forgotStep === 'request' ? (
                                        <form onSubmit={handleForgotRequestSubmit} className="space-y-4">
                                            <div>
                                                <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] mb-1.5">
                                                    Email atau Nomor WhatsApp Terdaftar
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={forgotRequestForm.data.identifier}
                                                    onChange={(e) => forgotRequestForm.setData('identifier', e.target.value)}
                                                    placeholder="nama@email.com atau 081234567890"
                                                    className="w-full rounded-xl border border-[#D4D1C9] bg-[#FFFFFF] px-4 py-3 text-xs text-[#111111] placeholder:text-[#8C8982] focus:border-[#111111] focus:outline-none"
                                                />
                                                {forgotRequestForm.errors.identifier && (
                                                    <p className="mt-1.5 text-[11px] text-red-600">
                                                        {forgotRequestForm.errors.identifier}
                                                    </p>
                                                )}
                                            </div>

                                            <div>
                                                <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] mb-1.5">
                                                    Metode Pengiriman OTP
                                                </label>
                                                <div className="grid grid-cols-2 rounded-full border border-[#DCD9D2] bg-[#EAE8E3] p-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            forgotRequestForm.clearErrors('otp_channel');
                                                            forgotRequestForm.setData('otp_channel', 'whatsapp');
                                                        }}
                                                        aria-pressed={forgotRequestForm.data.otp_channel === 'whatsapp'}
                                                        className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[10px] font-semibold uppercase tracking-[0.12em] transition-all cursor-pointer ${
                                                            forgotRequestForm.data.otp_channel === 'whatsapp'
                                                                ? 'bg-[#111111] text-[#F5F5F4] shadow-2xs'
                                                                : 'text-[#6E6C67] hover:text-[#111111]'
                                                        }`}
                                                    >
                                                        <span>Kirim via WhatsApp</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            forgotRequestForm.clearErrors('otp_channel');
                                                            forgotRequestForm.setData('otp_channel', 'email');
                                                        }}
                                                        aria-pressed={forgotRequestForm.data.otp_channel === 'email'}
                                                        className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[10px] font-semibold uppercase tracking-[0.12em] transition-all cursor-pointer ${
                                                            forgotRequestForm.data.otp_channel === 'email'
                                                                ? 'bg-[#111111] text-[#F5F5F4] shadow-2xs'
                                                                : 'text-[#6E6C67] hover:text-[#111111]'
                                                        }`}
                                                    >
                                                        <span>Kirim via Email</span>
                                                    </button>
                                                </div>
                                                {forgotRequestForm.errors.otp_channel && (
                                                    <p className="mt-1.5 text-[11px] text-red-600">
                                                        {forgotRequestForm.errors.otp_channel}
                                                    </p>
                                                )}
                                            </div>

                                            <button
                                                type="submit"
                                                disabled={forgotRequestForm.processing}
                                                className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#111111] py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#F5F5F4] hover:opacity-85 transition-opacity cursor-pointer disabled:opacity-50"
                                            >
                                                <span>
                                                    {forgotRequestForm.processing ? 'Mengirim OTP...' : 'KIRIM KODE OTP'}
                                                </span>
                                                {!forgotRequestForm.processing && <span>→</span>}
                                            </button>

                                            <div className="pt-2 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        resetForgotPasswordState();
                                                        setAuthMode('login');
                                                    }}
                                                    className="text-xs text-[#7A7873] underline underline-offset-4 hover:text-[#111111] cursor-pointer"
                                                >
                                                    ← Kembali ke Masuk
                                                </button>
                                            </div>
                                        </form>
                                    ) : forgotStep === 'otp' ? (
                                        <form onSubmit={handleForgotVerifySubmit} className="space-y-4">
                                            {forgotNotice && (
                                                <div className="rounded-xl border border-[#DCD9D2] bg-[#EAE8E3]/70 px-4 py-2.5 text-[11px] text-[#111111]">
                                                    {forgotNotice}
                                                </div>
                                            )}

                                            <div>
                                                <div className="mb-1.5 flex items-center justify-between">
                                                    <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111]">
                                                        Kode OTP 6 Digit
                                                    </label>
                                                    <span className="text-[11px] font-medium text-[#7A7873]">
                                                        {forgotOtpCountdown > 0
                                                            ? `Berlaku ${formatCountdown(forgotOtpCountdown)}`
                                                            : 'Kode kedaluwarsa'}
                                                    </span>
                                                </div>
                                                <OtpCodeInput
                                                    value={forgotVerifyForm.data.otp}
                                                    onChange={(code) => forgotVerifyForm.setData('otp', code)}
                                                    disabled={forgotVerifyForm.processing}
                                                />
                                                {(forgotVerifyForm.errors.otp || forgotVerifyForm.errors.identifier) && (
                                                    <p className="mt-1.5 text-[11px] text-red-600">
                                                        {forgotVerifyForm.errors.otp || forgotVerifyForm.errors.identifier}
                                                    </p>
                                                )}
                                            </div>

                                            <button
                                                type="submit"
                                                disabled={forgotVerifyForm.processing || forgotVerifyForm.data.otp.length !== 6}
                                                className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#111111] py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#F5F5F4] hover:opacity-85 transition-opacity cursor-pointer disabled:opacity-50"
                                            >
                                                <span>
                                                    {forgotVerifyForm.processing ? 'Memverifikasi...' : 'VERIFIKASI KODE OTP'}
                                                </span>
                                                {!forgotVerifyForm.processing && <span>→</span>}
                                            </button>

                                            <div className="flex items-center justify-between gap-3 pt-1 text-[11px]">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        forgotVerifyForm.clearErrors();
                                                        setForgotNotice('');
                                                        setForgotStep('request');
                                                    }}
                                                    className="text-[#7A7873] underline underline-offset-4 hover:text-[#111111] cursor-pointer"
                                                >
                                                    Ganti Akun / Metode
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleForgotResend}
                                                    disabled={forgotResending || forgotResendCooldown > 0}
                                                    className="font-semibold uppercase tracking-[0.12em] text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer disabled:opacity-50"
                                                >
                                                    {forgotResending
                                                        ? 'Mengirim...'
                                                        : forgotResendCooldown > 0
                                                          ? `Kirim Ulang Kode (${forgotResendCooldown}s)`
                                                          : 'Kirim Ulang Kode'}
                                                </button>
                                            </div>
                                        </form>
                                    ) : (
                                        <form onSubmit={handleForgotResetSubmit} className="space-y-4">
                                            <div>
                                                <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] mb-1.5">
                                                    Password Baru
                                                </label>
                                                <div className="relative">
                                                    <input
                                                        type={forgotShowPassword ? 'text' : 'password'}
                                                        required
                                                        minLength={8}
                                                        value={forgotResetForm.data.password}
                                                        onChange={(e) => forgotResetForm.setData('password', e.target.value)}
                                                        placeholder="Minimal 8 karakter"
                                                        className="w-full rounded-xl border border-[#D4D1C9] bg-[#FFFFFF] py-3 pl-4 pr-10 text-xs text-[#111111] placeholder:text-[#8C8982] focus:border-[#111111] focus:outline-none"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setForgotShowPassword((prev) => !prev)}
                                                        aria-label={forgotShowPassword ? 'Sembunyikan password' : 'Lihat password'}
                                                        className="absolute inset-y-0 right-3 flex items-center text-[#8C8982] hover:text-[#111111] cursor-pointer"
                                                    >
                                                        {forgotShowPassword ? (
                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4">
                                                                <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                                                                <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                                                                <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                                                                <line x1="2" x2="22" y1="2" y2="22" />
                                                            </svg>
                                                        ) : (
                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4">
                                                                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                                                                <circle cx="12" cy="12" r="3" />
                                                            </svg>
                                                        )}
                                                    </button>
                                                </div>
                                                {forgotResetForm.errors.password && (
                                                    <p className="mt-1.5 text-[11px] text-red-600">
                                                        {forgotResetForm.errors.password}
                                                    </p>
                                                )}
                                            </div>

                                            <div>
                                                <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] mb-1.5">
                                                    Konfirmasi Password Baru
                                                </label>
                                                <input
                                                    type={forgotShowPassword ? 'text' : 'password'}
                                                    required
                                                    minLength={8}
                                                    value={forgotResetForm.data.password_confirmation}
                                                    onChange={(e) =>
                                                        forgotResetForm.setData('password_confirmation', e.target.value)
                                                    }
                                                    placeholder="Ulangi password baru"
                                                    className="w-full rounded-xl border border-[#D4D1C9] bg-[#FFFFFF] px-4 py-3 text-xs text-[#111111] placeholder:text-[#8C8982] focus:border-[#111111] focus:outline-none"
                                                />
                                            </div>

                                            {forgotResetForm.errors.reset_token && (
                                                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-[11px] text-red-700">
                                                    <p>{forgotResetForm.errors.reset_token}</p>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            forgotResetForm.clearErrors();
                                                            setForgotStep('request');
                                                        }}
                                                        className="mt-1 font-semibold underline underline-offset-2 cursor-pointer"
                                                    >
                                                        Ulangi Verifikasi OTP
                                                    </button>
                                                </div>
                                            )}

                                            <button
                                                type="submit"
                                                disabled={forgotResetForm.processing}
                                                className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#111111] py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#F5F5F4] hover:opacity-85 transition-opacity cursor-pointer disabled:opacity-50"
                                            >
                                                <span>
                                                    {forgotResetForm.processing ? 'Menyimpan...' : 'SIMPAN PASSWORD BARU'}
                                                </span>
                                                {!forgotResetForm.processing && <span>→</span>}
                                            </button>
                                        </form>
                                    )
                                ) : isRegisteringUser && registerStep === 'otp' ? (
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
                                            <OtpCodeInput
                                                value={otpForm.data.code}
                                                onChange={(code) => otpForm.setData('code', code)}
                                                disabled={otpForm.processing}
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
                                                {otpForm.processing ? 'Memverifikasi...' : 'VERIFIKASI & BUAT AKUN'}
                                            </span>
                                            {!otpForm.processing && <span>→</span>}
                                        </button>

                                        <div className="flex items-center justify-between gap-3 pt-1 text-[11px]">
                                            <button
                                                type="button"
                                                onClick={handleOtpEditData}
                                                className="text-[#7A7873] underline underline-offset-4 hover:text-[#111111] cursor-pointer"
                                            >
                                                ← Ubah Data / Metode
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleOtpResend}
                                                disabled={resendingOtp || resendCooldown > 0}
                                                className="font-semibold uppercase tracking-[0.12em] text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer disabled:opacity-50"
                                            >
                                                {resendingOtp
                                                    ? 'Mengirim...'
                                                    : resendCooldown > 0
                                                      ? `KIRIM ULANG KODE (${resendCooldown}s)`
                                                      : 'KIRIM ULANG KODE'}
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

                                    {/* Nomor WhatsApp (Hanya tampil saat Register User) */}
                                    {isRegisteringUser && (
                                        <div>
                                            <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] mb-1.5">
                                                Nomor WhatsApp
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
                                                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                                                    </svg>
                                                </span>
                                                <input
                                                    type="tel"
                                                    inputMode="tel"
                                                    autoComplete="tel"
                                                    required={data.otp_channel === 'whatsapp'}
                                                    value={data.phone}
                                                    onChange={(e) => setData('phone', e.target.value)}
                                                    placeholder="081234567890"
                                                    className="w-full rounded-xl border border-[#D4D1C9] bg-[#FFFFFF] py-3 pl-10 pr-4 text-xs text-[#111111] placeholder:text-[#8C8982] focus:border-[#111111] focus:outline-none"
                                                />
                                            </div>
                                            {errors.phone && (
                                                <p className="mt-1.5 text-[11px] text-red-600">
                                                    {errors.phone}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {/* Pilihan Metode Kirim OTP (Hanya tampil saat Register User) */}
                                    {isRegisteringUser && (
                                        <div>
                                            <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111] mb-1.5">
                                                Metode Kirim OTP
                                            </label>
                                            <div className="grid grid-cols-2 rounded-full border border-[#DCD9D2] bg-[#EAE8E3] p-1">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOtpChannelChange('whatsapp')}
                                                    aria-pressed={data.otp_channel === 'whatsapp'}
                                                    className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[10px] font-semibold uppercase tracking-[0.12em] transition-all cursor-pointer ${data.otp_channel === 'whatsapp'
                                                            ? 'bg-[#111111] text-[#F5F5F4] shadow-2xs'
                                                            : 'text-[#6E6C67] hover:text-[#111111]'
                                                        }`}
                                                >
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="currentColor"
                                                        className="h-3.5 w-3.5"
                                                    >
                                                        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.87 9.87 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 18.15h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.11.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29z" />
                                                    </svg>
                                                    <span>Kirim ke WhatsApp</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleOtpChannelChange('email')}
                                                    aria-pressed={data.otp_channel === 'email'}
                                                    className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[10px] font-semibold uppercase tracking-[0.12em] transition-all cursor-pointer ${data.otp_channel === 'email'
                                                            ? 'bg-[#111111] text-[#F5F5F4] shadow-2xs'
                                                            : 'text-[#6E6C67] hover:text-[#111111]'
                                                        }`}
                                                >
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="1.6"
                                                        className="h-3.5 w-3.5"
                                                    >
                                                        <rect width="20" height="16" x="2" y="4" rx="2" />
                                                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                                    </svg>
                                                    <span>Kirim ke Email</span>
                                                </button>
                                            </div>
                                            {errors.otp_channel && (
                                                <p className="mt-1.5 text-[11px] text-red-600">
                                                    {errors.otp_channel}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    <div>
                                        <div className="mb-1.5 flex items-center justify-between gap-2">
                                            <label className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111111]">
                                                Password
                                            </label>
                                            {!isRegisteringUser && data.role === 'customer' && (
                                                <button
                                                    type="button"
                                                    onClick={openForgotPasswordFlow}
                                                    className="text-[11px] font-medium text-[#7A7873] underline underline-offset-4 hover:text-[#111111] cursor-pointer"
                                                >
                                                    Lupa password?
                                                </button>
                                            )}
                                        </div>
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
                                                        ? data.otp_channel === 'whatsapp'
                                                            ? 'KIRIM KODE OTP VIA WHATSAPP'
                                                            : 'KIRIM KODE OTP VIA EMAIL'
                                                        : 'Masuk sebagai User'}
                                        </span>
                                        {!processing && <span>→</span>}
                                    </button>
                                </form>
                                )}

                                {/* Link Toggle Login / Register (Hanya tampil saat role User) */}
                                {data.role === 'customer' && !isForgotMode && (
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

                <CartDrawer />
                <SearchOverlay
                    open={isSearchOpen}
                    onClose={() => setIsSearchOpen(false)}
                    sneakers={sneakers}
                    looks={looks}
                />
            </div>
    );
}