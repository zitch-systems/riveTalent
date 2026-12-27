import Link from 'next/link';
import { ArrowRight, MapPin, Lock, Clock, Briefcase } from 'lucide-react';
import { Container, SectionHeading, Badge } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { type LandingJob, payLabel, ageLabel, workplaceLabel } from '@/components/home/deep-ocean/helpers';

// Freshest roles from the shared landing fetch (featured first). Employer
// identity stays masked on the public page (paywall invariant): cards link to
// /jobs/[id], where the gated detail page handles access.
export function FreshRoles({ jobs, totalRoles }: { jobs: LandingJob[]; totalRoles?: number }) {
  const cards = jobs.slice(0, 6);
  if (cards.length === 0) return null;

  return (
    <section className="py-20 sm:py-28">
      <Container>
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <SectionHeading
            eyebrow="Fresh this week"
            title="New roles, straight from the source"
            description="Every listing shows its stated location, work arrangement and published pay, so you can judge fit at a glance."
          />
          <Link href="/jobs" className={buttonVariants({ variant: 'secondary', className: 'shrink-0' })}>
            {typeof totalRoles === 'number' && totalRoles > 0 ? `Browse ${totalRoles.toLocaleString()}+ roles` : 'Browse all roles'}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {cards.map(job => <RoleCard key={job.id} job={job} />)}
        </ul>
      </Container>
    </section>
  );
}

function titleCase(s: string) {
  return s.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-');
}

function RoleCard({ job }: { job: LandingJob }) {
  const pay = payLabel(job);
  return (
    <li>
      <Link
        href={`/jobs/${job.id}`}
        prefetch={false}
        data-testid="job-card"
        className="group flex h-full flex-col rounded-lg border border-line bg-surface p-5 shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised motion-reduce:hover:translate-y-0"
      >
        <div className="flex items-start gap-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-surface-2 text-ink-4 ring-1 ring-inset ring-line">
            <Briefcase className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-[15.5px] font-bold leading-snug tracking-[-0.01em] text-ink group-hover:text-primary-ink">{job.title}</h3>
            <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-4">
              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{job.company}</span>
            </p>
          </div>
          {job.featured && <Badge tone="primary" size="sm">Featured</Badge>}
        </div>

        <p className="mt-4 flex items-center gap-1.5 text-[13px] text-ink-3">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-4" aria-hidden="true" />
          <span className="truncate">{job.location}</span>
        </p>

        <div className="mb-auto mt-3 flex flex-wrap gap-1.5">
          <Badge size="sm">{workplaceLabel(job)}</Badge>
          <Badge size="sm">{titleCase(job.type)}</Badge>
          {job.relocationSupported && <Badge size="sm" tone="success">Relocation offered</Badge>}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4 text-[13px]">
          {pay ? <span className="font-bold text-ink">{pay}</span> : <span className="text-ink-4">Pay not published</span>}
          <span className="inline-flex items-center gap-1 text-ink-4"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{ageLabel(job)}</span>
        </div>
      </Link>
    </li>
  );
}
