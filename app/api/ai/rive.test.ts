import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';
import { sampleProfile } from '@/lib/test/rive';

// Every test is a new member on a new network, so the real limits start fresh.
let seq = 0;
let user: any; let member: any; let openJob: any; let config: any; let closed = false;
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => {
    const client: any = makeSupabaseMock(() => ({ data: member }));
    client.auth.getUser = async () => ({ data: { user }, error: null });
    return client;
  },
  // No rpc: the shared limit falls back to memory.
  createAdminSupabaseClient: () => makeSupabaseMock(ctx => ({ data: ctx.table !== 'jobs' || (closed && ctx.eq.is_active) ? null : openJob })),
}));
vi.mock('@/lib/log', () => ({ logError: () => {}, logWarn: () => {}, logInfo: () => {} }));
vi.mock('@/lib/ai/provider', () => ({ loadActiveAiConfig: async () => config }));
const tools = {
  readProfile: vi.fn(), rebuildCv: vi.fn(), writeLetter: vi.fn(), interviewStep: vi.fn(), matchJobs: vi.fn(),
};
vi.mock('@/lib/rive/write', () => ({
  readProfile: (...a: any[]) => tools.readProfile(...a), rebuildCv: (...a: any[]) => tools.rebuildCv(...a),
  writeLetter: (...a: any[]) => tools.writeLetter(...a), interviewStep: (...a: any[]) => tools.interviewStep(...a),
}));
vi.mock('@/lib/rive/match', () => ({ matchJobs: (...a: any[]) => tools.matchJobs(...a) }));

const routes = {
  read: (await import('./read-cv/route')).POST, match: (await import('./match/route')).POST, rebuild: (await import('./rebuild-cv/route')).POST,
  letter: (await import('./cover-letter/route')).POST, interview: (await import('./mock-interview/route')).POST,
};
const post = async (route: keyof typeof routes, body: unknown) => {
  const form = body instanceof FormData;
  const res = await routes[route](new NextRequest('https://example.test/api', {
    method: 'POST', body: form ? body : JSON.stringify(body),
    headers: { 'x-real-ip': `10.0.0.${seq}`, ...(form ? {} : { 'content-type': 'application/json' }) },
  }));
  return { status: res.status, body: await res.json() };
};
const JOB = '12345678-1234-4234-8234-123456789abc';
const typed = { title: 'Support Agent', company: 'Acme', description: 'Answer customers.' };
const valid = {
  read: { text: 'Support agent. '.repeat(20) }, match: { profile: sampleProfile() }, rebuild: { profile: sampleProfile(), job: null },
  letter: { profile: sampleProfile(), job: typed, tone: 'Warm' }, interview: { profile: null, job: typed, turns: [] },
};

beforeEach(() => {
  seq += 1; closed = false;
  user = { id: `rive-${seq}`, email: 'member@example.test', email_confirmed_at: '2026-01-01T00:00:00Z' };
  member = { plan: 'free', role: 'user', plan_expires_at: null, suspended: false };
  openJob = { id: JOB, title: 'Support Lead', company: 'Acme', location: 'Worldwide', description: 'Join Acme. Apply at https://acme.example' };
  config = { providerId: 'claude', apiKey: 'k', model: 'm' };
  tools.readProfile.mockReset().mockResolvedValue(sampleProfile());
  tools.matchJobs.mockReset().mockResolvedValue([]);
  tools.rebuildCv.mockReset().mockResolvedValue({ headline: 'x' });
  tools.writeLetter.mockReset().mockResolvedValue({ subject: 's', text: 't' });
  tools.interviewStep.mockReset().mockResolvedValue({ feedback: null, next: { question: 'Why?', focus: 'Opening' }, report: null });
});

describe.each(Object.keys(valid) as (keyof typeof valid)[])('the %s tool', tool => {
  it('works for a signed-in member', async () => expect((await post(tool, valid[tool])).status).toBe(200));
  it('needs an account', async () => { user = null; expect((await post(tool, valid[tool])).status).toBe(401); });
  it('needs a confirmed email', async () => { user.email_confirmed_at = null; expect((await post(tool, valid[tool])).status).toBe(403); });
  it('is closed to a suspended member', async () => { member.suspended = true; expect((await post(tool, valid[tool])).status).toBe(403); });
  it('says when no AI is switched on', async () => { config = null; expect((await post(tool, valid[tool])).status).toBe(503); });
  it('refuses nonsense without using up a turn', async () => {
    for (let i = 0; i < 5; i += 1) expect((await post(tool, { x: 1 })).status).toBe(400);
    expect((await post(tool, valid[tool])).status).toBe(200);
  });
});

describe('daily limits', () => {
  it('lets a free member use a tool once a day, and says what comes next', async () => {
    expect((await post('letter', valid.letter)).status).toBe(200);
    const second = await post('letter', valid.letter);
    expect(second.status).toBe(429);
    expect(second.body.error).toMatch(/Day Pass|Pro/);
    // A date as text, the form lib/rive/client.ts reads.
    expect(second.body.retryAt).toMatch(/^\d{4}-\d\d-\d\dT.*Z$/);
    expect(Date.parse(second.body.retryAt)).toBeGreaterThan(Date.now());
    expect((await post('rebuild', valid.rebuild)).status).toBe(200);
  });
  it('lets a paying member go on', async () => {
    member.plan = 'pro'; member.plan_expires_at = '2099-01-01T00:00:00Z';
    for (let i = 0; i < 5; i += 1) expect((await post('letter', valid.letter)).status).toBe(200);
  });
  it('gives the turn back when the AI fails, and says nothing about why', async () => {
    tools.writeLetter.mockRejectedValueOnce(new Error('secret upstream detail'));
    const failed = await post('letter', valid.letter);
    expect(failed.status).toBe(502);
    expect(failed.body.error).not.toMatch(/secret/);
    expect((await post('letter', valid.letter)).status).toBe(200);
  });
  it('counts one interview as one use, whatever its length', async () => {
    const turn = { question: 'Tell me about yourself?', focus: 'Opening', answer: 'Hello there', feedback: null };
    const past = { ...turn, feedback: { score: 3, good: 'a', improve: 'b', example: 'c' } };
    expect((await post('interview', valid.interview)).status).toBe(200);
    for (let i = 0; i < 6; i += 1) {
      expect((await post('interview', { ...valid.interview, turns: [...Array(i).fill(past), turn] })).status).toBe(200);
    }
    expect((await post('interview', valid.interview)).status).toBe(429);
  });
});

describe('the job a tool works towards', () => {
  it('hides the employer from a free member', async () => {
    await post('letter', { ...valid.letter, job: { id: JOB } });
    expect(JSON.stringify(tools.writeLetter.mock.calls[0])).not.toMatch(/acme/i);
  });
  it('names it for Pro', async () => {
    member.plan = 'pro'; member.plan_expires_at = '2099-01-01T00:00:00Z';
    await post('letter', { ...valid.letter, job: { id: JOB } });
    expect(tools.writeLetter.mock.calls[0][1].company).toBe('Acme');
  });
  it('lets an interview go on when the job closes halfway', async () => {
    closed = true;
    const turn = { question: 'Tell me about yourself?', focus: 'Opening', answer: 'Hello there', feedback: null };
    expect((await post('interview', { ...valid.interview, job: { id: JOB } })).status).toBe(404);
    expect((await post('interview', { ...valid.interview, job: { id: JOB }, turns: [turn] })).status).toBe(200);
    expect(tools.interviewStep.mock.calls[0][1].title).toBe('Support Lead');
  });
  it('gives the turn back when there was no job to compare', async () => {
    tools.matchJobs.mockImplementationOnce(async (_profile: unknown, context: any) => { await context.refund(); return []; });
    expect((await post('match', valid.match)).status).toBe(200);
    expect((await post('match', valid.match)).status).toBe(200);
    expect((await post('match', valid.match)).status).toBe(429);
  });
  it('says when the job has closed, without using up a turn', async () => {
    openJob = null;
    expect((await post('letter', { ...valid.letter, job: { id: JOB } })).status).toBe(404);
    expect((await post('letter', valid.letter)).status).toBe(200);
  });
});

describe('reading a CV', () => {
  it('stops someone who sends one broken file after the other', async () => {
    const broken = () => { const form = new FormData(); form.append('file', new File(['not a CV'], 'cv.pdf')); return form; };
    const seen: number[] = [];
    for (let i = 0; i < 45; i += 1) seen.push((await post('read', broken())).status);
    expect(seen.slice(0, 20)).toEqual(Array(20).fill(400));
    expect(seen.at(-1)).toBe(429);
  });
  it('takes a file', async () => {
    const form = new FormData();
    form.append('file', new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'cv.jpg'));
    const res = await post('read', form);
    expect(res.status).toBe(200);
    expect(tools.readProfile.mock.calls[0][0].files).toHaveLength(1);
  });
  it('tells the member what is wrong with a file', async () => {
    const form = new FormData();
    form.append('file', new File(['hello'], 'cv.txt'));
    expect(await post('read', form)).toMatchObject({ status: 400, body: { error: expect.stringContaining('PDF') } });
  });
  it('says when the file is not a CV', async () => {
    tools.readProfile.mockResolvedValue(null);
    expect(await post('read', valid.read)).toMatchObject({ status: 422, body: { error: expect.stringContaining('CV') } });
  });
});

it('the interview must be answered in order', async () => {
  const open = { question: 'Tell me about yourself?', focus: 'a', answer: '', feedback: null };
  expect((await post('interview', { ...valid.interview, turns: [open] })).status).toBe(400);
});
