// What the Apply button is told when an application is refused. The page opens
// the plans dialog for the two plan codes and shows the message for the rest.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';

const JOB = '22222222-2222-4222-8222-222222222222';
const now = new Date().toISOString();
const later = '2099-01-01T00:00:00Z';
const user = { id: 'ada', email: 'ada@example.com', email_confirmed_at: now, created_at: now };

let profile: object;
let job: { data?: unknown; error?: unknown };
let existing: object | null;
let used: number;
let insertError: object | undefined;

const answer = (ctx: QueryContext) => {
  if (ctx.table === 'profiles') return { data: profile };
  if (ctx.table === 'jobs') return job;
  if (ctx.table === 'subscriptions') return { data: { status: 'active', current_period_start: now, current_period_end: later } };
  if (ctx.table !== 'applications') return {};
  if (ctx.payload) return insertError ? { error: insertError } : { data: { id: 'new', job_id: JOB } };
  return { data: existing, count: used };
};
const client = () => Object.assign(makeSupabaseMock(answer), { auth: { getUser: async () => ({ data: { user }, error: null }) } });
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => client(),
  createAdminSupabaseClient: () => client(),
}));
vi.mock('@/lib/auth/profile-completion-persist', () => ({ recomputeAndPersistProfileCompletion: async () => {} }));
vi.mock('@vercel/functions', () => ({ waitUntil: () => {} }));
vi.mock('@/lib/log', () => ({ logInfo: () => {}, logWarn: () => {}, logError: () => {} }));

const { POST } = await import('./route');
const apply = async () => {
  const res = await POST({ json: async () => ({ jobId: JOB }) } as any);
  return { status: res.status, ...(await res.json()) };
};

beforeEach(() => {
  profile = { plan: 'pro', role: 'user', plan_expires_at: later, created_at: now };
  job = { data: { id: JOB, title: 'Designer', company: 'Acme', apply_url: 'https://jobs.example.com/1', is_active: true, flagged: false } };
  existing = null;
  used = 0;
  insertError = undefined;
});

describe('refused applications', () => {
  it('asks for a plan when a paid plan has ended or the free trial is used up', async () => {
    profile = { plan: 'pro', role: 'user', plan_expires_at: '2020-01-01T00:00:00Z', created_at: now };
    expect(await apply()).toMatchObject({ status: 403, code: 'plan_required' });
    profile = { plan: 'free', role: 'user', plan_expires_at: null, created_at: now };
    used = 3;
    expect(await apply()).toMatchObject({ status: 403, code: 'plan_required' });
  });

  it('offers Pro, not another Day Pass, at the Day Pass limit', async () => {
    profile = { plan: 'daily', role: 'user', plan_expires_at: later, created_at: now };
    used = 10;
    expect(await apply()).toMatchObject({ status: 403, code: 'day_pass_limit' });
    // Two applications at once can both pass the count; the database then stops one.
    used = 9;
    insertError = { code: '23514', message: 'day_pass_limit_reached' };
    expect(await apply()).toMatchObject({ status: 403, code: 'day_pass_limit' });
  });

  it('says a second application was already sent', async () => {
    existing = { id: 'old' };
    expect(await apply()).toMatchObject({ status: 409, code: 'already_applied' });
  });

  it('tells a closed job apart from a database that didn’t answer', async () => {
    job = { data: null };
    expect(await apply()).toMatchObject({ status: 404, error: expect.stringMatching(/closed/) });
    job = { error: { message: 'timeout' } };
    expect(await apply()).toMatchObject({ status: 500 });
  });
});
