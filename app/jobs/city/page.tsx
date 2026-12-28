// app/jobs/city/page.tsx — City hub index.
//
// Parent index for the per-city landing pages (/jobs/city/[slug]). Gives the
// city tree a single crawlable hub with descriptive internal links + an
// ItemList so each city page gets a sitewide anchor instead of living only in
// the sitemap.
import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin, ArrowRight, ChevronRight } from 'lucide-react';
import { Container, Eyebrow } from '@/components/ui/primitives';
import { CITIES } from '@/lib/seo-extra';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Remote Jobs by City — Lagos, Nairobi, Accra, Cairo & More | RiveTalent AI',
  description: `Remote jobs open to candidates in ${CITIES.length} African cities — Lagos, Abuja, Nairobi, Accra, Cairo, Cape Town and more. Work from home for global companies.`,
  alternates: { canonical: `${BASE}/jobs/city` },
  openGraph: {
    title: 'Remote Jobs by City | RiveTalent AI',
    description: 'Find remote roles open to your city — Lagos, Nairobi, Accra, Cairo, Cape Town, Kigali and more.',
    url: `${BASE}/jobs/city`,
    type: 'website',
  },
};

const ITEMLIST_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'Remote Jobs by City',
  numberOfItems: CITIES.length,
  itemListElement: CITIES.map((c, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    url: `${BASE}/jobs/city/${c.slug}`,
    name: `Remote Jobs in ${c.label}`,
  })),
};

export default function CityHub() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ITEMLIST_JSONLD).replace(/</g, '\\u003c') }}
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', href: '/'          },
          { name: 'Jobs', href: '/jobs'      },
          { name: 'City', href: '/jobs/city' },
        ]}
      />

      <section className="relative isolate overflow-hidden border-b border-line">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-gradient-to-b from-mist via-canvas to-canvas dark:from-night-900 dark:via-canvas" />
          <div className="absolute inset-0 bg-grid mask-radial opacity-60 dark:opacity-40" />
          <div className="absolute -right-40 -top-48 h-[560px] w-[560px] rounded-full bg-brand-400/25 blur-[130px] dark:bg-brand-600/20" />
        </div>
        <Container className="max-w-[1040px] pb-9 pt-6 sm:pb-12 sm:pt-10">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-4">
              <li><Link href="/" className="rounded-sm transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Home</Link></li>
              <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
              <li><Link href="/jobs" className="rounded-sm transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Jobs</Link></li>
              <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
              <li aria-current="page" className="font-medium text-ink-2">City</li>
            </ol>
          </nav>
          <Eyebrow>By city</Eyebrow>
          <h1 className="mt-3 text-balance text-display-3 font-extrabold text-ink">
            Remote Jobs by City
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-3 sm:text-md">
            Remote roles open to candidates in {CITIES.length} major African cities. Each page surfaces live openings from global remote-first companies, with timezone overlap notes for your location.
          </p>
        </Container>
      </section>

      <Container className="max-w-[1040px] py-8 sm:py-10">
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {CITIES.map(c => (
            <li key={c.slug}>
              <Link
                href={`/jobs/city/${c.slug}`}
                className="group flex h-full items-start gap-4 rounded-lg border border-line bg-surface p-5 shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-surface-2 text-ink-4 ring-1 ring-inset ring-line">
                  <MapPin className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15.5px] font-bold leading-snug tracking-[-0.01em] text-ink transition-colors group-hover:text-primary-ink">
                    Remote Jobs in {c.label}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-3">{c.blurb}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-primary-ink">
                    Browse {c.label} roles <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}
