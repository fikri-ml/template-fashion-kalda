import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const LANG_STORAGE_KEY = 'kalda_lang';

export const DICTIONARY = {
    id: {
        nav: {
            lookbook: 'Lookbook',
            sneakers: 'Sneakers',
            about: 'Tentang',
            faq: 'FAQ',
            bag: 'Tas',
            signIn: 'Masuk',
            orderHistory: 'Riwayat Pesanan',
            adminDashboard: 'Dasbor Admin',
            logout: 'Keluar',
        },
        lookbook: {
            title: 'Try the Look',
            subtitle: 'Enam tampilan terkurasi dari ujung kepala hingga kaki. Pilih look untuk belanja per bagian.',
            inThisLook: 'Dalam tampilan ini',
            pieces: 'ITEM',
            add: 'Tambah',
            adding: 'Menambah',
            completeLook: 'Lengkapi tampilan',
            addOutfit: 'Tambah seluruh outfit ke tas',
            addingOutfit: 'Menambah...',
            inspectLook: 'Inspeksi Look',
            prev: '← Sebelumnya',
            next: 'Berikutnya →',
            tapDotHint: 'ARAHKAN ATAU KLIK TITIK UNTUK DETAIL ITEM',
        },
        sneakers: {
            archiveLabel: 'Arsip Alas Kaki',
            runway: 'Runway',
            detailView: 'Tampilan Detail',
            viewDetails: 'Lihat detail',
            sizeEu: 'Ukuran (EU)',
            selectSize: 'Pilih ukuran',
            selectSizeBelow: 'Pilih ukuran di bawah',
            left: 'tersisa',
            inStock: 'tersedia',
            addToBag: 'Tambah ke tas',
            adding: 'Menambah...',
            selectASize: 'Pilih ukuran',
            backToRunway: '← Kembali ke tampilan runway',
        },
        about: {
            eyebrow: '01 / Arsip',
            title: 'Tentang KALDA',
            lead: 'KALDA adalah ruang arsip dan kurasi sepatu kontemporer di Jakarta yang mengedepankan siluet minimalis, material pilihan, serta inspeksi autentikasi ketat pada setiap rilisan.',
            body: 'Setiap koleksi dikurasi secara mendalam untuk menjembatani fungsi harian dengan estetika arsitektural yang tak lekang oleh waktu.',
            standardLabel: 'Standar',
            standardValue: 'Kurasi & Autentikasi',
            locationLabel: 'Lokasi',
            locationValue: 'Jakarta Selatan',
            currencyLabel: 'Transaksi',
            currencyValue: 'Mata Uang — IDR',
        },
        protocol: {
            eyebrow: '02 / Verifikasi Studio',
            title: 'Protokol Autentikasi',
            subtitle: 'Setiap rilisan melewati tiga tahap inspeksi fisik di studio Jakarta sebelum masuk ke katalog arsip.',
            steps: [
                {
                    number: '01',
                    title: '01 / MATERIAL & STITCHING',
                    description: 'Inspeksi kerapatan jahitan, tekstur kulit/nubuck, dan struktur midsole.',
                },
                {
                    number: '02',
                    title: '02 / PACKAGING & LABEL',
                    description: 'Verifikasi nomor seri boks, label dalam, dan kelengkapan aksesori asli.',
                },
                {
                    number: '03',
                    title: '03 / ARCHIVE SEAL',
                    description: 'Penyematan segel autentikasi fisik KALDA sebelum rilis ke katalog.',
                },
            ],
        },
        faq: {
            eyebrow: '03 / Bantuan',
            title: 'FAQ',
            subtitle: 'Pertanyaan umum seputar keaslian arsip, pengiriman, dan penukaran ukuran.',
            items: [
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
            ],
        },
        footer: {
            tagline: 'Jakarta Studio Archive — Kurasi Alas Kaki Pilihan.',
            waTitle: 'Tanya Langsung via WhatsApp',
            waDesc: 'Tulis pertanyaan ukuran atau ketersediaan artikel, lalu klik kirim untuk langsung terhubung ke WhatsApp studio.',
            waPlaceholder: 'Tulis pesan untuk WhatsApp...',
            waSubmit: 'Kirim',
            contactTitle: 'Kontak',
            studioTitle: 'Studio',
            locationLabel: 'Lokasi',
            locationValue: 'Jakarta Selatan, Indonesia',
            hoursLabel: 'Operasional',
            hoursValue: 'Senin – Sabtu, 10:00 – 19:00 WIB',
            visitLabel: 'Kunjungan',
            visitValue: 'Kunjungan Studio dengan Janji Temu',
            rights: 'Seluruh Hak Dilindungi.',
        },
        cart: {
            yourBag: 'TAS ANDA',
            close: 'TUTUP [✕]',
            emptyTitle: 'TAS ANDA KOSONG',
            emptyDesc: 'Pilih item satuan atau tambahkan satu tampilan editorial lengkap untuk memulai.',
            continueBrowsing: 'LANJUTKAN MENJELAJAH',
            sizeLabel: 'UKURAN',
            remove: 'HAPUS',
            subtotal: 'SUBTOTAL',
            shippingNote: 'Ongkos kirim & kemasan arsip dihitung saat checkout.',
            proceedCheckout: 'LANJUT KE CHECKOUT',
            checkoutWa: 'CHECKOUT VIA WHATSAPP',
        },
        specModal: {
            close: 'TUTUP [✕]',
            prev: '← SEBELUMNYA',
            next: 'BERIKUTNYA →',
            materialTitle: 'MATERIAL & SPESIFIKASI',
            footwearMaterial: 'Nubuck Matte, Midsole EVA Terstruktur, Tali Katun Berlapis Lilin',
            apparelMaterial: 'Twill Katun Berat, Perangkat Keras Studio Brushed, Potongan Arsip',
            sizeGuideTitle: 'PANDUAN UKURAN',
            studioFit: 'POTONGAN STUDIO',
            authTitle: 'AUTENTIKASI STUDIO',
            authDesc: 'Diverifikasi & diarsipkan oleh KALDA Jakarta Studio. Dikirim bersama kartu arsip bernomor dan dust bag.',
            selectSize: 'PILIH UKURAN',
            inStock: 'TERSEDIA',
            selectSizeFirst: 'PILIH UKURAN TERLEBIH DAHULU',
            addToBag: 'TAMBAH KE TAS',
            adding: 'MENAMBAH...',
            selectASize: 'PILIH UKURAN',
            footwearContext: 'ARSIP ALAS KAKI — LEMBAR SPESIFIKASI',
            lookContextSuffix: 'SPESIFIKASI ARSIP',
        },
    },
    en: {
        nav: {
            lookbook: 'Lookbook',
            sneakers: 'Sneakers',
            about: 'About',
            faq: 'FAQ',
            bag: 'Bag',
            signIn: 'Sign In',
            orderHistory: 'Order History',
            adminDashboard: 'Admin Dashboard',
            logout: 'Logout',
        },
        lookbook: {
            title: 'Try the Look',
            subtitle: 'Six looks, styled head to toe. Tap a look to shop the pieces.',
            inThisLook: 'In this look',
            pieces: 'PIECES',
            add: 'Add',
            adding: 'Adding',
            completeLook: 'Complete the look',
            addOutfit: 'Add outfit to bag',
            addingOutfit: 'Adding...',
            inspectLook: 'Inspect Look',
            prev: '← Prev',
            next: 'Next →',
            tapDotHint: 'HOVER OR TAP A DOT TO INSPECT PIECE',
        },
        sneakers: {
            archiveLabel: 'Footwear Archive',
            runway: 'Runway',
            detailView: 'Detail View',
            viewDetails: 'View details',
            sizeEu: 'Size (EU)',
            selectSize: 'Select size',
            selectSizeBelow: 'Select a size below',
            left: 'left',
            inStock: 'in stock',
            addToBag: 'Add to bag',
            adding: 'Adding...',
            selectASize: 'Select a size',
            backToRunway: '← Back to runway view',
        },
        about: {
            eyebrow: '01 / Archive',
            title: 'About KALDA',
            lead: 'KALDA is a contemporary footwear archive and curation space in Jakarta prioritizing minimalist silhouettes, select materials, and strict authentication on every release.',
            body: 'Each collection is deeply curated to bridge daily utility with timeless architectural aesthetics.',
            standardLabel: 'Standard',
            standardValue: 'Curation & Authentication',
            locationLabel: 'Location',
            locationValue: 'South Jakarta',
            currencyLabel: 'Transactions',
            currencyValue: 'Currency — IDR',
        },
        protocol: {
            eyebrow: '02 / Studio Verification',
            title: 'Authentication Protocol',
            subtitle: 'Every release undergoes a three-stage physical inspection at our Jakarta studio prior to archival cataloging.',
            steps: [
                {
                    number: '01',
                    title: '01 / MATERIAL & STITCHING',
                    description: 'Inspection of stitch density, leather/nubuck grain texture, and midsole structural integrity.',
                },
                {
                    number: '02',
                    title: '02 / PACKAGING & LABEL',
                    description: 'Verification of box serial numbers, interior woven labels, and original accessory completeness.',
                },
                {
                    number: '03',
                    title: '03 / ARCHIVE SEAL',
                    description: 'Application of the physical KALDA authentication seal before catalog release.',
                },
            ],
        },
        faq: {
            eyebrow: '03 / Support',
            title: 'FAQ',
            subtitle: 'Common questions regarding archive authenticity, shipping timelines, and size exchanges.',
            items: [
                {
                    question: 'Are all products at KALDA guaranteed authentic?',
                    answer: 'Yes. Every pair and archival release undergoes strict curation and authenticity verification by our studio specialists.',
                },
                {
                    question: 'What is the estimated delivery timeframe?',
                    answer: 'Orders are dispatched within 24 hours on business days. Greater Jakarta takes 1–2 business days; other cities 2–5 business days.',
                },
                {
                    question: 'Can purchased sizes be exchanged?',
                    answer: 'Size exchanges are accepted within 3 days of delivery, provided the item is unworn with original tags and intact packaging.',
                },
                {
                    question: 'Which payment methods are accepted?',
                    answer: 'Major Indonesian bank Virtual Accounts, QRIS, and credit/debit cards in IDR.',
                },
            ],
        },
        footer: {
            tagline: 'Jakarta Studio Archive — Curated Footwear Selection.',
            waTitle: 'Direct Inquiry via WhatsApp',
            waDesc: 'Enter your sizing or availability question, then submit to connect directly with our studio WhatsApp.',
            waPlaceholder: 'Write a message for WhatsApp...',
            waSubmit: 'Submit',
            contactTitle: 'Contact',
            studioTitle: 'Studio',
            locationLabel: 'Location',
            locationValue: 'South Jakarta, Indonesia',
            hoursLabel: 'Hours',
            hoursValue: 'Monday – Saturday, 10:00 – 19:00 WIB',
            visitLabel: 'Visits',
            visitValue: 'Studio Visits by Appointment Only',
            rights: 'All Rights Reserved.',
        },
        cart: {
            yourBag: 'YOUR BAG',
            close: 'CLOSE [✕]',
            emptyTitle: 'YOUR BAG IS EMPTY',
            emptyDesc: 'Select an individual piece or add a complete editorial look to begin.',
            continueBrowsing: 'CONTINUE BROWSING',
            sizeLabel: 'SIZE',
            remove: 'REMOVE',
            subtotal: 'SUBTOTAL',
            shippingNote: 'Shipping & archive packaging calculated at checkout.',
            proceedCheckout: 'PROCEED TO CHECKOUT',
            checkoutWa: 'CHECKOUT VIA WHATSAPP',
        },
        specModal: {
            close: 'CLOSE [✕]',
            prev: '← PREV',
            next: 'NEXT →',
            materialTitle: 'MATERIAL & SPECIFICATION',
            footwearMaterial: 'Matte Nubuck, Sculpted EVA Midsole, Waxed Cotton Laces',
            apparelMaterial: 'Heavyweight Cotton Twill, Brushed Studio Hardware, Archival Cut',
            sizeGuideTitle: 'SIZE GUIDE',
            studioFit: 'STUDIO FIT',
            authTitle: 'STUDIO AUTHENTICATION',
            authDesc: 'Verified & archived by KALDA Jakarta Studio. Dispatched with numbered archive card and dust bag.',
            selectSize: 'SELECT SIZE',
            inStock: 'IN STOCK',
            selectSizeFirst: 'SELECT A SIZE FIRST',
            addToBag: 'ADD TO BAG',
            adding: 'ADDING TO BAG...',
            selectASize: 'SELECT A SIZE',
            footwearContext: 'FOOTWEAR ARCHIVE — SPEC SHEET',
            lookContextSuffix: 'ARCHIVE SPEC',
        },
    },
};

const LanguageContext = createContext({
    lang: 'id',
    setLang: () => {},
    toggleLang: () => {},
    t: DICTIONARY.id,
});

export function LanguageProvider({ children }) {
    const [lang, setLangState] = useState(() => {
        if (typeof window !== 'undefined') {
            const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
            if (saved === 'id' || saved === 'en') {
                return saved;
            }
        }
        return 'id';
    });

    const setLang = useCallback((nextLang) => {
        if (nextLang !== 'id' && nextLang !== 'en') {
            return;
        }
        setLangState(nextLang);
        if (typeof window !== 'undefined') {
            try {
                window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
            } catch {
                // Ignore storage errors
            }
        }
    }, []);

    const toggleLang = useCallback(() => {
        setLang(lang === 'id' ? 'en' : 'id');
    }, [lang, setLang]);

    useEffect(() => {
        if (typeof document !== 'undefined') {
            document.documentElement.lang = lang;
        }
    }, [lang]);

    const value = useMemo(
        () => ({
            lang,
            setLang,
            toggleLang,
            t: DICTIONARY[lang] ?? DICTIONARY.id,
        }),
        [lang, setLang, toggleLang],
    );

    return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
    return useContext(LanguageContext);
}
