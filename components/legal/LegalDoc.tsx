import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { Container } from '@/components/ui/primitives';
import { BackLink } from '@/components/marketing/MarketingHero';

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
  const toc = (
    <ol className="m-0 list-none p-0">
      {sections.map((s, i) => (
        <li key={s.id} className="m-0 p-0">
          <a
            href={`#${s.id}`}
            className="flex min-h-[44px] items-center gap-2.5 py-1.5 text-base leading-snug text-ink-3 no-underline transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:min-h-0 lg:items-baseline lg:text-sm"
          >
            <span aria-hidden="true" className="tabular w-5 shrink-0 text-ink-4">{i + 1}.</span>
            <span>{s.heading}</span>
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="bg-canvas">
      <Container className="max-w-[1120px] pb-14 pt-5 sm:pb-24 sm:pt-10">
        <header>
          <BackLink href="/" className="-ml-0.5">Back to home</BackLink>
          <h1 className="mt-2 text-balance text-display-2 font-extrabold text-ink sm:mt-4">{title}</h1>
          {subtitle ? (
            <p className="mt-3 max-w-[62ch] text-pretty text-fluid-lead text-ink-3 sm:mt-4">{subtitle}</p>
          ) : null}
          <p className="mt-4 text-sm font-medium text-ink-4">Last updated: {updated}</p>
        </header>

        <div className="mt-7 sm:mt-12 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16">
          {/* Table of contents: folded away on small screens, a sticky rail on desktop */}
          <details className="group mb-9 border-y border-line lg:hidden">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 text-md font-bold tracking-[-0.015em] text-ink marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
              On this page
              <ChevronDown aria-hidden="true" className="h-5 w-5 text-ink-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <nav aria-label="Table of contents" className="pb-4">{toc}</nav>
          </details>
          <aside className="hidden lg:block">
            <nav aria-label="Table of contents" className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto border-l border-line pl-5">
              <h2 className="mb-2 text-sm font-bold text-ink">On this page</h2>
              {toc}
            </nav>
          </aside>

          <div className="min-w-0 max-w-[720px]">
            {intro ? (
              <div className={`${PROSE} mb-9`}>
                {intro}
              </div>
            ) : null}

            {/* Sections */}
            <div className="space-y-10 sm:space-y-12">
              {sections.map((s, i) => (
                <section key={s.id} id={s.id} className="scroll-mt-28">
                  <h2 className="mb-3 text-xl font-extrabold leading-snug tracking-[-0.025em] text-ink sm:text-2xl">
                    <span className="tabular">{i + 1}.</span> {s.heading}
                  </h2>
                  <div className={PROSE}>
                    {s.body}
                  </div>
                </section>
              ))}
            </div>

            {/* Related documents + contact */}
            <div className="mt-12 border-t border-line pt-6">
              <p className="text-md font-bold tracking-[-0.015em] text-ink">Related:</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-6 text-base">
                {RELATED.filter((r) => r.label.toLowerCase() !== title.toLowerCase()).map((r) => (
                  <Link
                    key={r.href}
                    href={r.href}
                    className="inline-flex min-h-[44px] items-center font-semibold text-primary-ink underline-offset-4 hover:underline"
                  >
                    {r.label}
                  </Link>
                ))}
                <a
                  href="mailto:hello@remotejobs44.com"
                  className="inline-flex min-h-[44px] items-center font-semibold text-primary-ink underline-offset-4 hover:underline"
                >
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
