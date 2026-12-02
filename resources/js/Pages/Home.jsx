import { Head } from '@inertiajs/react';
import LookbookSection from '../Components/LookbookSection';
import SneakerShowcaseSection from '../Components/SneakerShowcaseSection';
import StorefrontLayout from '../Layouts/StorefrontLayout';

function StorefrontEmptyState() {
    return (
        <section className="mx-auto flex min-h-[70vh] max-w-[720px] flex-col items-center justify-center px-6 py-20 text-center">
            <span className="badge bg-olive-soft text-olive">Studio note</span>
            <h1 className="mt-5 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-[-0.04em] text-ink md:text-5xl">
                The next edit is in the works.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
                We are photographing new looks and footwear in the Jakarta studio. Check back soon, or write to us
                for early access to the next release.
            </p>
            <a href="mailto:hello@kalda.id" className="btn-secondary mt-8">
                Contact the studio
            </a>
        </section>
    );
}

export default function Home({ looks = [], featuredSneakers = [] }) {
    const hasPublishedContent = looks.length > 0 || featuredSneakers.length > 0;

    return (
        <StorefrontLayout>
            <Head title="Footwear & Ready-to-Wear" />
            {hasPublishedContent ? (
                <>
                    <LookbookSection looks={looks} />
                    <SneakerShowcaseSection sneakers={featuredSneakers} />
                </>
            ) : (
                <StorefrontEmptyState />
            )}
        </StorefrontLayout>
    );
}
