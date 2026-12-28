'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Briefcase, RotateCw } from 'lucide-react';
import { syncApplications, type SyncResult } from '@/lib/member/sync';
import { applicationSteps } from '@/lib/member/application-steps';
import { useAuthStore, useJobsStore } from '@/lib/store';
import { EmployerName } from '@/components/jobs/EmployerName';
import { cn, formatRelativeDate } from '@/lib/utils';
import { VerifyEmailBanner } from '@/components/auth/VerifyEmailBanner';
import { Badge, Card, EmptyState, InlineAlert, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Field, Select, Textarea } from '@/components/ui/Field';
import { ApplicationsArt, UnlinkedArt } from '@/components/brand/Illustrations';
import { CompanyAvatar, MemberPage, STATUS_META } from '@/components/member/ui';
import type { Application, ApplicationStatus, ApplicationStep } from '@/lib/types';

async function patchApplication(id: string, body: { status?: ApplicationStatus; notes?: string }): Promise<Application> {
  let res: Response;
  try {
    res = await fetch(`/api/applications/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error('We couldn’t reach the server. Check your connection and try again.');
  }
  if (res.status === 401) throw new Error('You are signed out. Sign in again, then save.');
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.application) throw new Error(data?.error ?? 'The server didn’t save it. Try again.');
  return data.application;
}

type Save = { state: 'saving' | 'saved' } | { state: 'error'; message: string };

// Held above the groups: a row that changes group is mounted again, and must
// not lose its open note, its message or the keyboard focus.
function useApplicationEdits() {
  const updateApplication = useJobsStore(s => s.updateApplication);
  const [saves, setSaves] = useState<Record<string, Save>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [announcement, setAnnouncement] = useState('');
  const busy = useRef(new Set<string>());
  const focusNext = useRef<string | null>(null);

  // Store and state updates can render separately, so wait until it exists.
  useEffect(() => {
    const element = focusNext.current && document.getElementById(focusNext.current);
    if (!element) return;
    element.focus();
    focusNext.current = null;
  });

  const keepFocus = (elementId: string) => {
    if (document.activeElement?.id === elementId) focusNext.current = elementId;
  };
  const setSave = (key: string, save?: Save) => setSaves(all => {
    const next = { ...all };
    if (save) next[key] = save;
    else delete next[key];
    return next;
  });

  async function run(key: string, send: () => Promise<void>, undo?: () => void) {
    if (busy.current.has(key)) return;
    busy.current.add(key);
    setSave(key, { state: 'saving' });
    setAnnouncement('');
    try {
      await send();
      setSave(key, { state: 'saved' });
    } catch (err) {
      undo?.();
      setSave(key, { state: 'error', message: (err as Error).message });
    } finally {
      busy.current.delete(key);
    }
  }

  function changeStatus(app: Application, status: ApplicationStatus) {
    const key = `${app.id}:status`;
    if (busy.current.has(key) || status === app.status) return;
    const field = `status-${app.id}`;
    void run(key, async () => {
      keepFocus(field);
      updateApplication(app.id, { status });
      const saved = await patchApplication(app.id, { status });
      updateApplication(app.id, { status: saved.status, steps: saved.steps, updatedAt: saved.updatedAt });
      setAnnouncement(`Status saved for ${app.jobTitle}.`);
    }, () => {
      keepFocus(field);
      updateApplication(app.id, { status: app.status });
    });
  }

  function openNote(app: Application) {
    setSave(`${app.id}:note`);
    setDrafts(all => ({ ...all, [app.id]: app.notes ?? '' }));
    focusNext.current = `note-${app.id}`;
  }

  function closeNote(id: string) {
    const focused = document.activeElement;
    // Don't pull focus back from somewhere else the member has moved to.
    if (focused === document.body || document.getElementById(`note-form-${id}`)?.contains(focused)) {
      focusNext.current = `note-button-${id}`;
    }
    setDrafts(all => {
      const next = { ...all };
      delete next[id];
      return next;
    });
  }

  function cancelNote(id: string) {
    if (busy.current.has(`${id}:note`)) return;
    setSave(`${id}:note`);
    closeNote(id);
  }

  function saveNote(app: Application) {
    const notes = drafts[app.id];
    if (notes === undefined) return;
    void run(`${app.id}:note`, async () => {
      const saved = await patchApplication(app.id, { notes });
      updateApplication(app.id, { notes: saved.notes, updatedAt: saved.updatedAt });
      closeNote(app.id);
      setAnnouncement(`Note saved for ${app.jobTitle}.`);
    });
  }

  const typeNote = (id: string, text: string) => setDrafts(all => ({ ...all, [id]: text }));

  return { saves, drafts, announcement, changeStatus, openNote, typeNote, cancelNote, saveNote };
}

type Edits = ReturnType<typeof useApplicationEdits>;

function ApplicationsContent() {
  const router = useRouter();
  const applications = useJobsStore(s => s.applications);
  const user = useAuthStore(s => s.user);
  const [loaded, setLoaded] = useState<SyncResult | null>(null);
  const edits = useApplicationEdits();

  useEffect(() => {
    let cancelled = false;
    // /api/applications is both the auth gate and the data source.
    void syncApplications().then(result => {
      if (cancelled) return;
      if (result === 'signed-out') router.replace('/login?next=/applications');
      else setLoaded(result);
    });
    return () => { cancelled = true; };
  }, [router]);

  // Anything remembered from the last visit shows straight away; the skeleton
  // is for a first visit. The store restores itself after the first render.
  const checked = loaded !== null || applications.length > 0;
  const failed = loaded === 'failed';

  if (!checked) return <ApplicationsSkeleton />;

  const byStatus = {
    active:   applications.filter(a => ['applied','screening','interview'].includes(a.status)),
    offers:   applications.filter(a => a.status === 'offer'),
    closed:   applications.filter(a => ['rejected','withdrawn'].includes(a.status)),
  };

  return (
    <MemberPage>
      <VerifyEmailBanner />
      <PageHeader
        title="My applications"
        description={failed && applications.length === 0
          ? undefined
          : `${applications.length} total ${applications.length === 1 ? 'application' : 'applications'}`}
        actions={
          <Link
            href="/jobs"
            className={buttonVariants({ variant: applications.length === 0 ? 'secondary' : 'primary' })}
          >
            <Briefcase className="h-4 w-4" aria-hidden="true" /> Browse jobs
          </Link>
        }
      />

      <p className="sr-only" role="status">{edits.announcement}</p>

      {failed && applications.length > 0 && (
        <InlineAlert tone="warning" className="mb-6">
          The server didn’t answer, so this list may be out of date.
        </InlineAlert>
      )}

      {failed && applications.length === 0 ? (
        <Card padding="none">
          <EmptyState
            headingLevel="h2"
            art={<UnlinkedArt />}
            title="Couldn’t load your applications"
            description="The server didn’t answer. Your applications are safe."
            actions={
              <Button onClick={() => window.location.reload()}>
                <RotateCw className="h-4 w-4" aria-hidden="true" /> Try again
              </Button>
            }
          />
        </Card>
      ) : applications.length === 0 ? (
        <Card padding="none">
          <EmptyState
            headingLevel="h2"
            art={<ApplicationsArt />}
            title="No applications yet"
            description={
              user?.plan === 'free'
                ? 'Apply from any job page and the application is tracked here. A Day Pass or Pro unlocks apply links and contact emails.'
                : 'Apply from any job page and the application is tracked here.'
            }
            actions={
              <Link href="/jobs" className={buttonVariants({ variant: 'primary' })}>
                Browse jobs
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-8">
          {byStatus.active.length > 0 && (
            <ApplicationGroup id="apps-active" title="Active" apps={byStatus.active} tone="active" edits={edits} />
          )}
          {byStatus.offers.length > 0 && (
            <ApplicationGroup id="apps-offers" title="Offers" apps={byStatus.offers} tone="offer" edits={edits} />
          )}
          {byStatus.closed.length > 0 && (
            <ApplicationGroup id="apps-closed" title="Closed" apps={byStatus.closed} tone="closed" edits={edits} />
          )}
        </div>
      )}
    </MemberPage>
  );
}

type GroupTone = 'active' | 'offer' | 'closed';

// Desktop column template, shared by the header row and each row so they line up.
const COLS = {
  withProgress: 'lg:grid-cols-[40px_minmax(0,1fr)_180px_16px]',
  plain:        'lg:grid-cols-[40px_minmax(0,1fr)_16px]',
};

/**
 * One status group. Phones and tablets get a stack of cards; from `lg` the
 * stack becomes a single table-like card with a column header.
 */
function ApplicationGroup({ id, title, apps, tone, edits }: {
  id: string; title: string; apps: Application[]; tone: GroupTone; edits: Edits;
}) {
  // Only in-progress applications show the step tracker.
  const showProgress = tone === 'active';
  const cols = showProgress ? COLS.withProgress : COLS.plain;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 flex items-center gap-2 text-[15px] font-bold tracking-[-0.01em] text-ink">
        {title}
        <Badge tone={tone === 'offer' ? 'success' : 'neutral'} size="sm" className="tabular">{apps.length}</Badge>
      </h2>
      <div className="lg:overflow-hidden lg:rounded-lg lg:border lg:border-line lg:bg-surface lg:shadow-card">
        <div
          aria-hidden="true"
          className={cn('hidden gap-4 border-b border-line bg-surface-2 px-5 py-2.5 text-sm font-semibold text-ink-3 lg:grid', cols)}
        >
          <span className="col-span-2">Role</span>
          {showProgress && <span>Progress</span>}
          <span />
        </div>
        <ul className="space-y-2.5 lg:space-y-0 lg:divide-y lg:divide-line">
          {apps.map(app => {
            const steps = showProgress
              ? applicationSteps(app.status, app.steps, { from: app.status, appliedAt: app.appliedAt })
              : [];
            return (
              <li
                key={app.id}
                className="overflow-hidden rounded-lg border border-line bg-surface shadow-card lg:rounded-none lg:border-0 lg:shadow-none"
              >
                <Link
                  href={`/jobs/${app.jobId}`}
                  title="Open job — re-open the application link"
                  className={cn(
                    'group flex items-center gap-3.5 px-4 py-4 outline-offset-[-2px] transition-colors sm:px-5 lg:grid lg:gap-4',
                    cols,
                    tone === 'offer' ? 'bg-success-soft/50 hover:bg-success-soft' : 'hover:bg-surface-2',
                  )}
                >
                  <CompanyAvatar logo={app.companyLogo} company={app.company} muted={tone === 'closed'} />
                  <div className="min-w-0 flex-1">
                    {/* Phones: the title wraps to two lines and the meta wraps,
                        so nothing is cut off. */}
                    <p className={cn(
                      'line-clamp-2 text-sm font-semibold transition-colors group-hover:text-primary-ink sm:truncate',
                      tone === 'closed' ? 'text-ink-2' : 'text-ink',
                    )}>
                      {app.jobTitle}
                    </p>
                    <p className="mt-0.5 text-[13px] text-ink-3 sm:truncate"><EmployerName company={app.company} />, applied {formatRelativeDate(app.appliedAt)}</p>
                    {showProgress && <StepTrack steps={steps} className="mt-2.5 max-w-[260px] lg:hidden" />}
                  </div>
                  {showProgress && <StepTrack steps={steps} className="hidden lg:block" />}
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-5 transition-colors group-hover:text-primary-ink" aria-hidden="true" />
                </Link>
                <ApplicationControls app={app} edits={edits} />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** The member's own record of one application: its status and a note. */
function ApplicationControls({ app, edits }: { app: Application; edits: Edits }) {
  const status = edits.saves[`${app.id}:status`];
  const note = edits.saves[`${app.id}:note`];
  const draft = edits.drafts[app.id];
  const saving = note?.state === 'saving';
  const forRole = <span className="sr-only"> for {app.jobTitle}</span>;

  return (
    <div className="border-t border-line px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label htmlFor={`status-${app.id}`} className="text-[13px] font-semibold text-ink-2">
          Status{forRole}
        </label>
        {/* aria-disabled, not disabled: a disabled control drops keyboard focus. */}
        <Select
          id={`status-${app.id}`}
          value={app.status}
          onChange={e => edits.changeStatus(app, e.target.value as ApplicationStatus)}
          aria-disabled={status?.state === 'saving' || undefined}
          className="w-44 aria-disabled:opacity-55"
        >
          {Object.entries(STATUS_META).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
        </Select>
        {draft === undefined && (
          <Button id={`note-button-${app.id}`} variant="ghost" size="sm" onClick={() => edits.openNote(app)}>
            {app.notes ? 'Edit note' : 'Add a note'}{forRole}
          </Button>
        )}
        {status?.state === 'saving' && <span className="text-[13px] text-ink-3">Saving…</span>}
        {status?.state === 'saved' && <span className="text-[13px] font-semibold text-success-ink">Status saved</span>}
        {draft === undefined && note?.state === 'saved' && (
          <span className="text-[13px] font-semibold text-success-ink">Note saved</span>
        )}
      </div>
      {status?.state === 'error' && (
        <p role="alert" className="mt-2 text-[13px] font-medium text-danger-ink">Status not saved. {status.message}</p>
      )}

      {draft === undefined ? (
        app.notes && (
          <p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink-2">
            <span className="sr-only">Note: </span>{app.notes}
          </p>
        )
      ) : (
        <form
          id={`note-form-${app.id}`}
          className="mt-3"
          onSubmit={e => { e.preventDefault(); edits.saveNote(app); }}
        >
          <Field
            id={`note-${app.id}`}
            label={<>Note{forRole}</>}
            hint="Up to 2,000 characters."
            error={note?.state === 'error' ? `Note not saved. ${note.message}` : undefined}
          >
            <Textarea
              id={`note-${app.id}`}
              value={draft}
              maxLength={2000}
              readOnly={saving}
              onChange={e => edits.typeNote(app.id, e.target.value)}
              aria-describedby={`note-${app.id}-${note?.state === 'error' ? 'error' : 'hint'}`}
            />
          </Field>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="submit" size="sm" aria-disabled={saving || undefined}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => edits.cancelNote(app.id)} aria-disabled={saving || undefined}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

/** Segmented progress bar for the application steps (Applied → Decision). */
function StepTrack({ steps, className }: { steps: ApplicationStep[]; className?: string }) {
  const done = steps.filter(s => s.done).length;
  const current = [...steps].reverse().find(s => s.done)?.label;
  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex items-center gap-1" aria-hidden="true">
        {steps.map((step, i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-full', step.done ? 'bg-primary' : 'bg-surface-3')} />
        ))}
      </div>
      <p className="mt-1.5 truncate text-xs text-ink-3">
        Step {done} of {steps.length}{current ? `: ${current}` : ''}
      </p>
    </div>
  );
}

function ApplicationsSkeleton() {
  return (
    <MemberPage>
      <div role="status" aria-label="Loading your applications">
        <div className="flex items-end justify-between gap-4 pb-6">
          <div>
            <Skeleton className="h-8 w-56" />
            <Skeleton className="mt-3 h-4 w-40" />
          </div>
          <Skeleton className="h-11 w-36 rounded-md" />
        </div>
        <Skeleton className="mb-3 h-5 w-24" />
        <div className="space-y-2.5">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-[76px] rounded-lg" />)}
        </div>
      </div>
    </MemberPage>
  );
}

export default function ApplicationsPage() {
  return <ApplicationsContent />;
}
