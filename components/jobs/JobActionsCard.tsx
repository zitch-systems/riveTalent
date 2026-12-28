'use client';
// components/jobs/JobActionsCard.tsx
//
// All the auth-dependent / interactive UI for a job detail page bundled
// into a single client island:
//   - Apply button (what it does is in use-apply.tsx)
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
import { ArrowUpRight, Bookmark, BookmarkCheck, CheckCheck, CheckCircle2, Copy, Lock, Share2 } from 'lucide-react';
import { useAuthStore, useJobsStore, useUIStore } from '@/lib/store';
import { jobsApi } from '@/lib/api';
import { modalService } from '@/components/ui/Modal';
import { PaywallModal } from '@/components/jobs/PaywallModal';
import { useApply } from '@/components/jobs/use-apply';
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
  const { isSaved, toggleSave, hasApplied, applications } = useJobsStore();
  const { toast } = useUIStore();
  const mounted = useMounted();
  // Store-derived values, held at their signed-out state until mount.
  const user = mounted ? auth.user : null;
  const isLoggedIn = () => mounted && auth.isLoggedIn();
  const isPro = () => mounted && auth.isPro();
  const isAdmin = () => mounted && auth.isAdmin();

  const { apply, applying } = useApply(job);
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
    // A busy phone reports several sightings in one go; the last one is now.
    const io = new IntersectionObserver(
      (sightings) => {
        const now = sightings[sightings.length - 1];
        setApplyScrolledAway(!now.isIntersecting && now.boundingClientRect.top < window.innerHeight / 2);
      },
      // Ignore the strip behind the fixed header.
      { rootMargin: '-68px 0px 0px 0px' },
    );
    io.observe(el);
    const footers = document.querySelectorAll('footer');
    const footer = footers[footers.length - 1];
    const footerIo = footer
      ? new IntersectionObserver((sightings) => setFooterInView(sightings[sightings.length - 1].isIntersecting))
      : null;
    if (footer) footerIo?.observe(footer);
    return () => { io.disconnect(); footerIo?.disconnect(); };
  }, []);

  // Signed out, neither shows: the lists may be the last member's.
  const saved = !!user && isSaved(job.id);
  const applied = !!user && hasApplied(job.id);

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
    if (!confirm(`Remove "${job.title}" at ${job.company} from the site?\n\nYou can bring it back from the Flagged list in the admin.`)) return;
    try {
      await jobsApi.deleteJob(job.id);
      toast('Job removed', 'success');
      router.replace('/jobs');
    } catch (err: any) {
      toast(err.message ?? 'Delete failed', 'error');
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
    : isPro() ? <>Apply Now <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></>
    : freeTrialActive ? <>Apply Free ({trial!.remaining} left) <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></>
    : !isLoggedIn() ? <><Lock className="h-4 w-4" aria-hidden="true" /> Log in to apply</>
    : <><Lock className="h-4 w-4" aria-hidden="true" /> Subscribe to Apply</>;
  const applyVariant = applied ? 'soft' : 'primary';

  return (
    <>
      {/* Apply panel: plain on phones, joined to the photo above it from lg. */}
      <div className="lg:overflow-hidden lg:rounded-b-xl lg:border lg:border-t-0 lg:border-line lg:bg-surface lg:shadow-card">
        <h2 className="sr-only">Apply for this job</h2>
        <div className="lg:p-6">
          {applied && (
            <div className="mb-4 flex items-center gap-2 rounded-md bg-success-soft px-3.5 py-3 text-sm font-semibold text-success-ink">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">Application tracked</span>
              <Link href="/applications" className="rounded-sm font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                View tracker
              </Link>
            </div>
          )}

          <Button
            ref={applyRef}
            onClick={apply}
            loading={applying}
            variant={applyVariant}
            size="lg"
            block
            title={applied ? 'Open the application link again' : undefined}
          >
            {applyLabel}
          </Button>

          {!isPro() && (
            <p className="mt-3 text-center text-sm leading-relaxed text-ink-3">
              {!isLoggedIn()
                ? <><Link href={`/register?next=/jobs/${job.id}`} className={helperLink}>Create a free account</Link> for {FREE_TRIAL_APPLICATIONS} free applications</>
                : freeTrialActive
                  ? <>{trial!.remaining} free {trial!.remaining === 1 ? 'application' : 'applications'} left this week. <Link href="/pricing" className={helperLink}>Go Pro</Link> for unlimited.</>
                  : trial?.windowExpired
                    ? <>Your free trial has ended. <Link href="/pricing" className={helperLink}>Subscribe</Link> to keep applying.</>
                    : <>You&rsquo;ve used your free applications. <Link href="/pricing" className={helperLink}>Subscribe</Link> for more.</>}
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
          <div className="mt-5 border-t border-line pt-4 lg:mt-0 lg:px-6 lg:pb-5">
            <p className="mb-2 text-sm font-semibold text-ink-3">Admin</p>
            <Button
              variant="secondary"
              block
              onClick={handleAdminDelete}
              className="text-danger-ink hover:border-danger/40 hover:bg-danger-soft"
            >
              Remove this job
            </Button>
          </div>
        )}
      </div>

      {/* CV Autofill helper — only shown to pro users who are applying */}
      {isPro() && user && (
        <Card padding="none" className="mt-5 p-5 lg:mt-4 lg:p-6">
          <h3 className="text-md font-bold tracking-[-0.015em] text-ink">Quick copy: CV details</h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-3">Select a field to copy it, then paste it into the application form.</p>
          <div className="mt-3 divide-y divide-line border-y border-line">
            {[
              { label: 'Full name', value: user.name },
              { label: 'Email', value: user.email },
            ].map(({ label, value }) => value ? (
              <button key={label}
                type="button"
                onClick={() => copyToClipboard(value, label)}
                className="group flex min-h-[56px] w-full items-center justify-between gap-3 rounded-sm py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="min-w-0">
                  <span className="block text-sm text-ink-3">{label}</span>
                  <span className="block truncate text-base font-semibold text-ink">{value}</span>
                </span>
                {copiedField === label
                  ? <CheckCheck className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />
                  : <Copy className="h-5 w-5 shrink-0 text-ink-4 transition-colors group-hover:text-primary-ink" aria-hidden="true" />}
              </button>
            ) : null)}
          </div>
          <Link href="/profile" className={cn(helperLink, 'mt-1 inline-flex min-h-11 items-center text-base')}>
            Edit profile and upload CV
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
            onClick={apply}
            loading={applying}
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
