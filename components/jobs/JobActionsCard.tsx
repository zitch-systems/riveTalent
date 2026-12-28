'use client';
// components/jobs/JobActionsCard.tsx
//
// All the auth-dependent / interactive UI for a job detail page bundled
// into a single client island:
//   - Apply button (with paywall modal, day-pass quota, daily limit)
//   - Save toggle
//   - Share (clipboard)
//   - Admin-only Delete
//   - Pro-only "Quick copy: CV details" autofill helper
//   - Mobile/tablet action bar (Save + Apply) that appears while the
//     card's own Apply button is off screen. It calls the same handlers.
//
// The rest of the job detail page is now a Server Component, so the
// title, description, salary, requirements, benefits, skills, and
// JobPosting JSON-LD are all in the SSR'd HTML where AI/non-JS
// crawlers (Bing, Perplexity, ClaudeBot, GPTBot) can read them.
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  ArrowRight, ArrowUpRight, Bookmark, BookmarkCheck, CheckCheck, CheckCircle2, Copy, Lock, Share2, Shield, Trash2,
} from 'lucide-react';
import { useAuthStore, useJobsStore, useUIStore } from '@/lib/store';
import { jobsApi, applicationsApi } from '@/lib/api';
import { modalService } from '@/components/ui/Modal';
import { PaywallModal } from '@/components/jobs/PaywallModal';
import { isSafeOpenUrl, safeWindowOpen } from '@/lib/safe-url';
import { saveJobRemote, unsaveJobRemote } from '@/lib/saved-jobs-sync';
import { evaluateFreeTrial, FREE_TRIAL_APPLICATIONS } from '@/lib/auth/free-trial';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import type { Job } from '@/lib/types';

// false during SSR and the hydration render, true afterwards. The auth and
// jobs stores rehydrate from localStorage before this island hydrates, so
// anything read from them is held at its signed-out value until mount;
// otherwise the server HTML and the first client render disagree.
const subscribeNoop = () => () => {};
function useMounted() {
  return useSyncExternalStore(subscribeNoop, () => true, () => false);
}

const helperLink = 'font-semibold text-primary-ink underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

export function JobActionsCard({ job }: { job: Job }) {
  const router = useRouter();
  const auth = useAuthStore();
  const { dailyAppsUsed, incrementDailyApp } = auth;
  const { isSaved, toggleSave, hasApplied, addApplication, applications } = useJobsStore();
  const { toast } = useUIStore();
  const mounted = useMounted();
  // Store-derived values, held at their signed-out state until mount.
  const user = mounted ? auth.user : null;
  const isLoggedIn = () => mounted && auth.isLoggedIn();
  const isPro = () => mounted && auth.isPro();
  const isAdmin = () => mounted && auth.isAdmin();

  const [applying, setApplying] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Presentational only: below lg the card sits under the page header, so
  // once its Apply button has scrolled up out of view a compact action bar
  // (Save + Apply) takes over at the bottom of the screen. From lg up the
  // card is sticky and the bar is hidden.
  // The bar also steps aside once the site footer scrolls into view, so it
  // never covers the footer's legal links at the end of the page.
  const applyRef = useRef<HTMLButtonElement>(null);
  const [applyScrolledAway, setApplyScrolledAway] = useState(false);
  const [footerInView, setFooterInView] = useState(false);
  const barVisible = applyScrolledAway && !footerInView;
  useEffect(() => {
    const el = applyRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => setApplyScrolledAway(!entry.isIntersecting && entry.boundingClientRect.top < window.innerHeight / 2),
      // Ignore the strip behind the fixed header.
      { rootMargin: '-68px 0px 0px 0px' },
    );
    io.observe(el);
    const footers = document.querySelectorAll('footer');
    const footer = footers[footers.length - 1];
    const footerIo = footer
      ? new IntersectionObserver(([entry]) => setFooterInView(entry.isIntersecting))
      : null;
    if (footer) footerIo?.observe(footer);
    return () => { io.disconnect(); footerIo?.disconnect(); };
  }, []);

  const isDaily = user?.plan === 'daily';
  const dailyLimitReached = isDaily && dailyAppsUsed >= 10;
  const saved = mounted && isSaved(job.id);
  const applied = mounted && hasApplied(job.id);

  // Free-trial state for registered (free-plan) users: a small allowance of
  // applies within a week of signup. The server is the authority; this is a
  // best-effort UI hint computed from the locally-synced application list.
  const trial = isLoggedIn() && !isPro()
    ? evaluateFreeTrial({ registeredAt: user?.joinedAt, used: applications.length })
    : null;
  const freeTrialActive = !!trial?.canApply;

  function copyToClipboard(text: string, field: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    }).catch(() => {
      // Promise rejects in non-secure contexts / permission-denied.
      // Without .catch the console fills with "Uncaught (in promise)".
      toast('Copy failed', 'error', 2000);
    });
  }

  async function handleAdminDelete() {
    if (!confirm(`Delete "${job.title}" at ${job.company}?\n\nThis is permanent — the row is removed from the jobs table.`)) return;
    try {
      await jobsApi.deleteJob(job.id);
      toast('Job deleted', 'success');
      router.replace('/jobs');
    } catch (err: any) {
      toast(err.message ?? 'Delete failed', 'error');
    }
  }

  async function handleApply() {
    if (!isLoggedIn()) { modalService.open(<PaywallModal mode="login" />); return; }

    const safeTarget = (applyUrl?: string, applyEmail?: string): string | null => {
      const raw = applyUrl || (applyEmail && `mailto:${applyEmail}`);
      return isSafeOpenUrl(raw) ? raw : null;
    };
    const applyTarget = safeTarget(job.applyUrl, job.applyEmail);

    // Existing applications retain access even after a trial/pass expires.
    // The server only returns this channel after it verifies ownership of the
    // tracked application.
    if (applied) {
      setApplying(true);
      try {
        const channel = applyTarget ? null : await applicationsApi.getChannel(job.id);
        const target = applyTarget || safeTarget(channel?.applyUrl, channel?.applyEmail);
        if (target) safeWindowOpen(target);
        else toast('No application link available for this job', 'error');
      } catch (err: any) {
        toast(err.message ?? 'Could not load the application link', 'error');
      } finally {
        setApplying(false);
      }
      return;
    }

    if (!isPro() && !freeTrialActive) { modalService.open(<PaywallModal mode="subscribe" />); return; }
    if (isDaily && dailyLimitReached) {
      toast('Day Pass limit reached (10/10). Upgrade to Pro for unlimited.', 'error', 5000);
      return;
    }

    // Defensive symmetry with JobCard: only persist real (UUID) job ids. The
    // detail page server-side notFound()s non-DB ids so this normally can't
    // fire, but if a mock/seed job ever reaches here, just open the link
    // rather than 400-ing on a non-uuid job_id insert.
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_RE.test(job.id)) {
      if (applyTarget) safeWindowOpen(applyTarget);
      else toast('No application link available for this job', 'error');
      return;
    }

    setApplying(true);
    try {
      const app = await applicationsApi.apply(job.id);
      addApplication(app);
      if (isDaily) incrementDailyApp();
      const target = applyTarget || safeTarget(app.applyUrl, app.applyEmail);
      if (target) safeWindowOpen(target);
      else toast('Application tracked, but no application link is on file.', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setApplying(false);
    }
  }

  async function handleSave() {
    if (!isLoggedIn()) {
      modalService.open(<PaywallModal mode="login" />);
      return;
    }
    // Optimistic toggle then mirror to /api/saved-jobs.
    // On error, undo locally so the bookmark icon doesn't
    // lie about the server-side state.
    const s = toggleSave(job.id);
    toast(s ? 'Saved!' : 'Removed', 'success', 2000);
    const fn = s ? saveJobRemote : unsaveJobRemote;
    const { ok } = await fn(job.id);
    if (!ok) {
      toggleSave(job.id);
      toast(s ? 'Couldn’t save — try again' : 'Couldn’t remove — try again', 'error', 3000);
    }
  }

  async function handleShare() {
    // navigator.clipboard.writeText returns a Promise that
    // REJECTS in older browsers, non-secure contexts, and when
    // the user denies clipboard permission. The previous fire-
    // and-forget version showed "Link copied!" regardless, so
    // a user on an unsupported browser thought the URL was on
    // their clipboard when it wasn't. Branch on the outcome.
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast('Link copied!', 'success', 2000);
    } catch {
      toast('Copy failed — long-press the URL bar to copy instead', 'error', 3000);
    }
  }

  // One label for both Apply buttons (card + mobile bar). Before mount the
  // viewer's plan is unknown, so the label is a neutral "Apply".
  const applyLabel = !mounted ? <>Apply</>
    : applying ? <>Applying…</>
    : applied ? <>Open Application Link <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></>
    : dailyLimitReached ? '10/10 applications used'
    : isPro() ? <>Apply Now <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></>
    : freeTrialActive ? <>Apply Free ({trial!.remaining} left) <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></>
    : !isLoggedIn() ? <><Lock className="h-4 w-4" aria-hidden="true" /> Log in to apply</>
    : <><Lock className="h-4 w-4" aria-hidden="true" /> Subscribe to Apply</>;
  const applyVariant = applied ? 'soft' : dailyLimitReached ? 'secondary' : 'primary';
  const applyDisabled = dailyLimitReached && !applied;

  return (
    <>
      {/* Apply card */}
      <Card padding="none" className="overflow-hidden">
        <h2 className="sr-only">Apply for this job</h2>
        <div className="p-5 sm:p-6">
          {applied && (
            <div className="mb-4 flex items-center gap-2 rounded-md bg-success-soft px-3 py-2.5 text-[13px] font-semibold text-success-ink">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">Application tracked</span>
              <Link href="/applications" className="rounded-sm text-[13px] font-semibold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                View tracker
              </Link>
            </div>
          )}

          <Button
            ref={applyRef}
            onClick={handleApply}
            loading={applying}
            disabled={applyDisabled}
            variant={applyVariant}
            size="lg"
            block
            title={applied ? 'Open the application link again' : undefined}
          >
            {applyLabel}
          </Button>

          {isDaily && dailyLimitReached && !applied && (
            <p className="mt-3 text-center text-[13px] leading-relaxed text-warning-ink">
              Day Pass limit reached. <Link href="/pricing" className="font-semibold underline underline-offset-4">Upgrade to Pro</Link> for unlimited.
            </p>
          )}
          {!isPro() && !dailyLimitReached && (
            <p className="mt-3 text-center text-[13px] leading-relaxed text-ink-3">
              {!isLoggedIn()
                ? <><Link href="/register" className={helperLink}>Create a free account</Link> for {FREE_TRIAL_APPLICATIONS} free applications</>
                : freeTrialActive
                  ? <>{trial!.remaining} free {trial!.remaining === 1 ? 'application' : 'applications'} left this week · <Link href="/pricing" className={helperLink}>Go Pro</Link> for unlimited</>
                  : trial?.windowExpired
                    ? <>Your free trial has ended · <Link href="/pricing" className={helperLink}>Subscribe</Link> to keep applying</>
                    : <>You&apos;ve used your free applications · <Link href="/pricing" className={helperLink}>Subscribe</Link> for more</>}
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={handleSave}
              aria-pressed={saved}
              className={cn(saved && 'border-primary/40 bg-primary-soft text-primary-soft-ink hover:border-primary/60 hover:bg-primary-soft')}
            >
              {saved ? <BookmarkCheck className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
              {saved ? 'Saved' : 'Save'}
            </Button>
            <Button variant="secondary" onClick={handleShare}>
              <Share2 className="h-4 w-4" aria-hidden="true" /> Share
            </Button>
          </div>
        </div>

        {/* Admin-only quick-delete — handy when triaging spam / dead postings. */}
        {isAdmin() && (
          <div className="border-t border-line bg-surface-2/60 px-5 py-4 sm:px-6">
            <p className="mb-2 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.1em] text-ink-4">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" /> Admin
            </p>
            <Button
              variant="secondary"
              size="sm"
              block
              onClick={handleAdminDelete}
              className="border-danger/30 text-danger-ink hover:border-danger/50 hover:bg-danger-soft"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete this job
            </Button>
          </div>
        )}
      </Card>

      {/* CV Autofill helper — only shown to pro users who are applying */}
      {isPro() && user && (
        <Card padding="none" className="p-5 sm:p-6">
          <h3 className="text-[15px] font-bold tracking-[-0.01em] text-ink">Quick copy: CV details</h3>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-3">Select a field to copy it, then paste it into the application form.</p>
          <div className="mt-4 space-y-2">
            {[
              { label: 'Full Name', value: user.name },
              { label: 'Email', value: user.email },
            ].map(({ label, value }) => value ? (
              <button key={label}
                type="button"
                onClick={() => copyToClipboard(value, label)}
                className="group flex min-h-[52px] w-full items-center justify-between gap-3 rounded-md border border-line bg-surface-2 px-3.5 py-2 text-left transition-colors duration-150 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="min-w-0">
                  <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-ink-4">{label}</p>
                  <p className="truncate text-[13px] font-semibold text-ink">{value}</p>
                </div>
                {copiedField === label
                  ? <CheckCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                  : <Copy className="h-4 w-4 shrink-0 text-ink-4 transition-colors group-hover:text-primary-ink" aria-hidden="true" />}
              </button>
            ) : null)}
          </div>
          <Link href="/profile" className={cn(helperLink, 'mt-4 inline-flex items-center gap-1.5 text-[13px]')}>
            Edit profile and upload CV <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Card>
      )}

      {/* Mobile/tablet action bar. Sits above the bottom nav below md and at
          the bottom edge from md to lg; hidden from lg up. `invisible` takes
          it out of the tab order and the accessibility tree while hidden. */}
      <div
        className={cn(
          'fixed inset-x-0 z-40 px-3 lg:hidden',
          'bottom-[calc(var(--app-bottomnav-h)_+_max(8px,var(--safe-bottom))_+_8px)] md:bottom-[max(12px,var(--safe-bottom))]',
          'transition-[transform,opacity,visibility] duration-200 ease-out motion-reduce:transition-none',
          barVisible ? 'visible translate-y-0 opacity-100' : 'pointer-events-none invisible translate-y-3 opacity-0',
        )}
      >
        <div className="mx-auto flex max-w-xl items-center gap-2 rounded-lg border border-line bg-surface/95 p-2 shadow-float backdrop-blur supports-[backdrop-filter]:bg-surface/85">
          <Button
            variant="secondary"
            size="icon"
            onClick={handleSave}
            aria-label="Save job"
            aria-pressed={saved}
            className={cn('shrink-0', saved && 'border-primary/40 bg-primary-soft text-primary-soft-ink')}
          >
            {saved ? <BookmarkCheck className="h-5 w-5" aria-hidden="true" /> : <Bookmark className="h-5 w-5" aria-hidden="true" />}
          </Button>
          <Button
            onClick={handleApply}
            loading={applying}
            disabled={applyDisabled}
            variant={applyVariant}
            className="min-w-0 flex-1"
            title={applied ? 'Open the application link again' : undefined}
          >
            <span className="flex min-w-0 items-center gap-2 truncate">{applyLabel}</span>
          </Button>
        </div>
      </div>
    </>
  );
}
