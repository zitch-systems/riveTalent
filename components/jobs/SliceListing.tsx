// components/jobs/SliceListing.tsx
// Renders a single "slice" landing page: heading, blurb, then a clean list of
// up to 30 jobs from lib/jobs/landing.ts, with links to the full lists.
// Used by /jobs/category, /skill, /industry, /country, /region, /city and
// /timezone. The HTML is the same for every visitor, so it carries no employer
// names: they are a Pro feature.
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn, formatRelativeDate } from '@/lib/utils';
import { renderTime } from '@/lib/render-time';
import { statedLocation } from '@/lib/jobs/location-disclosure';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import { FaqJsonLd } from '@/components/seo/FaqJsonLd';
import { EmployerName } from '@/components/jobs/EmployerName';
import { PlacePhoto, PlaceTime } from '@/components/jobs/PlaceClock';
import type { SlicePhoto } from '@/components/jobs/slice-photos';
import type { ListingJob } from '@/lib/jobs/landing';
import { Card, Container, EmptyState } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { SearchArt } from '@/components/brand/Illustrations';

// Same base-URL pattern used in /jobs/[id] + sitemap; preview deploys
// emit ItemList URLs at their own origin instead of leaking to prod.
const BASE = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.rivetalent.com').replace(/\/$/, '');

export function SliceListing({
  title,
  blurb,
  jobs,
  summary,
  browse,
  breadcrumbs,
  faqs,
  relatedLinks,
  photo,
}: {
  title: string;
  blurb: string;
  jobs: ListingJob[];
  /** How many jobs there are, in words: "412 open roles". */
  summary: string | null;
  /** Links to the full lists on /jobs, the main one first. */
  browse: Array<{ label: string; href: string }>;
  /**
   * Breadcrumb trail for sitelinks. The page passes its own crumbs in
   * (e.g. category page → ['Home', 'Jobs', 'Engineering']); we drop the
   * BreadcrumbList JSON-LD here so Google renders sitelinks in SERPs.
   */
  breadcrumbs?: Array<{ name: string; href: string }>;
  /**
   * Page-relevant Q&A items. Rendered visibly as an accordion-free FAQ
   * block AND emitted as FAQPage JSON-LD (rich-result target). See
   * lib/seo-faqs.ts for the per-slice templates.
   */
  faqs?: Array<{ q: string; a: string }>;
  /**
   * Internal links to sibling landing pages — same category, same skill
   * family, neighbouring region/timezone, etc. Recirculates PageRank
   * across the programmatic SEO surface so the 200+ landing pages stop
   * being orphans of the global nav.
   */
  relatedLinks?: Array<{ label: string; href: string }>;
  /** The place or workplace behind the title, from slice-photos.ts. */
  photo?: SlicePhoto;
}) {
  // ItemList JSON-LD — gives Google + AI engines (Perplexity, ChatGPT,
  // ClaudeBot, Gemini) a structured signal that this slice is a curated
  // jobs feed. Pairs with the BreadcrumbList + FAQPage above to make the
  // slice page a citable answer source. Cap at 25 items — long ItemLists
  // are deprioritised in rich-result eligibility.
  const itemList = jobs.length > 0 ? {
    '@type': 'ItemList',
    name: title,
    numberOfItems: jobs.length,
    itemListElement: jobs.slice(0, 25).map((j, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${BASE}/jobs/${j.id}`,
      name: j.title,
    })),
  } : null;

  // CollectionPage wrapper (SEO audit gap, docs/SEO_REPORT.md): the bare
  // ItemList said "here is a list" but nothing declared the PAGE ITSELF a
  // curated collection — the signal Google's collection rich-results and AI
  // engines key on. mainEntity carries the ItemList when jobs exist; the
  // CollectionPage (name/description/url) is emitted even for an empty
  // slice so the page type is always declared. URL derives from the last
  // breadcrumb (every slice passes its own path there).
  const lastCrumb = breadcrumbs && breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1] : null;
  const collectionPage = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description: blurb,
    ...(lastCrumb ? { url: `${BASE}${lastCrumb.href}` } : {}),
    ...(itemList ? { mainEntity: itemList } : {}),
  };

  // So the photo starts in roughly the right light; the browser corrects it.
  const renderedAt = renderTime();

  return (
    <>
      {breadcrumbs && breadcrumbs.length > 0 && <BreadcrumbJsonLd items={breadcrumbs} />}
      {faqs && faqs.length > 0 && <FaqJsonLd items={faqs} />}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionPage).replace(/</g, '\\u003c') }}
      />

      <Container className="max-w-[1040px] pb-14 sm:pb-24">
        {/* On phones the title sits on the photo, edge to edge. From lg the
            photo is a window beside it. */}
        <header className="grid lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[1fr_auto] lg:gap-x-14 lg:pt-10">
          {photo && (
            <div
              className="relative -mx-5 overflow-hidden bg-navy [grid-area:1/1] sm:-mx-6 lg:mx-0 lg:aspect-[4/3] lg:rounded-xl lg:[grid-area:1/2/3/3]"
            >
              <PlacePhoto
                photo={photo}
                timeZone={photo.clock?.timeZone}
                renderedAt={renderedAt}
                loading="eager"
                fetchPriority="high"
                sizes="(min-width: 1024px) 400px, 100vw"
              />
              {photo.clock && (
                <p className="tabular absolute inset-x-0 bottom-0 hidden bg-shade-tile p-5 pt-12 text-md font-semibold text-white lg:block">
                  <PlaceTime {...photo.clock} />
                </p>
              )}
            </div>
          )}

          <div className={cn('relative', photo ? '-mx-5 mt-0 self-end bg-shade px-5 pb-5 pt-24 text-white [grid-area:1/1] sm:-mx-6 sm:mt-16 sm:px-6 lg:m-0 lg:bg-none lg:p-0 lg:text-ink' : 'pt-6 text-ink')}>
            {breadcrumbs && breadcrumbs.length > 0 && (
              <nav aria-label="Breadcrumb">
                <ol className={cn('flex flex-wrap items-center gap-1.5 text-sm', photo ? 'text-white/85 lg:text-ink-3' : 'text-ink-3')}>
                  {breadcrumbs.map((crumb, i) => {
                    const last = i === breadcrumbs.length - 1;
                    return (
                      <li key={crumb.href} className="flex items-center gap-1.5">
                        {i > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
                        {last ? (
                          <span aria-current="page" className="font-semibold">{crumb.name}</span>
                        ) : (
                          <Link href={crumb.href} className="-my-1 rounded-sm py-1 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current">{crumb.name}</Link>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </nav>
            )}
            <h1 className="mt-2 text-balance text-display-2 font-extrabold lg:mt-4">{title}</h1>
            {photo?.clock && (
              <p className="tabular mt-2 text-md font-semibold lg:hidden"><PlaceTime {...photo.clock} /></p>
            )}
          </div>

          <div className="pt-5 lg:pt-4 lg:[grid-area:2/1]">
            {summary && <p className="tabular text-md font-bold tracking-[-0.015em] text-ink">{summary}</p>}
            <p className="mt-1 max-w-[62ch] text-pretty text-base leading-relaxed text-ink-3 sm:text-md">{blurb}</p>
          </div>
        </header>

        {jobs.length === 0 ? (
          <Card padding="none" className="mt-8 shadow-card sm:mt-12">
            <EmptyState
              headingLevel="h2"
              art={<SearchArt />}
              title="No matching jobs right now"
              description="New listings get added every few hours."
              actions={<Link href="/jobs" className={buttonVariants({ size: 'lg' })}>Browse all jobs</Link>}
            />
          </Card>
        ) : (
          <ul className="mt-6 divide-y divide-line border-y border-line sm:mt-12">
            {jobs.map(j => (
              <li key={j.id}>
                <Link
                  href={`/jobs/${j.id}`}
                  className="group flex flex-col gap-x-8 gap-y-1 rounded-sm py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:flex-row sm:items-baseline sm:justify-between sm:py-5"
                >
                  <span className="min-w-0">
                    <span className="block text-pretty text-md font-bold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover:text-primary-ink">{j.title}</span>
                    <span className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-ink-3">
                      <span>{statedLocation(j.location) ?? 'Location not stated'}</span>
                      <EmployerName />
                    </span>
                  </span>
                  {j.postedAt && <span className="shrink-0 text-sm text-ink-4">{formatRelativeDate(j.postedAt)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {/* An empty page already offers "Browse all jobs" above. */}
        {jobs.length > 0 && browse.length > 0 && (
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {browse.map((link, i) => (
              <Link key={link.href} href={link.href} className={buttonVariants({ variant: i === 0 ? 'primary' : 'secondary', size: 'lg' })}>
                {link.label}
              </Link>
            ))}
          </div>
        )}

        {/* Visible FAQ section — same Q&A pairs as the FAQPage JSON-LD
            above. Users get the content directly; Google + Perplexity +
            ChatGPT can extract the rich-result accordion from the schema. */}
        {faqs && faqs.length > 0 && (
          <section aria-labelledby="slice-faq-heading" className="mt-14 sm:mt-20">
            <h2 id="slice-faq-heading" className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">Frequently asked</h2>
            <div className="mt-3 grid md:mt-6 md:grid-cols-2 md:gap-x-14">
              {faqs.map((faq, i) => (
                <div key={i} className="border-t border-line py-5 sm:py-6">
                  <h3 className="text-md font-bold leading-snug tracking-[-0.015em] text-ink">{faq.q}</h3>
                  <p className="mt-2 max-w-[62ch] text-base leading-relaxed text-ink-3">{faq.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {relatedLinks && relatedLinks.length > 0 && (
          <nav aria-labelledby="slice-related-heading" className="mt-10 sm:mt-14">
            <h2 id="slice-related-heading" className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">Browse related</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {relatedLinks.map(link => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:border-primary/50 hover:text-primary-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </Container>
    </>
  );
}
