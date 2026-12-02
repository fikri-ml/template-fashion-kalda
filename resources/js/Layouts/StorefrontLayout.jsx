import { Link, usePage } from '@inertiajs/react';
import { ShoppingBag } from 'lucide-react';
import { createContext, useContext, useState } from 'react';
import BagDrawer from '../Components/BagDrawer';

const BagDrawerContext = createContext({
    openBag: () => {},
    closeBag: () => {},
});

export function useBagDrawer() {
    return useContext(BagDrawerContext);
}

export default function StorefrontLayout({ children }) {
    const { bag } = usePage().props;
    const [isBagOpen, setIsBagOpen] = useState(false);
    const bagCount = bag?.count ?? 0;

    return (
        <BagDrawerContext.Provider
            value={{
                openBag: () => setIsBagOpen(true),
                closeBag: () => setIsBagOpen(false),
            }}
        >
            <div className="flex min-h-screen flex-col bg-canvas text-ink">
                <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
                    <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-6 px-6 md:px-10">
                        <div className="flex items-center gap-10">
                            <Link
                                href="/"
                                className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-[-0.03em] text-ink"
                            >
                                Kalda
                            </Link>

                            <nav className="hidden items-center gap-7 text-sm text-muted sm:flex">
                                <a href="/#lookbook" className="transition-colors hover:text-ink">
                                    Lookbook
                                </a>
                                <a href="/#sneakers" className="transition-colors hover:text-ink">
                                    Sneakers
                                </a>
                            </nav>
                        </div>

                        <div className="flex items-center gap-4">
                            <span className="hidden text-xs text-muted lg:inline">Jakarta, Indonesia</span>
                            <button
                                type="button"
                                onClick={() => setIsBagOpen(true)}
                                className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink"
                            >
                                <ShoppingBag className="h-4 w-4" strokeWidth={1.6} />
                                <span className="hidden sm:inline">Bag</span>
                                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-subtle px-1.5 text-[11px] font-semibold text-ink">
                                    {bagCount}
                                </span>
                            </button>
                        </div>
                    </div>
                </header>

                <main className="flex-1">{children}</main>

                <footer className="border-t border-line bg-canvas">
                    <div className="mx-auto flex max-w-[1440px] flex-col gap-8 px-6 py-10 md:px-10 lg:flex-row lg:items-end lg:justify-between">
                        <div className="max-w-sm">
                            <Link
                                href="/"
                                className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-[-0.03em] text-ink"
                            >
                                Kalda
                            </Link>
                            <p className="mt-3 text-sm leading-relaxed text-muted">
                                Independent footwear and ready-to-wear, designed and assembled in Jakarta.
                            </p>
                        </div>

                        <div className="flex flex-col gap-6 text-sm sm:flex-row sm:gap-12">
                            <div className="flex flex-col gap-2">
                                <span className="text-xs font-medium text-muted">Browse</span>
                                <a href="/#lookbook" className="text-ink transition-colors hover:text-olive">
                                    Lookbook
                                </a>
                                <a href="/#sneakers" className="text-ink transition-colors hover:text-olive">
                                    Sneakers
                                </a>
                            </div>
                            <div className="flex flex-col gap-2">
                                <span className="text-xs font-medium text-muted">Studio</span>
                                <a href="mailto:hello@kalda.id" className="text-ink transition-colors hover:text-olive">
                                    hello@kalda.id
                                </a>
                                <span className="text-muted">Jakarta, ID</span>
                            </div>
                        </div>
                    </div>

                    <div className="border-t border-line">
                        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-6 py-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between md:px-10">
                            <span>© {new Date().getFullYear()} Kalda Studio. All rights reserved.</span>
                            <span>Prices in Indonesian rupiah</span>
                        </div>
                    </div>
                </footer>

                <BagDrawer open={isBagOpen} onClose={() => setIsBagOpen(false)} />
            </div>
        </BagDrawerContext.Provider>
    );
}
