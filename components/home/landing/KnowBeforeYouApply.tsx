import Image from 'next/image';
import Link from 'next/link';
import { AlertTriangle, Check, MapPin } from 'lucide-react';
import officeNight from '@/public/images/scenes/office-night.jpg';
import { Container } from '@/components/ui/primitives';
import { payLabel, type LandingJob } from '@/components/home/deep-ocean/helpers';
import { cn } from '@/lib/utils';
import { namedCountries, type RemotePair } from './remote-pair';

// Transparency section. The two cards are open jobs from the database, with
// the flag their own job cards carry (lib/jobs/location-disclosure.ts). Never
// fill them with invented listings: without a pair only the text shows.
export function KnowBeforeYouApply({ pair }: { pair: RemotePair | null }) {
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
            {pair
              ? 'Both of these open jobs say remote. Only one lists its hiring countries, so we flag the other before you apply.'
              : 'Many remote jobs hire in certain countries only. When a listing doesn’t say which, we flag it before you apply.'}
          </p>
          <p className="mt-4 hidden max-w-[52ch] text-[15px] leading-relaxed text-white/70 lg:block">
            <Facts />
          </p>
        </div>

        <div>
          {pair && (
            <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              <JobPreview job={pair.named} location={`Remote (${namedCountries(pair.named.location).join(', ')})`}>
                <span className="flex items-start gap-2 text-success-ink"><Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.6} aria-hidden="true" />Hiring countries listed</span>
              </JobPreview>
              <JobPreview job={pair.bare} location="Remote" className="sm:translate-y-8">
                <span className="flex items-start gap-2 text-warning-ink"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Check country eligibility</span>
              </JobPreview>
            </ul>
          )}
          <p className={cn('text-[15px] leading-relaxed text-white/70 lg:hidden', pair && 'mt-6 sm:mt-14')}><Facts /></p>
        </div>
      </Container>
    </section>
  );
}

function Facts() {
  return <>Pay appears whenever the source publishes it, and every listing says whether it came from a company’s own job board or an outside feed.</>;
}

function JobPreview({ job, location, className, children }: { job: LandingJob; location: string; className?: string; children: React.ReactNode }) {
  const pay = payLabel(job);
  return (
    <li className={className}>
      <Link
        href={`/jobs/${job.id}`}
        prefetch={false}
        data-testid="remote-pair-job"
        className="group flex h-full flex-col rounded-xl bg-surface p-5 text-ink shadow-float dark:ring-1 dark:ring-line-strong"
      >
        <h3 className="text-lg font-bold leading-tight tracking-[-0.015em] group-hover:text-primary-ink">{job.title}</h3>
        <p className="mt-2 flex items-start gap-1.5 text-sm text-ink-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />{location}</p>
        <p className={pay ? 'mt-1.5 text-sm font-bold text-ink' : 'mt-1.5 text-sm text-ink-4'}>{pay ?? 'Salary not listed'}</p>
        <div className="mt-auto pt-4"><p className="border-t border-line pt-3.5 text-sm font-semibold">{children}</p></div>
      </Link>
    </li>
  );
}
