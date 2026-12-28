// components/jobs/SliceListing.tsx
// Renders a single "slice" landing page: heading, blurb, then a clean list of
// the first ~30 jobs that match the filter, with a CTA to view all matches.
// Used by /jobs/category/[slug], /jobs/country/[slug], /jobs/skill/[slug],
// /jobs/timezone/[slug], and /jobs/region/[slug].
import Link from 'next/link';
import { ArrowRight, MapPin, Building2, Briefcase, ChevronRight, Clock } from 'lucide-react';
import { formatRelativeDate } from '@/lib/utils';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import { FaqJsonLd } from '@/components/seo/FaqJsonLd';
import { CompanyMask } from '@/components/jobs/CompanyMask';
import { Card, Container, EmptyState, Eyebrow } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { SearchArt } from '@/components/brand/Illustrations';

interface Job {
  id: string;
  title: string;
  company: string;
  location?: string;
  posted_at?: string;
}

// Same base-URL pattern used in /jobs/[id] + sitemap; preview deploys
// emit ItemList URLs at their own origin instead of leaking to prod.
const BASE = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://remotejobs44.com').replace(/\/$/, '');

export function SliceListing({
  title,
  blurb,
  jobs,
  total,
  browseHref,
  breadcrumbs,
  faqs,
  relatedLinks,
}: {
  title: string;
  blurb: string;
  jobs: Job[];
  total: number;
  browseHref: string;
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
      name: `${j.title} at ${j.company}`,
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

  return (
    <>
      {breadcrumbs && breadcrumbs.length > 0 && <BreadcrumbJsonLd items={breadcrumbs} />}
      {faqs && faqs.length > 0 && <FaqJsonLd items={faqs} />}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionPage).replace(/</g, '\\u003c') }}
      />

      <section className="relative isolate overflow-hidden border-b border-line">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-gradient-to-b from-mist via-canvas to-canvas dark:from-night-900 dark:via-canvas" />
          <div className="absolute inset-0 bg-grid mask-radial opacity-60 dark:opacity-40" />
          <div className="absolute -right-40 -top-48 h-[560px] w-[560px] rounded-full bg-brand-400/25 blur-[130px] dark:bg-brand-600/20" />
        </div>
        <Container className="max-w-[1040px] pb-9 pt-6 sm:pb-12 sm:pt-10">
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="mb-6">
              <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-4">
                {breadcrumbs.map((crumb, i) => {
                  const last = i === breadcrumbs.length - 1;
                  return (
                    <li key={crumb.href} className="flex items-center gap-1.5">
                      {i > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
                      {last ? (
                        <span aria-current="page" className="font-medium text-ink-2">{crumb.name}</span>
                      ) : (
                        <Link href={crumb.href} className="rounded-sm transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{crumb.name}</Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}
          <Eyebrow>Remote job collection</Eyebrow>
          <h1 className="mt-3 max-w-3xl text-balance text-display-3 font-extrabold text-ink">{title}</h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-3 sm:text-md">{blurb}</p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface/90 px-3 py-1.5 text-[13px] font-semibold text-ink shadow-xs">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-50 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            <span><span className="tabular">{total.toLocaleString()}</span> open roles</span>
          </p>
        </Container>
      </section>

      <Container className="max-w-[1040px] py-8 sm:py-10">
        {jobs.length === 0 ? (
          <Card padding="none" className="shadow-card">
            <EmptyState
              headingLevel="h2"
              art={<SearchArt />}
              title="No matching jobs right now"
              description="New listings get added every few hours."
              actions={
                <Link href="/jobs" className={buttonVariants({ size: 'lg' })}>
                  Browse all jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              }
            />
          </Card>
        ) : (
          <Card as="ul" padding="none" role="list" className="divide-y divide-line overflow-hidden shadow-card">
            {jobs.map(j => (
              <li key={j.id}>
                <Link
                  href={`/jobs/${j.id}`}
                  className="group flex items-center gap-4 px-4 py-4 transition-colors duration-150 hover:bg-surface-2/70 focus-visible:bg-surface-2/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-5"
                >
                  <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-surface-2 text-ink-4 ring-1 ring-inset ring-line">
                    <Briefcase className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold tracking-[-0.01em] text-ink transition-colors group-hover:text-primary-ink">{j.title}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-3">
                      <span className="inline-flex min-w-0 items-center gap-1.5"><Building2 className="h-3.5 w-3.5 shrink-0 text-ink-4" aria-hidden="true" /><CompanyMask company={j.company} /></span>
                      {j.location && <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0 text-ink-4" aria-hidden="true" />{j.location}</span>}
                      {j.posted_at && <span className="inline-flex items-center gap-1.5 text-ink-4"><Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{formatRelativeDate(j.posted_at)}</span>}
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-5 transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-primary-ink motion-reduce:transition-none" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </Card>
        )}

        {/* An empty slice already offers "Browse all jobs" above; a
            "See all 0 jobs" link would only repeat the empty count. */}
        {total > 0 && (
          <div className="mt-6 flex justify-center">
            <Link href={browseHref} className={buttonVariants({ variant: jobs.length === 0 ? 'secondary' : 'primary', size: 'lg' })}>
              See all {total.toLocaleString()} jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* Visible FAQ section — same Q&A pairs as the FAQPage JSON-LD
            above. Users get the content directly; Google + Perplexity +
            ChatGPT can extract the rich-result accordion from the schema. */}
        {faqs && faqs.length > 0 && (
          <section aria-labelledby="slice-faq-heading" className="mt-14 border-t border-line pt-10">
            <h2 id="slice-faq-heading" className="text-xl font-bold tracking-[-0.02em] text-ink sm:text-2xl">
              Frequently asked
            </h2>
            <div className="mt-6 grid gap-3 md:grid-cols-2">
              {faqs.map((faq, i) => (
                <div key={i} className="rounded-lg border border-line bg-surface p-5 shadow-xs">
                  <h3 className="text-[15px] font-bold leading-snug text-ink">
                    {faq.q}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-3">
                    {faq.a}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {relatedLinks && relatedLinks.length > 0 && (
          <nav aria-labelledby="slice-related-heading" className="mt-12 border-t border-line pt-8">
            <h2 id="slice-related-heading" className="text-xs font-bold uppercase tracking-[0.12em] text-ink-4">
              Browse related
            </h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {relatedLinks.map(link => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-2 shadow-xs transition-colors duration-150 hover:border-primary/40 hover:bg-primary-soft hover:text-primary-soft-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-9"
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
