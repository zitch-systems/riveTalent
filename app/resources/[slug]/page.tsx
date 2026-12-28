// app/resources/[slug]/page.tsx — Per-article page.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Clock, Calendar } from 'lucide-react';
import { ARTICLES, findArticle } from '@/lib/resources';
import { ArticleJsonLd } from '@/components/seo/ArticleJsonLd';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import { PLAN_PRICE } from '@/lib/plan-display';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { LogoMark } from '@/components/brand/Logo';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingCta } from '@/components/marketing/MarketingCta';
import { ArticleToc, headingIds } from '@/components/marketing/ArticleToc';
import { resourceCategory } from '@/components/marketing/resourceCategories';

const BASE = 'https://www.rivetalent.com';

export function generateStaticParams() {
  return ARTICLES.map(a => ({ slug: a.slug }));
}

// Author byline. The audit flagged Organization-as-author as an E-E-A-T
// weakness — Google + AI engines weight named human authors as more
// citation-worthy. "RemoteJobs44 Editorial" is fine for a team byline
// without inventing fake names; the matching authorUrl links to /about
// where the team's mission is described.
const AUTHOR_NAME = 'RemoteJobs44 Editorial';
const AUTHOR_URL  = `${BASE}/about#editorial`;
// Visible byline (rebrand). AUTHOR_NAME above still feeds the metadata and
// Article JSON-LD unchanged.
const AUTHOR_DISPLAY_NAME = 'RiveTalent AI Editorial';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = findArticle((await params).slug);
  if (!a) return {};
  const url = `${BASE}/resources/${a.slug}`;
  // Per-article OG image — was sharing the generic site OG before.
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(a.title)}&subtitle=${encodeURIComponent('RemoteJobs44 Resources')}`;
  return {
    title: `${a.title} | RiveTalent AI`,
    description: a.description,
    alternates: { canonical: url },
    openGraph: {
      title: a.title,
      description: a.description,
      url,
      type: 'article',
      publishedTime: a.updated,
      authors: [AUTHOR_NAME],
      images: [{ url: ogImage, width: 1200, height: 630 }],
    },
    twitter: { card: 'summary_large_image', title: a.title, description: a.description, images: [ogImage] },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const a = findArticle((await params).slug);
  if (!a) notFound();

  const url = `${BASE}/resources/${a.slug}`;
  const category = resourceCategory(a.category);
  const CategoryIcon = category.icon;
  const ids = headingIds(a.sections.map(s => s.heading));
  const related = ARTICLES.filter(o => o.category === a.category && o.slug !== a.slug).slice(0, 3);

  return (
    <>
      <ArticleJsonLd
        url={url}
        title={a.title}
        description={a.description}
        datePublished={a.updated}
        dateModified={a.updated}
        authorName={AUTHOR_NAME}
        authorUrl={AUTHOR_URL}
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home',      href: '/'           },
          { name: 'Resources', href: '/resources'  },
          { name: a.title,     href: `/resources/${a.slug}` },
        ]}
      />

      <MarketingHero
        size="md"
        containerClassName="max-w-[1080px]"
        back={{ href: '/resources', label: 'All resources' }}
        pill={category.label}
        pillIcon={<CategoryIcon />}
        title={a.title}
        lead={a.description}
      >
        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-ink-3">
          <span className="inline-flex items-center gap-2.5">
            <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full bg-navy dark:bg-surface-3">
              <LogoMark tone="dark" title="" className="h-[11px]" />
            </span>
            <span>
              By{' '}
              <a href="/about#editorial" className="font-semibold text-ink underline-offset-4 hover:text-primary-ink hover:underline">
                {AUTHOR_DISPLAY_NAME}
              </a>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-ink-4" aria-hidden="true" /> {a.readMinutes} min read</span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-ink-4" aria-hidden="true" />
            Updated <time dateTime={a.updated}>{new Date(a.updated).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</time>
          </span>
        </div>
      </MarketingHero>

      <Container className="max-w-[1080px] pb-16 sm:pb-24">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_240px] lg:gap-16">
          <ArticleToc
            items={a.sections.map((s, i) => ({ id: ids[i], label: s.heading }))}
            className="lg:sticky lg:top-28 lg:order-2 lg:self-start"
          />

          <article className="prose min-w-0 max-w-[700px] dark:prose-invert lg:order-1 prose-h2:mb-3 prose-h2:mt-12 prose-h2:scroll-mt-28 prose-h2:text-[1.5rem] prose-h2:font-extrabold prose-h2:leading-tight prose-p:text-[17px] prose-p:leading-[1.8] [&>section:first-child>h2]:mt-0">
            {a.sections.map((s, i) => (
              <section key={i}>
                <h2 id={ids[i]}>{s.heading}</h2>
                <p>{s.body}</p>
              </section>
            ))}
          </article>
        </div>

        {related.length > 0 && (
          <section aria-labelledby="related-title" className="mt-16 border-t border-line pt-12 sm:mt-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="related-title" className="text-xl font-extrabold tracking-[-0.02em] text-ink">More in {category.label.toLowerCase()}</h2>
              <Link href="/resources" className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-semibold text-primary-ink hover:underline sm:min-h-0">
                All resources <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map(r => (
                <Link
                  key={r.slug}
                  href={`/resources/${r.slug}`}
                  className="group flex flex-col rounded-lg border border-line bg-surface p-5 shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:hover:translate-y-0"
                >
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-4">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {r.readMinutes} min read
                  </p>
                  <h3 className="mt-3 line-clamp-2 text-base font-bold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover:text-primary-ink">{r.title}</h3>
                  <span className="mt-auto inline-flex items-center gap-1 pt-4 text-[13px] font-semibold text-primary-ink">
                    Read guide <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </Container>

      <MarketingCta
        title="Ready to apply?"
        description={`Browse remote jobs for free. Apply from ${PLAN_PRICE.dayPass} with a Day Pass.`}
        actions={
          <>
            <Link href="/jobs" className={buttonVariants({ variant: 'primary', size: 'xl' })}>
              Browse jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/interview-prep" className={buttonVariants({ variant: 'outline-light', size: 'xl' })}>
              AI Interview Prep
            </Link>
          </>
        }
      />
    </>
  );
}
