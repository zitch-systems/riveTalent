'use client';
import { memo } from 'react';
import Link from 'next/link';
import { AlertTriangle, BookmarkCheck, BookmarkPlus, CheckCircle2, Globe2, Lock, MapPin } from 'lucide-react';
import { cn, formatRelativeDate, formatSalary } from '@/lib/utils';
import { useAuthStore, useJobsStore, useUIStore } from '@/lib/store';
import { modalService } from '@/components/ui/Modal';
import { PaywallModal } from '@/components/jobs/PaywallModal';
import { saveJobRemote, unsaveJobRemote } from '@/lib/saved-jobs-sync';
import { evaluateFreeTrial } from '@/lib/auth/free-trial';
import { hiringLocationDisclosure } from '@/lib/jobs/location-disclosure';
import { canApplyFrom } from '@/lib/jobs/open-to';
import { useSavedCountry } from './saved-country';
import { CompanyLogo } from './CompanyLogo';
import { EmployerName } from './EmployerName';
import { useApply } from './use-apply';
import { buttonVariants } from '@/components/ui/Button';
import { rememberListingVisit } from './BackToJobsLink';
import type { Job } from '@/lib/types';

// Resolve the URL a card click should navigate to.
// We always send users to the internal detail page first so they can read
// the job description on RiveTalent AI before deciding to redirect. Only an
// Apply button opens the employer's page.
function cardHref(job: Job) {
  return `/jobs/${job.id}`;
}

interface JobCardProps { job: Job; }

// A ruled row on phones (the parent draws the lines), a card from md.
function JobCardImpl({ job }: JobCardProps) {
  // Narrow primitive zustand selectors: each card only re-renders when
  // the specific value it reads actually changes. The previous version
  // destructured the whole useAuthStore/useJobsStore/useUIStore objects,
  // so any save/apply re-ran every card on the page (50 of them on /jobs)
  // even though only the toggled card needed to re-render.
  const userPlan        = useAuthStore(s => s.user?.plan);
  const joinedAt        = useAuthStore(s => s.user?.joinedAt);
  const loggedIn        = useAuthStore(s => !!s.user);
  const applicationsCount = useJobsStore(s => s.applications.length);
  // Derived booleans from primitives — re-renders only when underlying
  // primitive flips.
  const isPro    = userPlan === 'daily' || userPlan === 'pro' || userPlan === 'admin';
  const isDaily  = userPlan === 'daily';
  const isFree   = !loggedIn || userPlan === 'free';
  // Registered free-plan users get a few free applies for a week. Server
  // gate is authoritative; this drives the button affordance only.
  const freeTrialActive = loggedIn && userPlan === 'free'
    && evaluateFreeTrial({ registeredAt: joinedAt, used: applicationsCount }).canApply;
  // Per-job primitive selectors: `saved` flips only when THIS job's id is
  // added/removed from savedJobIds; other cards' subscriptions are noops.
  // Signed out, neither shows: the lists may be the last member's.
  const saved   = useJobsStore(s => s.savedJobIds.includes(job.id)) && loggedIn;
  const applied = useJobsStore(s => s.applications.some(a => a.jobId === job.id)) && loggedIn;
  const toggleSave = useJobsStore(s => s.toggleSave);
  const toast = useUIStore(s => s.toast);
  const { apply, applying } = useApply(job);
  const savedCountry = useSavedCountry();

  const salary  = job.salaryText || formatSalary(job.salaryMin, job.salaryMax, job.currency) || 'Salary not listed';
  const locationInfo = hiringLocationDisclosure(job.location, job.remote);
  // Day pass users also see company blurred — revealed when they click Apply
  const hideCompany = isFree || isDaily;
  const href = cardHref(job);
  const isExternal = href.startsWith('http');

  async function handleSave(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    if (!loggedIn) { modalService.open(<PaywallModal mode="login" />); return; }
    // Optimistic flip first so the bookmark icon updates instantly,
    // then mirror to the server. On error, rollback + warn so the
    // local + remote state stay in sync.
    const nowSaved = toggleSave(job.id);
    toast(nowSaved ? 'Job saved!' : 'Removed from saved', 'success', 2000);
    const fn = nowSaved ? saveJobRemote : unsaveJobRemote;
    const { ok } = await fn(job.id);
    if (!ok) {
      toggleSave(job.id);
      toast(nowSaved ? 'Couldn’t save — try again' : 'Couldn’t remove — try again', 'error', 3000);
    }
  }

  // Cancel the parent <Link>'s native middle-click → new-tab behaviour so
  // middle-clicking Apply / Save actually fires the button handler instead
  // of opening the detail page. (onAuxClick runs for middle + right click;
  // we only care about middle but preventDefault is harmless on right.)
  function cancelAux(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
  }

  function handleApply(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    void apply();
  }

  // ── Presentation helpers (labels only; no behaviour) ─────────────────────
  const workplace = job.workplaceType === 'remote' ? 'Remote'
    : job.workplaceType === 'hybrid' ? 'Hybrid'
    : job.workplaceType === 'onsite' ? 'On-site'
    : null;
  // "Remote, full-time, featured", starting with a capital whatever is known.
  const kind = [workplace, job.type, job.featured && 'featured'].filter(Boolean).join(', ');
  const kindLabel = kind.charAt(0).toUpperCase() + kind.slice(1);
  const highlight = job.relocationSupported && job.visaSponsorship ? 'Relocation and visa support'
    : job.relocationSupported ? 'Relocation support'
    : job.visaSponsorship ? 'Visa sponsorship'
    : null;
  const salaryMissing = salary === 'Salary not listed';
  // Where a remote job hires from. Listings without a hiring answer keep the
  // plain eligibility warning below.
  const remoteish = job.workplaceType === 'remote' || (job.workplaceType === 'unknown' && job.remote);
  const hiring = remoteish && job.hiringScope && job.hiringScope !== 'unknown'
    ? (savedCountry && canApplyFrom({ scope: job.hiringScope, countries: job.hiringCountries ?? [] }, savedCountry.code) === 'yes'
      ? { open: true, text: `Open to people in ${savedCountry.name}` }
      : { open: false, text: job.hiringScope === 'worldwide' ? 'Hires worldwide' : `Hires in ${job.hiringLabel ?? 'listed countries'}` })
    : null;
  const locationText = locationInfo.uncertain ? locationInfo.label : job.location;
  // Say where a job hires once: no "not stated" above a known answer, and no
  // "Hires in Canada" under a location that already reads "Canada".
  const placeWords = job.location.trim().toLowerCase().replace(/^remote[\s,(–-]*/, '').replace(/[)\s]+$/, '');
  const repeatsLocation = !!hiring && !hiring.open && !locationInfo.uncertain && (
    job.hiringScope === 'worldwide'
      ? /^(worldwide|anywhere|work from anywhere|global)$/.test(placeWords)
      : placeWords === (job.hiringLabel ?? '').toLowerCase());
  const showLocation = !(hiring && locationInfo.uncertain);
  // Signed-out visitors are sent to log in (they may still have a free
  // trial), so their locked CTA says that rather than "Subscribe".
  const lockedLabel = loggedIn ? 'Subscribe to apply' : 'Log in to apply';

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col py-5',
        'md:rounded-xl md:border md:border-line md:bg-surface md:p-6 md:shadow-card md:transition-[box-shadow,border-color] md:duration-200 md:hover:border-line-strong md:hover:shadow-raised',
      )}
    >
      <Link
        href={href}
        prefetch={false}
        {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        aria-label={`View ${job.title}`}
        onClick={() => rememberListingVisit(href)}
        className="absolute -inset-x-2 inset-y-0 z-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:inset-0 md:rounded-[inherit] md:focus-visible:ring-offset-2 md:focus-visible:ring-offset-canvas"
      />

      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold text-primary-ink">{kindLabel}</span>
        <span className="shrink-0 text-ink-4">
          {job.isNew && !job.featured && <span className="font-semibold text-success-ink">New, </span>}
          {formatRelativeDate(job.posted)}
        </span>
      </div>

      <h3 className="mt-1.5 line-clamp-3 text-pretty text-lg font-bold leading-[1.25] tracking-[-0.02em] text-ink transition-colors group-hover:text-primary-ink md:mt-2.5 md:text-xl">
        {job.title}
      </h3>

      {/* Employer names are a Pro (and admin) feature. Say so plainly instead
          of showing blurred placeholder words that read like real data. */}
      {!hideCompany && (
        <div className="mt-2.5 flex min-w-0 items-center gap-2.5 text-[15px] font-semibold text-ink-2">
          <CompanyLogo src={job.logo} company={job.company} size={32} decorative />
          <span className="truncate"><EmployerName company={job.company} /></span>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-3">
        {showLocation && (
          <span className="inline-flex min-w-0 items-start gap-1.5 break-words" title={locationInfo.detail}>
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
            {locationText}
          </span>
        )}
        {job.timezone && <span>{job.timezone}</span>}
        {hideCompany && (job.unnamed ? <span className="text-ink-4">Employer not named</span> : (
          <span className="inline-flex items-start gap-1.5 text-ink-4">
            <Lock className="mt-[3px] h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Employer name with Pro
          </span>
        ))}
      </div>
      {highlight && <p className="mt-1.5 text-sm font-semibold text-success-ink">{highlight}</p>}
      {hiring && !repeatsLocation && (
        <p className={cn('mt-1.5 flex items-start gap-1.5 text-sm font-medium', hiring.open ? 'text-success-ink' : 'text-ink-2')}>
          {hiring.open
            ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            : <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />}
          {hiring.text}
        </p>
      )}
      {!hiring && locationInfo.uncertain && (
        <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-warning-ink">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" /> Check country eligibility
        </p>
      )}

      {/* Pay and actions. The negative margins let the 44px targets reach the
          edges without adding height to the row. */}
      <div className="mt-auto flex items-center justify-between gap-x-2 pt-2 md:pt-5">
        <p className={cn('min-w-0 text-[15px] leading-snug', salaryMissing ? 'text-ink-4' : 'font-bold tracking-[-0.01em] text-ink')}>{salary}</p>
        <div className="relative z-10 -my-1.5 -mr-3 flex shrink-0 items-center">
          <button onClick={handleSave} onAuxClick={cancelAux} aria-label={`Save job: ${job.title}`} aria-pressed={saved}
            className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), saved ? 'text-primary-ink' : 'text-ink-4')}>
            {saved ? <BookmarkCheck className="h-5 w-5" aria-hidden="true" /> : <BookmarkPlus className="h-5 w-5" aria-hidden="true" />}
          </button>
          {/* Text, not a filled button: a results page carries many rows, and
              the one solid Apply is on the job page. */}
          <button onClick={handleApply} onAuxClick={cancelAux}
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'md' }),
              'gap-1.5 px-3 text-[15px] text-primary-ink hover:text-primary-ink',
              applied && 'text-success-ink hover:text-success-ink',
            )}>
            {applying ? 'Opening…'
              : applied ? <><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Applied</>
              : isPro ? 'Apply'
              : freeTrialActive ? 'Apply free'
              : lockedLabel}
          </button>
        </div>
      </div>
    </article>
  );
}

// Memoised export — combined with the per-job primitive zustand selectors
// above, this means a save/apply on card A only re-renders card A. Card B's
// `job` prop reference is stable across renders (the parent's jobs array
// comes from the server-component fetch), so React.memo's default shallow
// prop compare correctly skips them.
export const JobCard = memo(JobCardImpl);
