// app/jobs/industry/page.tsx — Industry hub index.
//
// The per-industry landing pages (/jobs/industry/[slug]) previously had no
// parent index — they were reachable only from the sitemap, which passes no
// internal anchor signal. This page gives the whole industry tree a single
// crawlable hub with descriptive links + an ItemList, so PageRank flows into
// each vertical and users can browse them.
import type { Metadata } from 'next';
import Link from 'next/link';
import { Building2, ArrowRight, ChevronRight } from 'lucide-react';
import { Container, Eyebrow } from '@/components/ui/primitives';
import { INDUSTRIES } from '@/lib/seo-extra';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Remote Jobs by Industry — Fintech, AI, SaaS, Crypto & More | RiveTalent AI',
  description: `Browse 70,000+ remote jobs across ${INDUSTRIES.length} industries — fintech, AI & ML, SaaS, crypto, e-commerce, health tech and more. Apply from Nigeria, Africa & worldwide.`,
  alternates: { canonical: `${BASE}/jobs/industry` },
  openGraph: {
    title: 'Remote Jobs by Industry | RiveTalent AI',
    description: 'Explore remote roles by industry vertical — fintech, AI, SaaS, crypto, e-commerce, climate and more.',
    url: `${BASE}/jobs/industry`,
    type: 'website',
  },
};

const ITEMLIST_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'Remote Jobs by Industry',
  numberOfItems: INDUSTRIES.length,
  itemListElement: INDUSTRIES.map((i, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    url: `${BASE}/jobs/industry/${i.slug}`,
    name: `Remote ${i.label} Jobs`,
  })),
};

export default function IndustryHub() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ITEMLIST_JSONLD).replace(/</g, '\\u003c') }}
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home',     href: '/'              },
          { name: 'Jobs',     href: '/jobs'          },
          { name: 'Industry', href: '/jobs/industry' },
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
              <li aria-current="page" className="font-medium text-ink-2">Industry</li>
            </ol>
          </nav>
          <Eyebrow>By industry</Eyebrow>
          <h1 className="mt-3 text-balance text-display-3 font-extrabold text-ink">
            Remote Jobs by Industry
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-3 sm:text-md">
            Explore remote roles by industry vertical. Each hub aggregates live openings from global companies hiring across {INDUSTRIES.length} sectors — open to candidates in Nigeria, across Africa, and worldwide.
          </p>
        </Container>
      </section>

      <Container className="max-w-[1040px] py-8 sm:py-10">
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {INDUSTRIES.map(i => (
            <li key={i.slug}>
              <Link
                href={`/jobs/industry/${i.slug}`}
                className="group flex h-full items-start gap-4 rounded-lg border border-line bg-surface p-5 shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-surface-2 text-ink-4 ring-1 ring-inset ring-line">
                  <Building2 className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15.5px] font-bold leading-snug tracking-[-0.01em] text-ink transition-colors group-hover:text-primary-ink">
                    Remote {i.label} Jobs
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-3">{i.blurb}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-primary-ink">
                    Browse {i.label} roles <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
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
