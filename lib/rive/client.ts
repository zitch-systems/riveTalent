// lib/rive/client.ts — how the pages ask Rive AI for something.
import { MIN_JOB_TEXT, type RiveJobInput } from './types';

/** The job a member works towards: none, one on the site, or an ad they pasted. */
export type JobChoice =
  | { from: 'none' }
  | { from: 'site'; id: string; title: string }
  | { from: 'text'; title: string; company: string; description: string };

/** What the server needs to know about it. Null when there is no (complete) job. */
export function jobInput(choice: JobChoice): RiveJobInput | null {
  if (choice.from === 'site') return { id: choice.id };
  if (choice.from === 'none') return null;
  const job = { title: choice.title.trim(), company: choice.company.trim(), description: choice.description.trim() };
  return job.title.length >= 2 && job.description.length >= MIN_JOB_TEXT ? job : null;
}

/** Why Rive AI could not help, in words for the member. */
export class RiveProblem extends Error {
  constructor(message: string, readonly retryAt = '', readonly upgrade = false, readonly signedOut = false) { super(message); }
}

type Tool = 'read-cv' | 'match' | 'rebuild-cv' | 'cover-letter' | 'mock-interview';

export async function askRive<T>(tool: Tool, body: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/ai/${tool}`, {
      method: 'POST',
      ...(body instanceof FormData ? { body } : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
    });
  } catch {
    throw new RiveProblem('No answer came back. Check your internet connection and try again.');
  }
  // A gateway in between answers with a web page, not JSON.
  const answer = await r.json().catch(() => null);
  if (r.ok && answer) return answer as T;
  const ours = typeof answer?.error === 'string' ? answer.error : '';
  throw new RiveProblem(
    ours || (r.status === 413 ? 'This file is too big. Use one under 4 MB.'
      : r.status === 504 ? 'This took too long. Try again in a minute.'
      : 'Rive AI did not answer. Try again in a minute.'),
    typeof answer?.retryAt === 'string' ? answer.retryAt : '', answer?.upgrade === true, r.status === 401,
  );
}

/** "in 20 minutes", "in 5 hours", or nothing for a date that makes no sense. */
export function whenAgain(retryAt: string, now = new Date()): string {
  const minutes = Math.ceil((Date.parse(retryAt) - now.getTime()) / 60_000);
  if (!Number.isFinite(minutes) || minutes <= 0) return '';
  if (minutes < 60) return `in ${minutes} minute${minutes === 1 ? '' : 's'}`;
  const hours = Math.ceil(minutes / 60);
  return `in ${hours} hour${hours === 1 ? '' : 's'}`;
}
