import Image from 'next/image';
import { Check, ShieldCheck, MapPin, Sparkles, FileCheck2 } from 'lucide-react';
import heroImg from '@/public/images/hero-talent.jpg';
import { Container } from '@/components/ui/primitives';
import { LogoMark } from '@/components/brand/Logo';
import { HeroSearch } from './HeroSearch';
import { PLAN_PRICE } from '@/lib/plan-display';
import type { LandingJob } from '@/components/home/deep-ocean/helpers';
import { workplaceLabel } from '@/components/home/deep-ocean/helpers';

// Landing hero: promise + search on the left, a photographic "product moment"
// on the right. The floating cards are UI illustrations; the "New role" card
// shows the freshest real listing when one is available.
export function Hero({ latest, totalRoles }: { latest?: LandingJob; totalRoles?: number }) {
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
        <div className="max-w-[600px] animate-slide-up">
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

        <HeroVisual latest={latest} totalRoles={totalRoles} />
      </Container>
    </section>
  );
}

function HeroVisual({ latest, totalRoles }: { latest?: LandingJob; totalRoles?: number }) {
  return (
    <div className="relative mx-auto w-full max-w-[520px] lg:mr-0" aria-hidden="true">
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
      <div className="absolute -left-4 top-[12%] w-[230px] animate-float-soft rounded-[18px] border border-line bg-surface/95 p-4 shadow-float backdrop-blur sm:-left-14 motion-reduce:animate-none">
        <div className="flex items-center gap-3">
          <MiniRing value={92} />
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-ai-ink">Strong match</div>
            <div className="truncate text-sm font-bold text-ink">Product Designer</div>
            <div className="mt-0.5 flex items-center gap-1 text-xs text-ink-4"><MapPin className="h-3 w-3" />Remote · EMEA</div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {['Figma', 'UX research', 'Design systems'].map(s => (
            <span key={s} className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success-ink">{s}</span>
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

      {/* Latest role card (real data when available) */}
      <div className="absolute -bottom-6 left-4 right-10 rounded-[18px] border border-line bg-surface/95 p-4 shadow-float backdrop-blur sm:-left-6 sm:right-16">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-primary-ink">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60 motion-reduce:animate-none" /><span className="relative inline-flex h-2 w-2 rounded-full bg-success" /></span>
            New role
          </span>
          {typeof totalRoles === 'number' && totalRoles > 0 && (
            <span className="text-xs font-medium text-ink-4">{totalRoles.toLocaleString()}+ open roles</span>
          )}
        </div>
        <div className="mt-2 truncate text-[15px] font-bold text-ink">{latest?.title ?? 'Customer Success Manager'}</div>
        <div className="mt-1 flex items-center gap-2 text-xs text-ink-3">
          <Sparkles className="h-3.5 w-3.5 text-ai" />
          <span className="truncate">{latest ? `${workplaceLabel(latest)} · ${latest.location}` : 'Remote · Worldwide'}</span>
        </div>
      </div>
    </div>
  );
}

function MiniRing({ value }: { value: number }) {
  const r = 20, c = 2 * Math.PI * r;
  return (
    <span className="relative grid h-12 w-12 shrink-0 place-items-center">
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
        <circle cx="24" cy="24" r={r} fill="none" strokeWidth="5" className="stroke-surface-3" />
        <circle cx="24" cy="24" r={r} fill="none" strokeWidth="5" strokeLinecap="round" stroke="url(#heroRing)" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
        <defs>
          <linearGradient id="heroRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2563EB" />
            <stop offset="1" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
      </svg>
      <span className="text-[13px] font-extrabold text-ink">{value}<span className="text-[9px] text-ink-4">%</span></span>
    </span>
  );
}
