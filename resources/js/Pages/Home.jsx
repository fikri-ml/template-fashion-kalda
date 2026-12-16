import { Head, usePage } from '@inertiajs/react';
import { useMemo } from 'react';
import LookbookSection from '../Components/LookbookSection';
import SneakerShowcaseSection from '../Components/SneakerShowcaseSection';
import StorefrontLayout from '../Layouts/StorefrontLayout';

export default function Home({
    looks = [],
    featuredSneakers = [],
    campaignBanners = [],
    homeSections = [],
}) {
    const { siteSettings } = usePage().props;
    const activeBanner = Array.isArray(campaignBanners) && campaignBanners.length > 0 ? campaignBanners[0] : null;
    const archiveSneakers = useMemo(
        () =>
            featuredSneakers.filter(
                (item) => String(item?.category ?? '').toLowerCase() === 'footwear',
            ),
        [featuredSneakers],
    );

    const footwearIds = useMemo(
        () => archiveSneakers.map((item) => Number(item.id)),
        [archiveSneakers],
    );

    return (
        <StorefrontLayout homeSections={homeSections}>
            <Head title={siteSettings?.seo?.meta_title || 'Editorial Footwear & Lookbook'} />
            {activeBanner && (
                <section className="mx-auto max-w-[1440px] px-6 pt-6 md:px-10">
                    <div className="flex flex-wrap items-center justify-between gap-4 border border-[#DCD9D2] bg-[#EAE8E3] px-6 py-4">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111111]">
                                {activeBanner.title}
                            </p>
                            {activeBanner.message && (
                                <p className="mt-1 text-xs text-[#6E6C67]">{activeBanner.message}</p>
                            )}
                        </div>
                        {activeBanner.link_label && activeBanner.link_url && (
                            <a
                                href={activeBanner.link_url}
                                className="inline-block border border-[#111111] px-4 py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F5F5F4]"
                            >
                                {activeBanner.link_label}
                            </a>
                        )}
                    </div>
                </section>
            )}
            <LookbookSection looks={looks} footwearIds={footwearIds} />
            <SneakerShowcaseSection sneakers={archiveSneakers} />
        </StorefrontLayout>
    );
}
