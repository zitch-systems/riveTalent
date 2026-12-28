import Image from 'next/image';
import Link from 'next/link';
import { Check, ShieldCheck, MapPin, FileCheck2, ArrowRight } from 'lucide-react';
import heroImg from '@/public/images/hero-talent.jpg';
import { Container } from '@/components/ui/primitives';
import { LogoMark } from '@/components/brand/Logo';
import { HeroSearch } from './HeroSearch';
import { PLAN_PRICE } from '@/lib/plan-display';
import type { LandingJob } from '@/components/home/deep-ocean/helpers';
import { workplaceLabel } from '@/components/home/deep-ocean/helpers';

// Landing hero: promise + search on the left, a photographic "product moment"
// on the right. The floating cards are UI illustrations; the role card shows a
// real listing, labelled for what it is, or a plain link to /jobs when the
// landing fetch returned nothing. Pass `jobs` to show the newest role by
// posted date; `latest` (the first row of the featured-first landing query)
// is labelled "Featured role" when it is featured.
export function Hero({ latest, jobs, totalRoles }: { latest?: LandingJob; jobs?: LandingJob[]; totalRoles?: number }) {
  return (
    <section className="relative isolate overflow-hidden">
      {/* Backdrop: mist wash, blueprint grid and a soft brand glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-b from-mist via-canvas to-canvas dark:from-night-900 dark:via-canvas" />
        <div className="absolute inset-0 bg-grid mask-radial opacity-60 dark:opacity-40" />
        <div className="absolute -right-40 -top-48 h-[640px] w-[640px] rounded-full bg-brand-400/25 blur-[130px] dark:bg-brand-600/20" />
        <div className="absolute -left-40 top-64 h-[420px] w-[420px] rounded-full bg-accent-light/20 blur-[120px] dark:bg-accent/10" />
      </div>

      <Container className="grid items-center gap-14 pb-16 pt-10 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:pb-24 lg:pt-20">
        <div className="min-w-0 max-w-[600px] animate-slide-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 py-1 pl-1 pr-3.5 text-[13px] font-semibold text-ink-2 shadow-xs backdrop-blur">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-navy dark:bg-surface-3">
              <LogoMark tone="dark" title="" className="h-[9px]" />
            </span>
            Remote job discovery and career tools
          </span>

          <h1 className="mt-6 text-display-1 font-extrabold text-ink">
            Global remote jobs, <span className="text-ai-gradient">matched</span> to you.
          </h1>

          <p className="mt-6 max-w-[540px] text-fluid-lead text-ink-3">
            RiveTalent AI brings remote jobs from employer boards and trusted feeds into one place,
            shows the location and source each listing states, and gives you the tools to apply well.
          </p>

          <HeroSearch className="mt-8 max-w-[560px]" />

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2.5 text-sm font-medium text-ink-3">
            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-success" aria-hidden="true" />Free to browse</li>
            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-success" aria-hidden="true" />Plans from {PLAN_PRICE.dayPass}</li>
            <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />Secure checkout by Paystack</li>
          </ul>
        </div>

        <HeroVisual role={pickRole(latest, jobs)} totalRoles={totalRoles} />
      </Container>
    </section>
  );
}

type HeroRole = { job: LandingJob; label: 'Latest role' | 'Featured role' };

// Newest by posted date when the full list is passed; otherwise the
// featured-first row, labelled "Featured role" when it is featured (a
// non-featured first row means no featured roles, so it is the newest).
function pickRole(latest?: LandingJob, jobs?: LandingJob[]): HeroRole | undefined {
  const time = (j: LandingJob) => { const t = Date.parse(j.posted); return Number.isFinite(t) ? t : 0; };
  if (jobs?.length) return { job: jobs.reduce((a, b) => (time(b) > time(a) ? b : a)), label: 'Latest role' };
  if (latest) return { job: latest, label: latest.featured ? 'Featured role' : 'Latest role' };
  return undefined;
}

function HeroVisual({ role, totalRoles }: { role?: HeroRole; totalRoles?: number }) {
  return (
    <div className="relative mx-auto w-full max-w-[520px] lg:mr-0">
      <div aria-hidden="true">
        {/* Concentric ring motif behind the photo */}
        <svg viewBox="0 0 520 520" className="absolute -inset-[8%] -z-10 h-[116%] w-[116%] text-primary/15 dark:text-primary/20" fill="none">
          <circle cx="260" cy="260" r="250" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 8" />
          <circle cx="260" cy="260" r="200" stroke="currentColor" strokeWidth="1.5" />
        </svg>

        <div className="relative overflow-hidden rounded-[28px] border border-white/60 bg-mist shadow-float ring-1 ring-navy/5 dark:border-line dark:ring-white/5">
          <Image
            src={heroImg}
            alt=""
            priority
            placeholder="blur"
            sizes="(min-width: 1024px) 520px, (min-width: 640px) 80vw, 92vw"
            className="aspect-[4/5] h-auto w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-navy/35 to-transparent" />
        </div>

        {/* Match card */}
        <div className="absolute -left-4 top-[12%] w-[230px] rounded-[18px] border border-line bg-surface/95 p-4 shadow-float backdrop-blur sm:-left-14 motion-reduce:animate-none">
          <div className="flex items-center gap-3">
            <MiniRing value={92} />
            <div className="min-w-0">
              <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-success-ink">Strong match</div>
              <div className="truncate text-sm font-bold text-ink">Product Designer</div>
              <div className="mt-0.5 flex items-center gap-1 text-xs text-ink-4"><MapPin className="h-3 w-3" />Remote · EMEA</div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {['Figma', 'UX research', 'Design systems'].map(s => (
              <span key={s} className="rounded-full bg-success-soft px-2 py-0.5 text-[12px] font-semibold text-success-ink">{s}</span>
            ))}
          </div>
        </div>

        {/* CV card */}
        <div className="absolute -right-3 top-[46%] flex items-center gap-3 rounded-[18px] border border-line bg-surface/95 p-3 pr-4 shadow-float backdrop-blur sm:-right-8">
          <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-primary-soft text-primary-ink"><FileCheck2 className="h-5 w-5" /></span>
          <div>
            <div className="text-sm font-bold text-ink">CV ready to send</div>
            <div className="text-xs text-ink-4">ATS score 88 / 100</div>
          </div>
        </div>
      </div>

      {/* Role card: a real listing (illustrative, hidden from assistive tech
          like the cards above) or, with no data, a plain link to the jobs. */}
      {role ? (
        <div aria-hidden="true" className="absolute -bottom-6 left-4 right-10 rounded-[18px] border border-line bg-surface/95 p-4 shadow-float backdrop-blur sm:-left-6 sm:right-16">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.12em] text-primary-ink">
              <span className="relative flex h-2 w-2">
                {role.label === 'Latest role' && <span className="absolute inline-flex h-full w-full animate-ping rounded-full [animation-iteration-count:3] bg-success opacity-60 motion-reduce:animate-none" />}
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
              {role.label}
            </span>
            {typeof totalRoles === 'number' && totalRoles > 0 && (
              <span className="text-xs font-medium text-ink-4">{totalRoles.toLocaleString()}+ open roles</span>
            )}
          </div>
          <div className="mt-2 truncate text-[15px] font-bold text-ink">{role.job.title}</div>
          <div className="mt-1 flex items-center gap-2 text-xs text-ink-3">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-4" />
            <span className="truncate">{workplaceLabel(role.job)} · {role.job.location}</span>
          </div>
        </div>
      ) : (
        <Link
          href="/jobs"
          className="group absolute -bottom-6 left-4 right-10 flex items-center justify-between gap-3 rounded-[18px] border border-line bg-surface/95 p-4 shadow-float backdrop-blur transition-colors hover:border-line-strong sm:-left-6 sm:right-16"
        >
          <span className="min-w-0">
            <span className="block text-[15px] font-bold text-ink group-hover:text-primary-ink">Browse open roles</span>
            <span className="mt-1 block text-xs text-ink-3">Remote jobs from employer boards and trusted feeds</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-primary-ink" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function MiniRing({ value }: { value: number }) {
  const r = 20, c = 2 * Math.PI * r;
  return (
    <span className="relative grid h-12 w-12 shrink-0 place-items-center">
      {/* Band colour like <MatchRing> (75+ is success); Job Match runs in the
          browser, so no AI cyan here. */}
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
        <circle cx="24" cy="24" r={r} fill="none" strokeWidth="5" className="stroke-surface-3" />
        <circle cx="24" cy="24" r={r} fill="none" strokeWidth="5" strokeLinecap="round" className="stroke-success" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
      </svg>
      <span className="text-[13px] font-extrabold text-ink">{value}<span className="text-[12px] text-ink-4">%</span></span>
    </span>
  );
}
