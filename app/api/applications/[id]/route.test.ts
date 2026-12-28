// PATCH /api/applications/[id]: a member changes the status or note on their
// own application, and nothing else.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';

const ID = '33333333-3333-4333-8333-333333333333';
const APPLIED = '2026-12-01T09:00:00.000Z';

let signedIn: boolean;
let profile: Record<string, unknown>;
let stored: Record<string, unknown> | null;
let readError: object | undefined;
let writeError: object | undefined;
let writes: Array<{ payload: any; eq: Record<string, unknown> }>;

const answer = (ctx: QueryContext) => {
  if (ctx.table === 'profiles') return { data: profile };
  if (ctx.table === 'jobs') return { data: { title: 'Designer', company: 'Acme', logo: null } };
  // Row security and the filters: only the owner's row matches.
  const mine = stored && ctx.eq.id === ID && ctx.eq.user_id === 'ada' ? stored : null;
  if (ctx.payload) {
    writes.push({ payload: ctx.payload, eq: ctx.eq });
    if (writeError) return { error: writeError };
    return { data: mine && { ...mine, ...(ctx.payload as object) } };
  }
  return readError ? { error: readError } : { data: mine };
};
const client = () => Object.assign(makeSupabaseMock(answer), {
  auth: { getUser: async () => ({ data: { user: signedIn ? { id: 'ada' } : null }, error: null }) },
});
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => client(),
  createAdminSupabaseClient: () => client(),
}));
vi.mock('@/lib/log', () => ({ logInfo: () => {}, logWarn: () => {}, logError: () => {} }));

const { PATCH } = await import('./route');
const patch = async (body: unknown, id = ID) => {
  const res = await PATCH({ json: async () => body } as any, { params: Promise.resolve({ id }) });
  return { status: res.status, ...(await res.json()) };
};

beforeEach(() => {
  signedIn = true;
  profile = { plan: 'free', role: 'user', plan_expires_at: null, suspended: false };
  stored = {
    id: ID, job_id: 'job', job_title: 'Designer', status: 'applied', notes: null,
    applied_at: APPLIED, updated_at: APPLIED,
    steps: [
      { label: 'Applied', done: true, date: APPLIED },
      { label: 'Screening', done: false },
      { label: 'Interview', done: false },
      { label: 'Decision', done: false },
    ],
  };
  readError = undefined;
  writeError = undefined;
  writes = [];
});

describe('PATCH /api/applications/[id]', () => {
  it('refuses someone who is not signed in', async () => {
    signedIn = false;
    expect(await patch({ status: 'offer' })).toMatchObject({ status: 401, error: 'Unauthorized' });
    expect(writes).toHaveLength(0);
  });

  it('refuses an id that is not a uuid', async () => {
    expect(await patch({ status: 'offer' }, '12')).toMatchObject({ status: 400 });
    expect(writes).toHaveLength(0);
  });

  it.each([
    ['an unknown status', { status: 'hired' }],
    ['a note over 2,000 characters', { notes: 'a'.repeat(2001) }],
    ['a note that is not text', { notes: null }],
    ['another column', { status: 'offer', user_id: 'bob' }],
    ['no change at all', {}],
    ['no body', null],
  ])('refuses %s', async (_what, body) => {
    expect(await patch(body)).toMatchObject({ status: 400, error: expect.any(String) });
    expect(writes).toHaveLength(0);
  });

  it('says not found for someone else’s application', async () => {
    stored = null;
    expect(await patch({ status: 'interview' })).toMatchObject({ status: 404 });
    expect(await patch({ notes: 'mine now' })).toMatchObject({ status: 404 });
  });

  it('saves the status with its steps and writes only the caller’s row', async () => {
    const res = await patch({ status: 'interview' });
    expect(res.status).toBe(200);
    expect(res.application).toMatchObject({ id: ID, status: 'interview', company: 'Hidden Company' });
    expect(res.application.steps).toEqual([
      { label: 'Applied', done: true, date: APPLIED },
      { label: 'Screening', done: true },
      { label: 'Interview', done: true, date: expect.any(String) },
      { label: 'Decision', done: false },
    ]);
    expect(writes).toHaveLength(1);
    expect(Object.keys(writes[0].payload).sort()).toEqual(['status', 'steps']);
    expect(writes[0].eq).toEqual({ id: ID, user_id: 'ada' });
  });

  it('keeps the stages reached, and their dates, when an application closes', async () => {
    stored!.status = 'interview';
    stored!.steps = [
      { label: 'Applied', done: true, date: APPLIED },
      { label: 'Screening', done: true, date: '2026-12-05T09:00:00.000Z' },
      { label: 'Interview', done: true, date: '2026-12-09T09:00:00.000Z' },
      { label: 'Decision', done: false },
    ];
    const res = await patch({ status: 'rejected' });
    expect(res.application.steps).toEqual([
      ...(stored!.steps as object[]).slice(0, 3),
      { label: 'Decision', done: true, date: expect.any(String) },
    ]);
  });

  it('builds the steps for a row the mobile app saved without any', async () => {
    stored!.steps = [];
    const res = await patch({ status: 'screening' });
    expect(res.application.steps[0]).toEqual({ label: 'Applied', done: true, date: APPLIED });
    expect(res.application.steps.map((s: { done: boolean }) => s.done)).toEqual([true, true, false, false]);
  });

  it('trims a note, clears an empty one and leaves the status alone', async () => {
    expect((await patch({ notes: '  Call on Friday  ' })).application.notes).toBe('Call on Friday');
    expect((await patch({ notes: '   ' })).application.notes).toBe('');
    expect(writes.map(w => w.payload)).toEqual([{ notes: 'Call on Friday' }, { notes: null }]);
    // The limit is on the trimmed text.
    expect((await patch({ notes: ` ${'a'.repeat(2000)} ` })).status).toBe(200);
  });

  it('gives Pro members the employer’s name', async () => {
    profile = { plan: 'pro', role: 'user', plan_expires_at: '2099-01-01T00:00:00Z' };
    expect((await patch({ notes: 'x' })).application.company).toBe('Acme');
  });

  it('refuses a suspended account', async () => {
    profile.suspended = true;
    expect(await patch({ status: 'offer' })).toMatchObject({ status: 403 });
    expect(writes).toHaveLength(0);
  });

  it('answers 500 without the database’s message when a read or write fails', async () => {
    writeError = { message: 'permission denied for table applications' };
    const res = await patch({ status: 'offer' });
    expect(res.status).toBe(500);
    expect(res.error).not.toMatch(/permission/);
    readError = { message: 'timeout' };
    expect((await patch({ status: 'offer' })).status).toBe(500);
  });
});
