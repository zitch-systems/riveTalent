// app/resources/page.tsx — Career resources hub.
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import library from '@/public/images/scenes/library.jpg';
import { ARTICLES } from '@/lib/resources';
import { buttonVariants } from '@/components/ui/Button';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { MarketingCta } from '@/components/marketing/MarketingCta';
import { ChipRow } from '@/components/marketing/ChipRow';
import { GUIDE_PHOTOS, resourceCategory } from '@/components/marketing/resourceCategories';

const BASE = 'https://www.rivetalent.com';

export const metadata: Metadata = {
  title: 'Career Resources — Remote Work Guides for Africa',
  description: 'Honest guides for landing and keeping a remote job from Africa: salary benchmarks, CV templates, interview prep, country playbooks, and more.',
  alternates: { canonical: `${BASE}/resources` },
  openGraph: {
    title: 'Remote Career Resources for African Workers',
    description: 'In-depth guides on salaries, CV writing, interview prep, and country-specific remote-job strategies.',
    url: `${BASE}/resources`,
    type: 'website',
  },
};

export default function ResourcesPage() {
  const grouped: Record<string, typeof ARTICLES> = {};
  for (const a of ARTICLES) {
    (grouped[a.category] ||= []).push(a);
  }

  const categories = Object.keys(grouped);

  return (
    <>
      <MarketingHero
        title="Remote work guides for African talent"
        lead={`${ARTICLES.length} articles on landing remote work, growing your career and getting paid in US dollars from Africa.`}
        image={library}
        imageClassName="object-[40%_30%]"
        actions={
          <>
            <Link href="/interview-prep" className={buttonVariants({ size: 'lg' })}>AI Interview Prep</Link>
            <Link href="/profile" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>AI CV Review</Link>
          </>
        }
      >
        <ChipRow label="Guide categories" className="mt-8 sm:mt-10" items={categories.map(cat => ({ href: `#${cat}`, label: resourceCategory(cat).label }))} />
      </MarketingHero>

      <MarketingSection className="pt-4 sm:pt-6">
        {Object.entries(grouped).map(([cat, articles]) => {
          const places = articles.filter(a => GUIDE_PHOTOS[a.slug]);
          const rows = articles.filter(a => !GUIDE_PHOTOS[a.slug]);
          return (
            <section key={cat} id={cat} aria-labelledby={`${cat}-title`} className="scroll-mt-20 pt-9 sm:pt-14 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-14">
              <h2 id={`${cat}-title`} className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">{resourceCategory(cat).label}</h2>
              <div className="mt-2 sm:mt-4 lg:mt-0">
                {places.length > 0 && (
                  <ul className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-4 lg:mt-1 xl:grid-cols-4">
                    {places.map(a => (
                      <li key={a.slug}>
                        <Link href={`/resources/${a.slug}`} className="group relative block aspect-[4/5] overflow-hidden rounded-md bg-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas">
                          <Image src={GUIDE_PHOTOS[a.slug].tile} alt="" fill sizes="(min-width: 1280px) 200px, (min-width: 1024px) 400px, 46vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none" />
                          <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#070e1c]/90 via-[#070e1c]/40 via-45% to-transparent to-80%" />
                          <h3 className="absolute inset-x-0 bottom-0 p-3 text-pretty text-base font-bold leading-snug text-white sm:p-4 sm:text-md">{a.title}</h3>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {rows.length > 0 && (
                  <ul className="divide-y divide-line lg:-mt-5">
                    {rows.map(a => (
                      <li key={a.slug}>
                        <Link href={`/resources/${a.slug}`} className="group grid gap-x-8 rounded-sm py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:grid-cols-[minmax(0,1fr)_5rem] sm:py-5">
                          <h3 className="text-pretty text-md font-bold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover:text-primary-ink">{a.title}</h3>
                          <p className="tabular mt-1 text-sm text-ink-4 sm:mt-0.5 sm:text-right">{a.readMinutes} min read</p>
                          <p className="mt-1 hidden max-w-[62ch] text-base leading-relaxed text-ink-3 sm:block">{a.description}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          );
        })}
      </MarketingSection>

      <MarketingCta
        title="Turn what you’ve read into applications"
        description="Browse remote roles for free and use the career tools to tailor every application."
      />
    </>
  );
}
