// app/resources/page.tsx — Career resources hub.
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { ARTICLES } from '@/lib/resources';
import { AISpark, IconBadge } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { MarketingCta } from '@/components/marketing/MarketingCta';
import { RESOURCE_CATEGORIES } from '@/components/marketing/resourceCategories';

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

const CATEGORY_LABELS = RESOURCE_CATEGORIES;

export default function ResourcesPage() {
  const grouped: Record<string, typeof ARTICLES> = {};
  for (const a of ARTICLES) {
    (grouped[a.category] ||= []).push(a);
  }

  return (
    <>
      <MarketingHero
        pill="Career resources"
        pillIcon={<BookOpen />}
        title="Remote work guides for African talent"
        lead={`${ARTICLES.length} in-depth, no-fluff articles on landing remote work, growing your career, and getting paid in USD from Africa. Updated regularly.`}
        actions={
          <>
            <Link href="/interview-prep" className={buttonVariants({ variant: 'primary', size: 'lg' })}>
              <AISpark className="h-4 w-4" /> AI Interview Prep
            </Link>
            <Link href="/profile" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              <AISpark className="h-4 w-4 text-ai" /> AI CV Review
            </Link>
          </>
        }
      >
        <nav aria-label="Guide categories" className="mt-10">
          <ul className="flex flex-wrap gap-2">
            {Object.keys(grouped).map(cat => {
              const meta = CATEGORY_LABELS[cat];
              const Icon = meta?.icon ?? BookOpen;
              return (
                <li key={cat}>
                  <a
                    href={`#${cat}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-surface/90 px-4 text-sm font-semibold text-ink-2 shadow-xs transition-colors hover:border-primary/40 hover:text-ink sm:min-h-[40px]"
                  >
                    <Icon className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                    {meta?.label ?? cat}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </MarketingHero>

      <MarketingSection className="pt-6 sm:pt-10">
        <div className="space-y-14 sm:space-y-16">
          {Object.entries(grouped).map(([cat, articles]) => {
            const meta = CATEGORY_LABELS[cat];
            const Icon = meta?.icon ?? BookOpen;
            return (
              <section key={cat} id={cat} aria-labelledby={`${cat}-title`} className="scroll-mt-28">
                <div className="flex items-center gap-3 border-b border-line pb-4">
                  <IconBadge tone="primary" size="sm"><Icon /></IconBadge>
                  <h2 id={`${cat}-title`} className="text-xl font-extrabold tracking-[-0.02em] text-ink">{meta?.label ?? cat}</h2>
                  <span className="ml-auto text-sm font-medium text-ink-4">
                    {articles.length} {articles.length === 1 ? 'guide' : 'guides'}
                  </span>
                </div>
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {articles.map(a => (
                    <Link
                      key={a.slug}
                      href={`/resources/${a.slug}`}
                      className="group flex flex-col rounded-lg border border-line bg-surface p-5 shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:hover:translate-y-0 sm:p-6"
                    >
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-4">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {a.readMinutes} min read
                      </p>
                      <h3 className="mt-3 line-clamp-2 text-[17px] font-bold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover:text-primary-ink">{a.title}</h3>
                      <p className="mb-5 mt-2 line-clamp-2 text-sm leading-relaxed text-ink-3">{a.description}</p>
                      <span className="mt-auto inline-flex items-center gap-1 text-[13px] font-semibold text-primary-ink">
                        Read guide <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </MarketingSection>

      <MarketingCta
        title="Turn what you’ve read into applications"
        description="Browse remote roles for free and use the career tools to tailor every application."
      />
    </>
  );
}
