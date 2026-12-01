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
            <div className="min-h-screen bg-[#F5F5F4] text-[#111111] flex flex-col">
                <header className="sticky top-0 z-40 bg-[#F5F5F4]/95 backdrop-blur-sm border-b border-[#E5E5E5]">
                    <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-6 md:px-10">
                        <Link
                            href="/"
                            className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[0.16em] uppercase text-[#111111]"
                        >
                            KALDA
                        </Link>

                        <nav className="hidden sm:flex items-center gap-8 text-xs uppercase tracking-[0.14em] text-[#7A7873]">
                            <a href="/#lookbook" className="hover:text-[#111111] transition-colors">
                                Lookbook
                            </a>
                            <a href="/#sneakers" className="hover:text-[#111111] transition-colors">
                                Sneakers
                            </a>
                        </nav>

                        <button
                            type="button"
                            onClick={() => setIsBagOpen(true)}
                            className="flex items-center gap-2 border border-[#DCDAD5] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-medium uppercase tracking-[0.12em] text-[#111111] transition-colors hover:border-[#111111]"
                        >
                            <span>Bag</span>
                            <span className="text-[#7A7873]">({bagCount})</span>
                        </button>
                    </div>
                </header>

                <main className="flex-1">{children}</main>

                <footer className="border-t border-[#E5E5E5] bg-[#EFEFED]">
                    <div className="mx-auto flex max-w-[1440px] flex-col sm:flex-row items-start sm:items-center justify-between gap-2 px-6 py-6 md:px-10 text-[11px] uppercase tracking-[0.14em] text-[#7A7873]">
                        <span>KALDA — Jakarta Studio Archive</span>
                        <div className="flex items-center gap-6">
                            <a href="/#lookbook" className="hover:text-[#111111] transition-colors">
                                Lookbook
                            </a>
                            <a href="/#sneakers" className="hover:text-[#111111] transition-colors">
                                Sneakers
                            </a>
                            <span>IDR</span>
                        </div>
                    </div>
                </footer>

                <BagDrawer open={isBagOpen} onClose={() => setIsBagOpen(false)} />
            </div>
        </BagDrawerContext.Provider>
    );
}
