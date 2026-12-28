import Image from 'next/image';
import { AlertTriangle, Check, MapPin } from 'lucide-react';
import officeNight from '@/public/images/scenes/office-night.jpg';
import { Container } from '@/components/ui/primitives';

// Transparency section. The two examples mirror what the listing data really
// provides (lib/jobs/location-disclosure.ts): the location the source states,
// or the same flag the job cards show when hiring countries are missing.
export function KnowBeforeYouApply() {
  return (
    <section aria-labelledby="know-title" className="relative isolate overflow-hidden bg-navy text-white">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-[400px] lg:h-full">
        <Image src={officeNight} alt="" placeholder="blur" fill sizes="(min-width: 1024px) 100vw, 160vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-navy/10 via-navy/45 via-45% to-navy lg:bg-gradient-to-r lg:from-navy/95 lg:via-navy/80 lg:via-50% lg:to-navy/35" />
      </div>

      <Container className="grid gap-9 pb-14 pt-[236px] sm:pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-16 lg:py-32">
        <div>
          <h2 id="know-title" className="max-w-[15ch] text-display-2 font-extrabold">Remote doesn’t always mean anywhere.</h2>
          <p className="mt-4 max-w-[52ch] text-pretty text-fluid-lead leading-relaxed text-white/80">
            Both of these say remote. Only one says where it hires, so we flag the other before you apply.
          </p>
          <p className="mt-4 hidden max-w-[52ch] text-[15px] leading-relaxed text-white/70 lg:block">
            <Facts />
          </p>
        </div>

        <div>
          <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            <Example title="Product Designer" location="Remote (Kenya, Ghana, Nigeria)" pay="$60k to $85k a year">
              <span className="flex items-start gap-2 text-success-ink"><Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.6} aria-hidden="true" />Hiring countries listed</span>
            </Example>
            <Example title="Backend Engineer" location="Remote" pay="Pay not published" className="sm:translate-y-8" muted>
              <span className="flex items-start gap-2 text-warning-ink"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Check country eligibility</span>
            </Example>
          </ul>
          <p className="mt-6 text-[15px] leading-relaxed text-white/70 sm:mt-14 lg:hidden"><Facts /></p>
        </div>
      </Container>
    </section>
  );
}

function Facts() {
  return <>Pay appears whenever the source publishes it, and every listing says whether it came from a company’s own job board or an outside feed.</>;
}

function Example({ title, location, pay, muted, className, children }: {
  title: string; location: string; pay: string; muted?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <li className={className}>
      <div className="flex h-full flex-col rounded-xl bg-surface p-5 text-ink shadow-float dark:ring-1 dark:ring-line-strong">
        <p className="text-xs font-medium text-ink-4">Example listing</p>
        <p className="mt-1.5 text-lg font-bold leading-tight tracking-[-0.015em]">{title}</p>
        <p className="mt-2 flex items-start gap-1.5 text-sm text-ink-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />{location}</p>
        <p className={muted ? 'mt-1.5 text-sm text-ink-4' : 'mt-1.5 text-sm font-bold text-ink'}>{pay}</p>
        <p className="mt-4 border-t border-line pt-3.5 text-sm font-semibold">{children}</p>
      </div>
    </li>
  );
}
