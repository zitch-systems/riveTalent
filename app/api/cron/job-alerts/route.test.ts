import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';

const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();

let alerts: any[];
let jobs: any[];
let failing: string | null;
let refused: Set<string>;
let inbox: Array<{ to: string; subject: string; html: string }>;
let searches: QueryContext[];
let marked: Array<{ ids: string[]; at: string }>;
let onSearch: () => void;
let alertOrder: unknown[];

vi.mock('@/lib/cron-auth', () => ({ requireCronSecret: () => ({ ok: true }) }));
vi.mock('@/lib/log', () => ({ logError: () => {}, logWarn: () => {} }));
vi.mock('@/lib/email/unsubscribe', () => ({ unsubscribeHeaders: () => ({}), unsubscribeUrl: () => 'https://x.test/unsubscribe' }));
vi.mock('@/lib/email/send', () => ({
  sendEmails: async (list: typeof inbox) => { inbox.push(...list); return list.map(m => !refused.has(m.to)); },
}));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => makeSupabaseMock((ctx) => {
    const arg = (step: string) => ctx.args[ctx.steps.indexOf(step)] as any[];
    if (failing === ctx.table) return { error: { message: 'read failed' } };
    if (ctx.steps.includes('update')) { marked.push({ ids: arg('in')[1], at: (ctx.payload as any).last_sent_at }); return {}; }
    if (ctx.table === 'job_alerts') {
      alertOrder = ctx.args.filter((_, i) => ctx.steps[i] === 'order');
      return { data: alerts.slice(arg('range')[0], arg('range')[1] + 1) };
    }
    searches.push(ctx);
    onSearch();
    return { data: jobs };
  }),
}));

const { GET } = await import('./route');
const run = async () => {
  const response = await GET({} as any);
  return { status: response.status, ...(await response.json()) };
};
const alert = (id: string, extra: Record<string, unknown> = {}, profile: Record<string, unknown> = {}) => ({
  id, user_id: `user-${id}`, category: 'all', keywords: '', last_sent_at: ago(24), ...extra,
  profiles: { name: 'Ada', email: `${id}@example.test`, plan: 'pro', ...profile },
});

beforeEach(() => {
  alerts = [];
  jobs = [{ id: 'job-1', title: 'Engineer', company: 'Example', location: 'Lagos' }];
  failing = null;
  refused = new Set();
  inbox = [];
  searches = [];
  marked = [];
  onSearch = () => {};
});

describe('who gets an email', () => {
  it('sends to Pro members only, and to nobody who turned it off or cannot be reached', async () => {
    alerts = [
      alert('pro'),
      alert('free', {}, { plan: 'free' }),
      alert('day', {}, { plan: 'daily', plan_expires_at: ago(-10) }),
      alert('ended', {}, { plan_expires_at: ago(48) }),
      alert('off', {}, { email_prefs: { job_alerts: false } }),
      alert('suspended', {}, { suspended: true }),
      alert('bounced', {}, { email_bounced_at: ago(5) }),
      alert('complained', {}, { email_complained_at: ago(5) }),
    ];
    expect(await run()).toMatchObject({ status: 200, members: { sent: 1, not_pro: 3, opted_out: 4 } });
    expect(inbox.map(m => m.to)).toEqual(['pro@example.test']);
  });

  it('does not email anyone twice in a day', async () => {
    alerts = [alert('never', { last_sent_at: null }), alert('yesterday'), alert('today', { last_sent_at: ago(1) })];
    expect(await run()).toMatchObject({ members: { sent: 2, already_sent: 1 } });
  });

  it('stays quiet when nothing matches', async () => {
    alerts = [alert('a')];
    jobs = [];
    expect(await run()).toMatchObject({ status: 200, members: { sent: 0, nothing_new: 1 } });
    expect(inbox).toEqual([]);
    expect(marked).toEqual([]);
  });

  it('reads every alert when there are more than 1,000', async () => {
    const last_sent_at = ago(24);
    alerts = Array.from({ length: 1500 }, (_, i) => alert(`a${i}`, { user_id: `u${i}`, last_sent_at }));
    expect(await run()).toMatchObject({ members: { sent: 1500 } });
    // Everyone asked for the same thing, so it was looked up once.
    expect(searches).toHaveLength(1);
    expect(marked.map(m => m.ids.length)).toEqual(Array(15).fill(100));
  });
});

describe('what is in it', () => {
  it('puts all of a member’s alerts in one email, and each job once', async () => {
    alerts = [
      alert('a', { user_id: 'ada', category: 'engineering' }),
      alert('b', { user_id: 'ada', category: 'design', keywords: 'figma' }),
    ];
    jobs = [];
    const results = [
      [{ id: 'x', title: 'Shared', company: 'Example', location: 'Lagos' }],
      [{ id: 'x', title: 'Shared', company: 'Example', location: 'Lagos' }, { id: 'y', title: 'Designer', company: 'Example', location: 'Lagos' }],
    ];
    onSearch = () => { jobs = results.shift()!; };
    expect(await run()).toMatchObject({ members: { sent: 1 } });
    expect(inbox).toHaveLength(1);
    expect(inbox[0].subject).toBe('Shared + 1 more remote job');
    expect(inbox[0].html.match(/\/jobs\/x"/g)).toHaveLength(1);
    expect(marked[0].ids).toEqual(['a', 'b']);
  });

  it('starts where the last email stopped, but no more than three days back', async () => {
    alerts = [alert('a', { last_sent_at: ago(30) }), alert('b', { last_sent_at: ago(500) }), alert('c', { last_sent_at: null })];
    const from = Date.now();
    await run();
    const since = searches.map(q => q.args.filter((_, i) => q.steps[i] === 'gte').find(([c]) => c === 'created_at')![1] as string);
    expect(since[0]).toBe(alerts[0].last_sent_at);
    expect(since).toHaveLength(2);
    expect(Math.abs(from - 72 * HOUR - Date.parse(since[1]))).toBeLessThan(5000);
  });

  it('keeps one email short enough for mail apps', async () => {
    alerts = Array.from({ length: 9 }, (_, i) => alert(`a${i}`, { user_id: 'ada', keywords: `word${i}` }));
    let n = 0;
    onSearch = () => { jobs = Array.from({ length: 10 }, () => ({ id: `job-${n}`, title: `Role ${n++}`, company: 'Example', location: 'Lagos' })); };
    await run();
    expect(inbox[0].subject).toBe('Role 0 + 39 more remote jobs');
    // The other five wait for tomorrow.
    expect(marked[0].ids).toEqual(['a0', 'a1', 'a2', 'a3']);
  });
});

describe('failures', () => {
  it('fails the run when the alerts cannot be read', async () => {
    failing = 'job_alerts';
    expect((await run()).status).toBe(500);
  });

  it('fails the run when the jobs cannot be read', async () => {
    alerts = [alert('a')];
    failing = 'jobs';
    expect(await run()).toMatchObject({ status: 500, members: { sent: 0, failed: 1 } });
    expect(inbox).toEqual([]);
  });

  it('a refused email is not counted or marked as sent', async () => {
    alerts = [alert('a'), alert('b')];
    refused = new Set(['a@example.test']);
    expect(await run()).toMatchObject({ status: 500, members: { sent: 1, failed: 1 } });
    expect(marked[0].ids).toEqual(['b']);
  });

  it('stops searching in time to send what it has, and says who is left', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      alerts = [alert('a', { keywords: 'one' }), alert('b', { keywords: 'two' }), alert('c', { keywords: 'three' })];
      onSearch = () => vi.setSystemTime(Date.now() + 90_000);
      expect(await run()).toMatchObject({ status: 500, members: { sent: 1, deferred: 2 } });
    } finally {
      vi.useRealTimers();
    }
  });

  it('takes whoever has waited longest first', async () => {
    await run();
    expect(alertOrder[0]).toEqual(['last_sent_at', { ascending: true, nullsFirst: true }]);
  });
});
