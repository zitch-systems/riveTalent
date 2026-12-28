import Link from 'next/link';
import { ArrowRight, Lock } from 'lucide-react';
import { PlacePhoto, PlaceTime } from '@/components/jobs/PlaceClock';
import { Container } from '@/components/ui/primitives';
import { type LandingJob, payLabel, ageLabel } from '@/components/home/deep-ocean/helpers';
import { capitalize } from '@/lib/utils';
import { pickRoles, type FreshRole } from './fresh-roles';

// Recent remote roles, each led by where it is: the hero's blue ring in
// small, on the place the listing names. A swipe row on phones, a grid from
// tablets up. Employer identity stays masked on the public page (paywall
// invariant): cards link to /jobs/[id], where the gated page handles access.
export function FreshRoles({ jobs, remoteTotal = 0, renderedAt }: {
  jobs: LandingJob[];
  /** Open remote roles, the number /jobs opens on. 0 leaves it out. */
  remoteTotal?: number;
  renderedAt: number;
}) {
  const roles = pickRoles(jobs);
  if (roles.length === 0) return null;

  return (
    <section aria-labelledby="recent-title" className="pb-14 pt-3 sm:pb-24 sm:pt-10">
      <Container className="flex items-end justify-between gap-4">
        <h2 id="recent-title" className="text-display-2 font-extrabold text-ink">Recent remote roles</h2>
        {/* On phones the row ends in a "See all" card, and Jobs is in the tab bar. */}
        <Link href="/jobs" aria-label="See all remote roles" className="-my-2 hidden min-h-[44px] shrink-0 items-center text-[15px] font-semibold text-primary-ink underline-offset-4 hover:underline md:inline-flex">
          See all
        </Link>
      </Container>

      <ul className="no-scrollbar mt-3 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 py-2 sm:scroll-px-6 sm:px-6 md:mx-auto md:mt-8 md:grid md:max-w-[1200px] md:snap-none md:grid-cols-2 md:gap-4 md:overflow-visible lg:grid-cols-3 lg:px-8">
        {roles.map(role => <RoleCard key={role.job.id} role={role} renderedAt={renderedAt} />)}
        <li className="flex w-[52vw] max-w-[220px] shrink-0 snap-start md:hidden">
          <Link href="/jobs" className="flex w-full flex-col justify-between rounded-xl bg-primary p-5 text-white">
            <span className="text-xl font-bold leading-tight tracking-[-0.02em]">
              See all {remoteTotal > 0 && remoteTotal.toLocaleString('en-US')} remote roles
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

function RoleCard({ role: { job, place, photo }, renderedAt }: { role: FreshRole; renderedAt: number }) {
  const pay = payLabel(job);
  return (
    <li className="flex w-[80vw] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none">
      <Link
        href={`/jobs/${job.id}`}
        prefetch={false}
        data-testid="job-card"
        className="group flex min-h-[232px] w-full flex-col rounded-xl border border-line bg-surface p-5 shadow-card transition-[box-shadow,border-color] duration-200 hover:border-line-strong hover:shadow-raised sm:p-6"
      >
        <div className="flex items-center gap-3.5">
          <span className="relative isolate h-[60px] w-[60px] shrink-0 overflow-hidden rounded-full border-4 border-primary bg-navy">
            <PlacePhoto photo={photo} timeZone={photo.clock?.timeZone} renderedAt={renderedAt} sizes="60px" />
          </span>
          <p className="min-w-0 text-[15px] leading-snug">
            <span className="line-clamp-2 font-semibold text-ink">{place}</span>
            {photo.clock && <span className="tabular block text-[13px] text-ink-4"><PlaceTime {...photo.clock} /></span>}
          </p>
        </div>
        <h3 className="mt-4 line-clamp-3 text-xl font-bold leading-[1.26] tracking-[-0.02em] text-ink group-hover:text-primary-ink">{job.title}</h3>
        <div className="mt-auto pt-5">
          {pay && <p className="mb-1.5 text-md font-bold tracking-[-0.01em] text-ink">{pay}</p>}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-4">
            <span>{job.featured ? `Featured, ${job.type}` : capitalize(job.type)}</span>
            {job.relocationSupported && <span className="font-medium text-success-ink">Relocation offered</span>}
            <span>{ageLabel(job)}</span>
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-[13px] text-ink-4"><Lock className="h-3 w-3" aria-hidden="true" />Employer name with Pro</p>
        </div>
      </Link>
    </li>
  );
}
