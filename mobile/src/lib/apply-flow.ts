// src/lib/apply-flow.ts — the steps of an apply: record it and hand the user to
// the employer. The calls are passed in, so the order is unit-tested.
import { applyTarget, type ApplyTarget } from './apply';

export interface ApplySteps {
  /** Link already in hand (demo rows, paid plans); null when it has to be asked for. */
  known: ApplyTarget | null;
  fetchChannel: () => Promise<{ applyUrl?: string; applyEmail?: string } | null>;
  /** Resolves false when the browser or mail app could not be opened. */
  open: (target: ApplyTarget) => Promise<boolean>;
  /** Resolves false when the application was not saved. */
  record: () => Promise<boolean>;
}

export type ApplyOutcome = 'opened' | 'not-opened' | 'not-saved';

/** Open the employer's page without recording anything. False when it can't. */
export async function openEmployerPage({ known, fetchChannel, open }: Omit<ApplySteps, 'record'>): Promise<boolean> {
  const target = known ?? applyTarget((await fetchChannel()) ?? {});
  return target ? open(target) : false;
}

export async function applyAndOpen(steps: ApplySteps): Promise<ApplyOutcome> {
  // Record first. The employer's link is only released for a tracked job, and
  // on iPhones open() ends when the browser closes, so closing the app on the
  // employer's page would lose the record.
  if (!(await steps.record())) return 'not-saved';
  return (await openEmployerPage(steps)) ? 'opened' : 'not-opened';
}
