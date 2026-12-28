// app/insights/hiring-index/page.tsx — Remote Hiring Index: a monthly public
// report on where the jobs on this site hire from.
import type { Metadata } from 'next';
import { connection } from 'next/server';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { buttonVariants } from '@/components/ui/Button';
import {
  dayLabel, formatPct, getHiringIndex, monthLabel, monthOverMonth, pct,
  type HiringSnapshot,
} from '@/lib/insights/hiring-index';
import { countryName } from '@/lib/jobs/hiring-geo';
import { CATEGORY_META, cn } from '@/lib/utils';


const PATH = '/insights/hiring-index';
const TITLE = 'Remote Hiring Index';

/** Null: nothing counted yet. 'unavailable' is kept for the page's wording. */
async function loadIndex(): Promise<HiringSnapshot[] | null | 'unavailable'> {
  // Rendered on each visit from a read kept for an hour (getHiringIndex), so
  // deploys never read the live database while building.
  await connection();
  return getHiringIndex();
}

const count = (value: number) => value.toLocaleString('en-US');
const jobs = (value: number) => `${count(value)} ${value === 1 ? 'job' : 'jobs'}`;

export async function generateMetadata(): Promise<Metadata> {
  const index = await loadIndex();
  if (!index || index === 'unavailable') {
    return {
      title: TITLE,
      description: 'A monthly count of open jobs on RiveTalent AI and where they hire from.',
      alternates: { canonical: PATH },
      robots: { index: false },
    };
  }
  const { month, stats } = index[0];
  const { remote } = stats;
  const title = `${TITLE}, ${monthLabel(month)}`;
  const africa = remote.checked > 0 ? pct(remote.open_to_africa, remote.total) : null;
  const description = africa === null
    ? `${count(stats.open_jobs)} open jobs on RiveTalent AI, ${count(remote.total)} of them remote.`
    : `${formatPct(africa)} of ${count(remote.total)} remote jobs are open to people in Africa. ${count(stats.open_jobs)} open jobs counted on RiveTalent AI.`;
  return {
    title,
    description,
    alternates: { canonical: PATH },
    openGraph: { title, description, url: PATH, type: 'website' },
  };
}

/** A share of the whole, drawn only. The figures are always written next to it. */
function Bar({ part, whole }: { part: number; whole: number }) {
  return (
    <div role="img" aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(pct(part, whole) ?? 0, 100)}%` }} />
    </div>
  );
}

function BarRow({ label, value, part, whole }: { label: string; value: string; part: number; whole: number }) {
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <span className="min-w-0 text-base font-semibold text-ink [overflow-wrap:anywhere]">{label}</span>
        <span className="tabular text-sm text-ink-3">{value}</span>
      </div>
      <Bar part={part} whole={whole} />
    </li>
  );
}

function Section({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <MarketingSection size="narrow" aria-labelledby={id} className="border-t border-line py-10 sm:py-14">
      <h2 id={id} className="text-balance text-fluid-h2 font-extrabold text-ink">{title}</h2>
      {intro && <p className="mt-2 max-w-[60ch] text-pretty text-sm leading-relaxed text-ink-4">{intro}</p>}
      <div className="mt-5">{children}</div>
    </MarketingSection>
  );
}

function Links() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <Link href="/jobs?from=nigeria" className={cn(buttonVariants({ size: 'lg' }), 'h-auto min-h-[48px] whitespace-normal py-2 text-center')}>
        See remote jobs open to people in Nigeria
      </Link>
      <Link href="/jobs" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>See all jobs</Link>
    </div>
  );
}

export default async function HiringIndexPage() {
  const index = await loadIndex();

  if (!index || index === 'unavailable') {
    return (
      <MarketingHero
        narrow
        title={TITLE}
        lead={index === 'unavailable'
          ? 'The figures are not available right now. Please check again later.'
          : 'There are no figures yet. The first ones appear here after the first monthly count.'}
      >
        <div className="mt-6"><Links /></div>
      </MarketingHero>
    );
  }

  const { month, updatedAt, stats } = index[0];
  const { remote, relocation } = stats;
  const counted = stats.generated_at ?? updatedAt;
  const date = counted ? dayLabel(counted) : null;
  // With no job checked yet, every share would read as zero. Show none instead.
  const checked = remote.checked > 0;
  const africa = checked ? pct(remote.open_to_africa, remote.total) : null;
  const change = monthOverMonth(index);
  const fields = [...stats.fields].sort((a, b) => b.open_to_africa / (b.jobs || 1) - a.open_to_africa / (a.jobs || 1));
  const topDestination = stats.move_to[0]?.jobs ?? 0;

  const signed = (value: number) => `${value > 0 ? 'up' : 'down'} ${count(Math.abs(value))}`;

  return (
    <>
      <MarketingHero
        narrow
        title={`${TITLE}, ${monthLabel(month)}`}
        lead={`${count(stats.open_jobs)} open jobs on RiveTalent AI${date ? ` on ${date}` : ''}. ${count(stats.new_7d)} were posted in the 7 days before the count.`}
      >
        {africa === null ? (
          <p className="mt-6 max-w-[60ch] text-base text-ink-2">
            We have not yet checked where the remote jobs hire from. Those figures will appear here after the check.
          </p>
        ) : (
          <>
            <p className="mt-8">
              <span className="tabular block text-5xl font-extrabold tracking-[-0.04em] text-primary-ink">{formatPct(africa)}</span>
              <span className="mt-1 block max-w-[28ch] text-balance text-lg font-bold text-ink">of remote jobs are open to people in Africa</span>
              <span className="mt-1 block text-sm text-ink-3">{count(remote.open_to_africa)} of {count(remote.total)} remote jobs</span>
            </p>
            <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
              {([
                ['Open worldwide', remote.worldwide],
                ['Open to Nigeria', remote.open_to_nigeria],
                ['US only', remote.us_only],
                ['Not stated', remote.not_stated],
              ] as const).map(([label, value]) => (
                <div key={label} className="flex flex-col">
                  <dt className="text-sm text-ink-3">{label}</dt>
                  <dd className="tabular order-first text-xl font-extrabold text-ink">{formatPct(pct(value, remote.total))}</dd>
                </div>
              ))}
            </dl>
            {remote.checked < remote.total && (
              <p className="mt-4 max-w-[60ch] text-sm text-ink-4">
                {count(remote.checked)} of {count(remote.total)} remote jobs have been checked so far. These shares can change as we check the rest.
              </p>
            )}
          </>
        )}
        {change && (change.openJobs !== 0 || !!change.africaPoints) && (
          <p className="mt-4 max-w-[60ch] text-sm text-ink-3">
            Compared with {monthLabel(change.previousMonth)}:
            {change.openJobs !== 0 && ` open jobs ${signed(change.openJobs)}.`}
            {!!change.africaPoints && ` Share open to Africa ${change.africaPoints > 0 ? 'up' : 'down'} ${Math.abs(change.africaPoints).toFixed(1)} points.`}
          </p>
        )}
      </MarketingHero>

      {stats.remote_where.length > 0 && (
        <Section id="where-title" title="Where remote jobs hire from" intro={`The most common answers among the ${count(remote.checked)} remote jobs checked.`}>
          <ul>
            {stats.remote_where.map(({ label, jobs: n }) => (
              <BarRow key={label} label={label} value={`${jobs(n)}, ${formatPct(pct(n, remote.checked))}`} part={n} whole={remote.checked} />
            ))}
          </ul>
        </Section>
      )}

      {fields.length > 0 && (
        <Section id="fields-title" title="Fields most open to people in Africa" intro="Fields with at least 30 checked remote jobs, highest share first.">
          <ul>
            {fields.map(({ category, jobs: total, open_to_africa: open }) => (
              <BarRow
                key={category}
                label={CATEGORY_META[category as keyof typeof CATEGORY_META]?.label ?? category}
                value={`${count(open)} of ${count(total)} remote jobs, ${formatPct(pct(open, total))}`}
                part={open}
                whole={total}
              />
            ))}
          </ul>
        </Section>
      )}

      <Section id="moving-title" title="Moving for work" intro="Open jobs of any kind whose ad offers help to move.">
        <dl className="divide-y divide-line">
          {([
            ['Offer relocation help', relocation.relocation],
            ['Offer visa sponsorship', relocation.visa],
            ['Offer either one', relocation.either],
          ] as const).map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-base text-ink-2">{label}</dt>
              <dd className="tabular text-lg font-extrabold text-ink">{count(value)}</dd>
            </div>
          ))}
        </dl>
        {stats.move_to.length > 0 && (
          <>
            <h3 className="mt-8 text-lg font-bold text-ink">Where these jobs are</h3>
            <p className="mt-1 text-sm text-ink-4">Counts jobs that name one to three countries. A job can count for more than one.</p>
            <ol className="mt-2">
              {stats.move_to.map(({ country, jobs: n }, i) => (
                <BarRow key={country} label={`${i + 1}. ${countryName(country)}`} value={jobs(n)} part={n} whole={topDestination} />
              ))}
            </ol>
          </>
        )}
      </Section>

      <Section id="method-title" title="How we count">
        <div className="max-w-[62ch] space-y-3 text-base leading-relaxed text-ink-3">
          <p>We count live jobs on RiveTalent AI{date ? ` on ${date}` : ''}.</p>
          <p>Where a job hires from comes from the location the employer gives. When that says nothing, we check the job ad.</p>
          <p>“Not stated” means the ad does not say.</p>
          <p>So far we have checked {count(remote.checked)} of {count(remote.total)} remote jobs.</p>
          <p>The numbers change every day, and this page keeps one record for each month.</p>
        </div>
      </Section>

      {index.length > 1 && (
        <Section id="months-title" title="Month by month" intro="The last count taken in each month. Africa, Nigeria and worldwide are shares of remote jobs.">
          <div className="overflow-x-auto">
            <table aria-labelledby="months-title" className="tabular w-full text-right text-sm">
              <thead className="text-ink-4">
                <tr className="border-b border-line-strong">
                  <th scope="col" className="py-2 pr-2 text-left font-semibold">Month</th>
                  {['Open jobs', 'Africa', 'Nigeria', 'Worldwide'].map(heading => (
                    <th key={heading} scope="col" className="py-2 pl-2 font-semibold">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-ink-2">
                {index.map(({ month: m, stats: s }) => (
                  <tr key={m}>
                    <th scope="row" className="py-2.5 pr-2 text-left font-semibold text-ink">{monthLabel(m)}</th>
                    <td className="py-2.5 pl-2">{count(s.open_jobs)}</td>
                    {[s.remote.open_to_africa, s.remote.open_to_nigeria, s.remote.worldwide].map((value, i) => (
                      <td key={i} className="py-2.5 pl-2">{formatPct(s.remote.checked > 0 ? pct(value, s.remote.total) : null)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      <MarketingSection size="narrow" className="border-t border-line py-10 sm:py-14">
        <Links />
      </MarketingSection>
    </>
  );
}
