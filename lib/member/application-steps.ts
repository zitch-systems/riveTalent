// lib/member/application-steps.ts — the progress bar stored with an application.
import type { ApplicationStatus, ApplicationStep } from '@/lib/types';

const LABELS = ['Applied', 'Screening', 'Interview', 'Decision'];
// The step each status names. Rejected and withdrawn don't say how far it got.
const STEP: Partial<Record<ApplicationStatus, number>> = { applied: 0, screening: 1, interview: 2, offer: 3 };

/**
 * The steps for `status`. `from` is the status before; a step that was already
 * done keeps its date. The mobile app changes the status without the steps, so
 * a page passes the same status twice to draw what the status says.
 */
export function applicationSteps(
  status: ApplicationStatus,
  previous: ApplicationStep[] | null | undefined,
  { from, appliedAt, now }: { from: ApplicationStatus; appliedAt?: string; now?: string },
): ApplicationStep[] {
  const before = Array.isArray(previous) ? previous : [];
  const was = (label: string) => before.find(step => step?.label === label && step.done);
  // A closed application keeps the stages it had reached.
  const reached = STEP[status]
    ?? Math.max(STEP[from] ?? 0, was('Screening') ? 1 : 0, was('Interview') ? 2 : 0);
  const named = STEP[status] ?? 3;

  return LABELS.map((label, i) => {
    const done = i === 3 ? status === 'offer' || status === 'rejected' : i <= reached;
    if (!done) return { label, done };
    const date = was(label)?.date
      ?? (i === 0 ? appliedAt : i === named && status !== from ? now : undefined);
    return date ? { label, done, date } : { label, done };
  });
}
