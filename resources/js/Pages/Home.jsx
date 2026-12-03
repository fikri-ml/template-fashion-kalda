import { Head } from '@inertiajs/react';
import LookbookSection from '../Components/LookbookSection';
import SneakerShowcaseSection from '../Components/SneakerShowcaseSection';
import StorefrontLayout from '../Layouts/StorefrontLayout';

export default function Home({ looks = [], featuredSneakers = [] }) {
    return (
        <StorefrontLayout>
            <Head title="Editorial Footwear & Lookbook" />
            <LookbookSection looks={looks} />
            <SneakerShowcaseSection sneakers={featuredSneakers} />
        </StorefrontLayout>
    );
}
