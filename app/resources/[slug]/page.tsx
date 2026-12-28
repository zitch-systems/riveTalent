// app/resources/[slug]/page.tsx — Per-article page.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ARTICLES, findArticle } from '@/lib/resources';
import { ArticleJsonLd } from '@/components/seo/ArticleJsonLd';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import { PLAN_PRICE } from '@/lib/plan-display';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { Byline } from '@/components/marketing/Byline';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingCta } from '@/components/marketing/MarketingCta';
import { ArticleToc, headingIds } from '@/components/marketing/ArticleToc';
import { GUIDE_PHOTOS, resourceCategory } from '@/components/marketing/resourceCategories';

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
  const photo = GUIDE_PHOTOS[a.slug];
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
        back={{ href: '/resources', label: 'All guides' }}
        label={category.label}
        title={a.title}
        lead={a.description}
        image={photo?.wide}
        imageClassName={photo?.position}
      >
        <Byline author={AUTHOR_DISPLAY_NAME} className={photo ? 'mt-6' : 'mt-5'}>
          <span>Updated <time dateTime={a.updated}>{new Date(a.updated).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</time></span>
          <span>{a.readMinutes} min read</span>
        </Byline>
      </MarketingHero>

      <Container className="max-w-[1080px] pb-14 pt-8 sm:pb-20 sm:pt-12">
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
          <section aria-labelledby="related-title" className="mt-12 border-t border-line pt-9 sm:mt-16 sm:pt-12">
            <h2 id="related-title" className="text-xl font-extrabold tracking-[-0.025em] text-ink">More in {category.label}</h2>
            <ul className="mt-2 divide-y divide-line sm:mt-4">
              {related.map(r => (
                <li key={r.slug}>
                  <Link href={`/resources/${r.slug}`} className="group flex flex-col gap-x-8 gap-y-1 rounded-sm py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:flex-row sm:items-baseline sm:justify-between">
                    <h3 className="text-pretty text-md font-bold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover:text-primary-ink">{r.title}</h3>
                    <p className="tabular shrink-0 text-sm text-ink-4">{r.readMinutes} min read</p>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/resources" className="mt-4 inline-flex min-h-11 items-center text-base font-semibold text-primary-ink underline-offset-4 hover:underline">See all guides</Link>
          </section>
        )}
      </Container>

      <MarketingCta
        title="Ready to apply?"
        description={`Browse remote jobs for free. Apply from ${PLAN_PRICE.dayPass} with a Day Pass.`}
        actions={
          <>
            <Link href="/jobs" className={buttonVariants({ size: 'lg' })}>Browse jobs</Link>
            <Link href="/interview-prep" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>AI Interview Prep</Link>
          </>
        }
      />
    </>
  );
}
