// lib/rive/request.ts — the door every Rive AI route goes through.
//
// In this order: signed in, email confirmed, not suspended, an AI switched on,
// a usable request, and only then a turn from the daily limit. A turn whose
// work failed is given back.
import { NextResponse, type NextRequest } from 'next/server';
import { authenticateRequest } from '@/lib/auth/request-auth';
import { resolvePlan } from '@/lib/auth/plan';
import { isHardcodedAdmin } from '@/lib/admin-emails';
import { canSeeCompanyName, canSeePaidFields } from '@/lib/auth/requester-plan';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { loadActiveAiConfig, type AiConfig } from '@/lib/ai/provider';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { scrubCompanyIdentity } from '@/lib/jobs/company-mask';
import { normalizeJobDescription, plainLine } from '@/lib/job-description';
import { getIP, rateLimit } from '@/lib/rate-limit';
import { sharedRateLimit } from '@/lib/rate-limit-shared';
import { logError, logWarn } from '@/lib/log';
import { RIVE_LIMITS, type RiveJobInput, type RiveTool } from './types';
import type { RiveJob } from './write';

const DAY = 24 * 60 * 60 * 1000;
/** Phones in Nigeria share addresses, so this is far above one person's use. */
const PER_NETWORK = 200;

/** Tells the member what to do about it. */
export class RiveError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export type RiveContext = {
  userId: string; config: AiConfig; seePaid: boolean; seeCompany: boolean;
  /** Gives the turn back when nothing had to be done. */
  refund: () => Promise<void>;
};

const NAMES: Record<RiveTool, [one: string, many: string]> = {
  read: ['CV upload', 'CV uploads'], match: ['job match', 'job matches'], rebuild: ['CV rebuild', 'CV rebuilds'],
  cover: ['cover letter', 'cover letters'], interview: ['mock interview', 'mock interviews'],
};

const refuse = (error: string, status: number, more = {}) => NextResponse.json({ error, ...more }, { status });

export function riveRoute<T>(tool: RiveTool, steps: {
  /** Reads and checks the request. Throws a RiveError when it is no use. */
  read: (req: NextRequest, context: RiveContext) => Promise<T>;
  run: (input: T, context: RiveContext) => Promise<object>;
  /** The later steps of one use, such as the answers of an interview. They
   *  have a limit of their own, this many times the tool's. */
  isLaterStep?: (input: T) => boolean;
  stepsPerUse?: number;
}) {
  return async function POST(req: NextRequest) {
    let refund = async () => {};
    try {
      const auth = await authenticateRequest(req);
      if (!auth.ok) return refuse('Log in to use Rive AI.', 401);
      const { user, supabase } = auth;
      if (!user.email_confirmed_at) return refuse('Confirm your email address first. Check your inbox for the link we sent you.', 403);
      const { data: member } = await supabase.from('profiles').select('plan, role, plan_expires_at, suspended').eq('id', user.id).maybeSingle();
      if (member?.suspended === true) return refuse('Your account is suspended. Contact support for help.', 403);
      const plan = isHardcodedAdmin(user.email) ? 'admin' as const
        : resolvePlan({ role: member?.role, dbPlan: member?.plan, planExpiresAt: member?.plan_expires_at });
      const paid = plan !== 'free';

      const config = await loadActiveAiConfig();
      if (!config) {
        logError({ event: 'rive.no_provider', tool });
        return refuse('Rive AI is switched off at the moment. Please try again later.', 503);
      }
      const context = { userId: user.id, config, seePaid: canSeePaidFields(plan), seeCompany: canSeeCompanyName(plan), refund: () => refund() };
      const input = await steps.read(req, context);

      const network = rateLimit(`ai:rive:ip:${getIP(req)}`, PER_NETWORK, DAY);
      if (!network.success) {
        logWarn({ event: 'rive.ip_cap_hit', ip: getIP(req) });
        return refuse('Too many requests from this network today. Please try again tomorrow.', 429, { retryAt: new Date(network.resetAt).toISOString() });
      }
      const later = steps.isLaterStep?.(input) === true;
      const limit = RIVE_LIMITS[tool][paid ? 'paid' : 'free'];
      const turn = await sharedRateLimit(`ai:${tool}${later ? '-step' : ''}:${user.id}`, later ? limit * (steps.stepsPerUse ?? 1) : limit, DAY);
      if (!turn.success) {
        const [one, many] = NAMES[tool];
        return refuse(paid
          ? `That was today’s last ${one}: your plan includes ${limit} a day. Try again tomorrow.`
          : `You have used today’s free ${limit === 1 ? one : many}. Come back tomorrow, or get ${RIVE_LIMITS[tool].paid} a day with a Day Pass or Pro.`,
        429, { retryAt: new Date(turn.resetAt).toISOString(), upgrade: !paid });
      }
      refund = turn.refund;
      return NextResponse.json(await steps.run(input, context));
    } catch (err: any) {
      if (err instanceof RiveError) return refuse(err.message, err.status);
      await refund().catch(() => {});
      logError({ event: `rive.${tool}.failed`, error: err?.message ?? String(err) });
      return refuse('Rive AI could not finish this. It did not count towards your daily limit, so please try again.', 502);
    }
  };
}

export async function jsonBody(req: NextRequest): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  if (typeof body !== 'object' || body === null) throw new RiveError('That request was not complete. Please try again.');
  return body;
}

/** The job as this member may see it. `evenClosed`: for work that began while
 *  it was open. */
export async function loadJob(input: RiveJobInput, { seeCompany }: RiveContext, evenClosed = false): Promise<RiveJob> {
  if (!('id' in input)) return { ...input, location: '' };
  const found = createAdminSupabaseClient().from('jobs').select('title, company, location, description').eq('id', input.id).or(NOT_FLAGGED);
  const { data: job, error } = await (evenClosed ? found : found.eq('is_active', true).or(notExpired())).maybeSingle();
  if (error) throw new Error(error.message);
  if (!job) throw new RiveError('This job is no longer open. Pick another one.', 404);
  const show = (text: string) => seeCompany ? text : scrubCompanyIdentity(text, job.company);
  return {
    title: show(plainLine(job.title ?? '')), company: seeCompany ? job.company ?? '' : '', location: job.location ?? '',
    description: show(normalizeJobDescription(job.description ?? '')).slice(0, 8_000),
  };
}
