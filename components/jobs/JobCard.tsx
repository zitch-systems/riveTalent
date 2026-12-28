'use client';
import { memo, useRef } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowUpRight, BookmarkCheck, BookmarkPlus, Check, CheckCircle2, Clock, Lock, MapPin, Timer, Zap } from 'lucide-react';
import { cn, formatRelativeDate, formatSalary, capitalize } from '@/lib/utils';
import { useAuthStore, useJobsStore, useUIStore } from '@/lib/store';
import { applicationsApi } from '@/lib/api';
import { modalService } from '@/components/ui/Modal';
import { PaywallModal } from '@/components/jobs/PaywallModal';
import { isSafeOpenUrl, safeWindowOpen } from '@/lib/safe-url';
import { saveJobRemote, unsaveJobRemote } from '@/lib/saved-jobs-sync';
import { evaluateFreeTrial } from '@/lib/auth/free-trial';
import { hiringLocationDisclosure } from '@/lib/jobs/location-disclosure';
import { CompanyLogo } from './CompanyLogo';
import { Badge } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { rememberListingVisit } from './BackToJobsLink';
import type { Job } from '@/lib/types';

// Check if a string looks like a real UUID (Supabase ID)
function isRealJobId(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

// Resolve the URL a card click should navigate to.
// We always send users to the internal detail page first so they can read
// the job description on RiveTalent AI before deciding to redirect. The
// Apply button on the detail page is the only place that opens the
// external apply URL.
function cardHref(job: Job) {
  return `/jobs/${job.id}`;
}

interface JobCardProps { job: Job; listMode?: boolean; }

function JobCardImpl({ job, listMode = false }: JobCardProps) {
  // Narrow primitive zustand selectors: each card only re-renders when
  // the specific value it reads actually changes. The previous version
  // destructured the whole useAuthStore/useJobsStore/useUIStore objects,
  // so any save/apply re-ran every card on the page (50 of them on /jobs)
  // even though only the toggled card needed to re-render.
  const userPlan        = useAuthStore(s => s.user?.plan);
  const joinedAt        = useAuthStore(s => s.user?.joinedAt);
  const loggedIn        = useAuthStore(s => !!s.user);
  const dailyAppsUsed   = useAuthStore(s => s.dailyAppsUsed);
  const incrementDailyApp = useAuthStore(s => s.incrementDailyApp);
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
  // Apply-able right now: a paid plan OR an active free trial.
  const canApplyNow = isPro || freeTrialActive;
  // Per-job primitive selectors: `saved` flips only when THIS job's id is
  // added/removed from savedJobIds; other cards' subscriptions are noops.
  const saved   = useJobsStore(s => s.savedJobIds.includes(job.id));
  const applied = useJobsStore(s => s.applications.some(a => a.jobId === job.id));
  const toggleSave     = useJobsStore(s => s.toggleSave);
  const addApplication = useJobsStore(s => s.addApplication);
  const toast = useUIStore(s => s.toast);
  // Re-entrancy lock for the async apply path. `applied` doesn't flip until the
  // POST resolves, so a rapid double-tap would otherwise fire two apply POSTs,
  // double-count the Day Pass quota, and open two tabs. A ref (not state) keeps
  // the guard render-free so it doesn't defeat the memoised per-card selectors.
  const applyingRef = useRef(false);

  const salary  = job.salaryText || formatSalary(job.salaryMin, job.salaryMax, job.currency) || 'Salary not listed';
  const locationInfo = hiringLocationDisclosure(job.location, job.remote);
  // Day pass users also see company blurred — revealed when they click Apply
  const hideCompany = isFree || isDaily;
  const dailyLimitReached = isDaily && dailyAppsUsed >= 10;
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

  async function handleApply(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    if (applyingRef.current) return; // apply POST already in flight — ignore double-tap
    if (!loggedIn) { modalService.open(<PaywallModal mode="login" />); return; }

    const safeTarget = (applyUrl?: string, applyEmail?: string): string | null => {
      const raw = applyUrl || (applyEmail ? `mailto:${applyEmail}` : null);
      return isSafeOpenUrl(raw) ? raw : null;
    };
    const applyTarget = safeTarget(job.applyUrl, job.applyEmail);

    // Existing applications retain their channel even when a free trial or
    // day pass has since expired. The API verifies the tracked application
    // belongs to this session before revealing it.
    if (applied) {
      applyingRef.current = true;
      try {
        const channel = applyTarget ? null : await applicationsApi.getChannel(job.id);
        const target = applyTarget || safeTarget(channel?.applyUrl, channel?.applyEmail);
        if (target) safeWindowOpen(target);
        else toast('No application link available for this job', 'error');
      } catch (err: any) {
        toast(err.message ?? 'Could not load the application link', 'error');
      } finally {
        applyingRef.current = false;
      }
      return;
    }

    if (!canApplyNow) { modalService.open(<PaywallModal mode="subscribe" />); return; }
    if (isDaily && dailyLimitReached) {
      toast('Day Pass limit reached (10/10 applications). Upgrade to Pro for unlimited.', 'error', 5000);
      return;
    }

    // No-DB-track path for non-real (mock) job ids: just open the link.
    if (!isRealJobId(job.id)) {
      if (applyTarget) safeWindowOpen(applyTarget);
      else toast('No application link available for this job', 'error');
      return;
    }

    applyingRef.current = true;
    try {
      const app = await applicationsApi.apply(job.id);
      addApplication(app);
      if (isDaily) incrementDailyApp();
      // Free users receive the channel only after this tracked application
      // succeeds; paid users normally already have it on the job prop.
      const target = applyTarget || safeTarget(app.applyUrl, app.applyEmail);
      if (target) {
        toast('Application tracked!', 'success');
        safeWindowOpen(target);
      } else {
        toast('Application tracked! No apply link on file for this job.', 'success');
      }
    } catch (err: any) {
      // If DB tracking fails but we have a URL, still let them apply
      if (applyTarget && err.message?.includes('not found')) {
        safeWindowOpen(applyTarget);
      } else {
        toast(err.message, 'error');
      }
    } finally {
      applyingRef.current = false;
    }
  }

  // ── Presentation helpers (labels only; no behaviour) ─────────────────────
  const workplace = job.workplaceType === 'remote' ? 'Remote'
    : job.workplaceType === 'hybrid' ? 'Hybrid'
    : job.workplaceType === 'onsite' ? 'On-site'
    : null;
  const typeLabel = job.type ? capitalize(job.type) : null;
  const highlight = job.relocationSupported && job.visaSponsorship ? 'Relocation + visa support'
    : job.relocationSupported ? 'Relocation support'
    : job.visaSponsorship ? 'Visa sponsorship'
    : null;
  const salaryMissing = salary === 'Salary not listed';
  const locationText = locationInfo.uncertain ? locationInfo.label : job.location;
  const overlayLink = (
    <Link
      href={href}
      prefetch={false}
      {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      aria-label={`View ${job.title}`}
      onClick={() => rememberListingVisit(href)}
      className="absolute inset-0 z-0 rounded-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    />
  );
  // Employer names are a Pro (and admin) feature. Say so plainly instead of
  // showing blurred placeholder words that read like real data.
  const maskedCompany = (
    <span className="inline-flex items-start gap-1.5">
      <Lock className="mt-[0.2em] h-3 w-3 shrink-0" aria-hidden="true" />
      Employer name with Pro
    </span>
  );
  // Signed-out visitors are sent to log in (they may still have a free
  // trial), so their locked CTA says that rather than "Subscribe".
  const lockedLabel = loggedIn ? 'Subscribe to apply' : 'Log in to apply';
  const saveLabel = `Save job: ${job.title}`;

  // ── List mode (compact row) ──────────────────────────────────────────────
  if (listMode) {
    return (
      <article
        className="group relative flex items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 shadow-xs transition-[box-shadow,border-color] duration-200 ease-out hover:border-line-strong hover:shadow-card"
      >
        {overlayLink}
        <CompanyLogo src={hideCompany ? undefined : job.logo} company={hideCompany ? 'Company' : job.company} size={40} decorative />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink transition-colors group-hover:text-primary-ink">{job.title}</p>
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-ink-3">
            {hideCompany ? <span className="inline-flex shrink-0">{maskedCompany}</span> : <span className="truncate">{job.company}</span>}
            <span aria-hidden="true" className="text-ink-5">·</span>
            <span className="truncate">{locationText}{job.timezone ? ` · ${job.timezone}` : ''}</span>
          </p>
        </div>
        <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
          {workplace && <Badge size="sm">{workplace}</Badge>}
          {typeLabel && <Badge size="sm">{typeLabel}</Badge>}
          {highlight && <Badge size="sm" tone="success" className="hidden lg:inline-flex">{highlight}</Badge>}
        </div>
        <span className={cn('hidden shrink-0 text-[13px] md:block', salaryMissing ? 'text-ink-4' : 'font-bold text-ink')}>{salary}</span>
        <span className="hidden shrink-0 text-xs text-ink-4 sm:block">{formatRelativeDate(job.posted)}</span>
        <button onClick={handleApply} onAuxClick={cancelAux}
          aria-label={applied ? 'Already applied' : canApplyNow ? 'Apply to this job' : lockedLabel}
          title={applied ? 'Already applied' : canApplyNow ? 'Apply' : lockedLabel}
          className={cn(
            buttonVariants({ variant: applied ? 'secondary' : canApplyNow ? 'soft' : 'secondary', size: 'sm' }),
            'relative z-10 h-11 min-w-11 shrink-0 px-3 lg:h-9 lg:min-w-9',
            applied && 'text-success-ink',
          )}>
          {applied ? <Check className="h-4 w-4" aria-hidden="true" /> : canApplyNow ? 'Apply' : <Lock className="h-4 w-4" aria-hidden="true" />}
        </button>
        <button onClick={handleSave} onAuxClick={cancelAux} aria-label={saveLabel} aria-pressed={saved}
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'icon' }),
            'relative z-10 shrink-0 lg:h-9 lg:w-9',
            saved ? 'text-primary-ink' : 'text-ink-4',
          )}>
          {saved ? <BookmarkCheck className="h-[18px] w-[18px]" aria-hidden="true" /> : <BookmarkPlus className="h-[18px] w-[18px]" aria-hidden="true" />}
        </button>
      </article>
    );
  }

  // ── Grid mode (card) ────────────────────────────────────────────────────
  return (
    <article
      className={cn(
        'group relative flex h-full flex-col rounded-lg border bg-surface p-5 shadow-card',
        'transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised',
        'motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        job.featured ? 'border-primary/25' : 'border-line',
      )}
    >
      {overlayLink}

      {/* Header: logo, title, employer (or mask), status tag */}
      <div className="flex items-start gap-3.5">
        <CompanyLogo src={hideCompany ? undefined : job.logo} company={hideCompany ? 'Company' : job.company} size={44} decorative />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-[15.5px] font-bold leading-snug tracking-[-0.01em] text-ink transition-colors group-hover:text-primary-ink">
            {job.title}
          </h3>
          {hideCompany ? (
            <p className="mt-1 text-[13px] font-medium text-ink-3">{maskedCompany}</p>
          ) : (
            <p className="mt-1 truncate text-[13px] font-medium text-ink-3">{job.company}</p>
          )}
        </div>
        {job.featured ? <Badge tone="primary" size="sm" className="shrink-0">Featured</Badge>
          : job.isNew ? <Badge tone="success" size="sm" className="shrink-0">New</Badge>
          : null}
      </div>

      {/* Where and how */}
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-3">
        <span className="inline-flex min-w-0 items-start gap-1.5 break-words" title={locationInfo.detail}>
          <MapPin className="mt-[3px] h-3.5 w-3.5 shrink-0 text-ink-4" aria-hidden="true" />
          {locationText}
        </span>
        {job.timezone && (
          <span className="inline-flex items-center gap-1.5">
            <Timer className="h-3.5 w-3.5 shrink-0 text-ink-4" aria-hidden="true" />{job.timezone}
          </span>
        )}
      </div>
      {locationInfo.uncertain && (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-warning-ink">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Check country eligibility
        </p>
      )}

      <div className="mb-auto mt-3 flex flex-wrap gap-1.5">
        {workplace && <Badge size="sm">{workplace}</Badge>}
        {typeLabel && <Badge size="sm">{typeLabel}</Badge>}
        {highlight && <Badge size="sm" tone="success">{highlight}</Badge>}
      </div>

      {/* Pay, age and actions */}
      <div className="mt-5 border-t border-line pt-4 xs:flex xs:items-end xs:justify-between xs:gap-3">
        <div className="min-w-0">
          <p className={cn('text-[13px] leading-snug', salaryMissing ? 'text-ink-4' : 'font-bold text-ink')}>{salary}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-4">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{formatRelativeDate(job.posted)}
          </p>
        </div>
        <div className="relative z-10 mt-3 flex items-center gap-1.5 xs:mt-0 xs:shrink-0">
          <button onClick={handleSave} onAuxClick={cancelAux} aria-label={saveLabel} aria-pressed={saved}
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'icon' }),
              'lg:h-9 lg:w-9',
              saved ? 'text-primary-ink' : 'text-ink-4',
            )}>
            {saved ? <BookmarkCheck className="h-[18px] w-[18px]" aria-hidden="true" /> : <BookmarkPlus className="h-[18px] w-[18px]" aria-hidden="true" />}
          </button>
          <button onClick={handleApply} onAuxClick={cancelAux}
            className={cn(
              buttonVariants({
                // Soft, not solid: a results page carries many cards, and the
                // page keeps one solid primary action (the detail page's Apply).
                variant: applied ? 'secondary' : dailyLimitReached ? 'secondary' : canApplyNow ? 'soft' : 'secondary',
                size: 'sm',
              }),
              'h-11 flex-1 gap-1.5 px-3.5 xs:flex-none lg:h-9',
              applied && 'text-success-ink',
              dailyLimitReached && !applied && 'cursor-not-allowed text-ink-4',
            )}>
            {applied ? <><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Applied</>
              : dailyLimitReached ? '10/10 Limit'
              : isPro ? <>Apply <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></>
              : freeTrialActive ? <><Zap className="h-3.5 w-3.5" aria-hidden="true" /> Apply Free</>
              : <><Lock className="h-3.5 w-3.5" aria-hidden="true" /> {loggedIn ? 'Subscribe' : 'Log in to apply'}</>}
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
