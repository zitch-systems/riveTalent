import type { ReactNode } from 'react';
import Link from 'next/link';
import { CalendarDays, FileText, Mail } from 'lucide-react';
import { Container } from '@/components/ui/primitives';
import { BackLink, HeroBackdrop, HeroPill } from '@/components/marketing/MarketingHero';

// Shared chrome for the legal pages (Privacy, Terms, Cookies). Server
// component — the table-of-contents links are plain in-page anchors, so no
// client JS is needed. Each page supplies its own `sections`; the heading
// numbering, the "On this page" index and the related-links footer are
// generated here so the documents stay visually consistent.
export type LegalSection = {
  id: string;
  heading: string;
  body: ReactNode;
};

const RELATED = [
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/terms', label: 'Terms & Conditions' },
  { href: '/cookies', label: 'Cookie Policy' },
];

const two = (n: number) => String(n).padStart(2, '0');

const PROSE =
  'prose max-w-none text-[16px] leading-[1.75] dark:prose-invert prose-p:my-4 prose-a:font-medium prose-a:underline-offset-[3px] prose-li:my-1.5 prose-ul:my-4 prose-ol:my-4 [&>:first-child]:mt-0 [&>:last-child]:mb-0';

export function LegalDoc({
  title,
  subtitle,
  updated,
  intro,
  sections,
}: {
  title: string;
  subtitle?: string;
  updated: string;
  intro?: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <div className="bg-canvas">
      {/* Header band */}
      <header className="relative isolate overflow-hidden border-b border-line">
        <HeroBackdrop />
        <Container className="max-w-[1120px] pb-12 pt-6 sm:pb-16 sm:pt-10">
          <div className="mb-6">
            <BackLink href="/" className="-ml-0.5">Back to home</BackLink>
          </div>
          <HeroPill icon={<FileText />}>Legal</HeroPill>
          <h1 className="mt-5 text-balance text-display-2 font-extrabold text-ink">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-4 max-w-[62ch] text-fluid-lead text-ink-3">
              {subtitle}
            </p>
          ) : null}
          <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-ink-3 shadow-xs">
            <CalendarDays className="h-4 w-4 text-ink-4" aria-hidden="true" />
            Last updated: {updated}
          </p>
        </Container>
      </header>

      <Container className="max-w-[1120px] py-12 sm:py-16">
        <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16">
          {/* Table of contents: a card on small screens, a sticky rail on desktop */}
          <aside className="mb-12 lg:mb-0">
            <nav
              aria-label="Table of contents"
              className="rounded-lg border border-line bg-surface p-5 shadow-card sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:rounded-none lg:border-0 lg:border-l lg:bg-transparent lg:p-0 lg:pl-5 lg:shadow-none"
            >
              <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-ink-4">
                On this page
              </h2>
              <ol className="m-0 grid list-none gap-x-8 gap-y-1 p-0 sm:grid-cols-2 lg:grid-cols-1">
                {sections.map((s, i) => (
                  <li key={s.id} className="m-0 p-0">
                    <a
                      href={`#${s.id}`}
                      className="group flex min-h-[44px] items-start gap-2.5 rounded-md py-2 text-sm leading-snug text-ink-3 no-underline transition-colors hover:text-primary-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:min-h-0 lg:py-1.5"
                    >
                      <span aria-hidden="true" className="tabular text-ink-4 transition-colors group-hover:text-primary-ink">
                        {two(i + 1)}
                      </span>
                      <span>{s.heading}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          <div className="min-w-0 max-w-[720px]">
            {intro ? (
              <div className={`${PROSE} mb-10`}>
                {intro}
              </div>
            ) : null}

            {/* Sections */}
            <div className="divide-y divide-line">
              {sections.map((s, i) => (
                <section key={s.id} id={s.id} className="scroll-mt-28 py-10 first:pt-0">
                  <h2 className="mb-4 flex items-baseline gap-3 text-[22px] font-bold leading-snug tracking-[-0.02em] text-ink">
                    <span className="tabular text-base font-semibold text-primary-ink">{two(i + 1)}</span>
                    <span>{s.heading}</span>
                  </h2>
                  <div className={PROSE}>
                    {s.body}
                  </div>
                </section>
              ))}
            </div>

            {/* Related documents + contact */}
            <div className="mt-12 rounded-lg border border-line bg-surface-2 p-6 sm:p-7">
              <p className="text-sm font-semibold text-ink">Related:</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
                {RELATED.filter((r) => r.label.toLowerCase() !== title.toLowerCase()).map((r) => (
                  <Link
                    key={r.href}
                    href={r.href}
                    className="inline-flex min-h-[44px] items-center font-medium text-primary-ink underline-offset-[3px] hover:underline sm:min-h-0"
                  >
                    {r.label}
                  </Link>
                ))}
                <a
                  href="mailto:hello@remotejobs44.com"
                  className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-primary-ink underline-offset-[3px] hover:underline sm:min-h-0"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Contact us
                </a>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
