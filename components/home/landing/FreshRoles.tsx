import Link from 'next/link';
import { ArrowRight, Lock, MapPin } from 'lucide-react';
import { Container } from '@/components/ui/primitives';
import { type LandingJob, payLabel, ageLabel, workplaceLabel } from '@/components/home/deep-ocean/helpers';

// Freshest roles from the shared landing fetch (featured first). A swipe row
// on phones, a grid from tablets up. Employer identity stays masked on the
// public page (paywall invariant): cards link to /jobs/[id], where the gated
// detail page handles access.
export function FreshRoles({ jobs, totalRoles = 0 }: { jobs: LandingJob[]; totalRoles?: number }) {
  const cards = jobs.slice(0, 6);
  if (cards.length === 0) return null;
  const all = totalRoles > 0 ? `See all ${totalRoles.toLocaleString('en-US')}+` : 'See all';

  return (
    <section aria-labelledby="latest-title" className="pb-14 pt-3 sm:pb-24 sm:pt-10">
      <Container className="flex items-end justify-between gap-4">
        <h2 id="latest-title" className="text-display-2 font-extrabold text-ink">Latest roles</h2>
        <Link href="/jobs" aria-label={`${all} roles`} className="-my-2 inline-flex min-h-[44px] shrink-0 items-center text-[15px] font-semibold text-primary-ink underline-offset-4 hover:underline">
          {all}
        </Link>
      </Container>

      <ul className="no-scrollbar mt-3 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 py-2 sm:scroll-px-6 sm:px-6 md:mx-auto md:mt-8 md:grid md:max-w-[1200px] md:snap-none md:grid-cols-2 md:gap-4 md:overflow-visible lg:grid-cols-3 lg:px-8">
        {cards.map(job => <RoleCard key={job.id} job={job} />)}
        <li className="flex w-[52vw] max-w-[220px] shrink-0 snap-start md:hidden">
          <Link href="/jobs" className="flex w-full flex-col justify-between rounded-xl bg-primary p-5 text-white">
            <span className="text-xl font-bold leading-tight tracking-[-0.02em]">
              {totalRoles > 0 ? `${totalRoles.toLocaleString('en-US')}+ roles are open now` : 'Browse every open role'}
            </span>
            <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-primary">
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </span>
          </Link>
        </li>
      </ul>
    </section>
  );
}

function titleCase(s: string) {
  return s.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-');
}

function RoleCard({ job }: { job: LandingJob }) {
  const pay = payLabel(job);
  return (
    <li className="flex w-[80vw] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none">
      <Link
        href={`/jobs/${job.id}`}
        prefetch={false}
        data-testid="job-card"
        className="group flex min-h-[232px] w-full flex-col rounded-xl border border-line bg-surface p-5 shadow-card transition-[box-shadow,border-color] duration-200 hover:border-line-strong hover:shadow-raised sm:p-6"
      >
        <div className="flex items-center justify-between gap-3 text-[13px]">
          <span className="font-semibold text-primary-ink">{workplaceLabel(job)}{job.featured && ', featured'}</span>
          <span className="shrink-0 text-ink-4">{ageLabel(job)}</span>
        </div>
        <h3 className="mt-3 line-clamp-3 text-xl font-bold leading-[1.2] tracking-[-0.02em] text-ink group-hover:text-primary-ink">{job.title}</h3>
        <p className="mt-2.5 flex items-start gap-1.5 text-sm text-ink-3">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
          <span className="line-clamp-2">{job.location}</span>
        </p>
        <div className="mt-auto pt-5">
          {pay ? <p className="text-md font-bold tracking-[-0.01em] text-ink">{pay}</p> : <p className="text-[15px] text-ink-4">Pay not published</p>}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-4">
            <span>{titleCase(job.type)}</span>
            {job.relocationSupported && <span className="font-medium text-success-ink">Relocation offered</span>}
            <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" aria-hidden="true" />Employer name with Pro</span>
          </p>
        </div>
      </Link>
    </li>
  );
}
