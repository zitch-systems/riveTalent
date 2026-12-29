import { describe, expect, it, vi } from 'vitest';
import { AiError } from '@/lib/ai/provider';
import { AI_SHAPE, planHiringRows, readAiAnswer, runAiPass, runRulesPass } from './hiring-check';

vi.mock('@/lib/ai/provider', async () => {
  class AiError extends Error { constructor(message: string, readonly status?: number) { super(message); } }
  return { AiError, complete: vi.fn(), loadActiveAiConfig: vi.fn() };
});

/** A fake service client: records every call, answers from queues. */
function fakeDb(answers: Record<string, unknown[]>) {
  const calls: { name: string; args: any }[] = [];
  return {
    calls,
    rpc: vi.fn(async (name: string, args: any) => {
      calls.push({ name, args });
      const queue = answers[name] ?? [];
      const next = queue.length > 1 ? queue.shift() : queue[0];
      if (next instanceof Error) return { data: null, error: { message: next.message } };
      return { data: next ?? null, error: null };
    }),
  };
}

const row = (id: string, location: string | null, workplace_type = 'remote', mentions_support = false) =>
  ({ id, location, workplace_type, mentions_support });

describe('planHiringRows', () => {
  it('reads the location and asks the AI only where it can help', () => {
    const plan = planHiringRows([
      row('a', 'Remote, US'),
      row('b', 'Remote'),
      row('c', 'Lagos', 'onsite'),
      row('d', null, 'unknown'),
      row('e', 'Berlin', 'onsite', true),
    ]);
    expect(plan).toEqual([
      { id: 'a', location: 'Remote, US', scope: 'listed', countries: ['US'], label: 'United States', ai_needed: false },
      { id: 'b', location: 'Remote', scope: 'unknown', countries: [], label: null, ai_needed: true },
      { id: 'c', location: 'Lagos', scope: 'listed', countries: ['NG'], label: 'Nigeria', ai_needed: false },
      { id: 'd', location: null, scope: 'unknown', countries: [], label: null, ai_needed: false },
      { id: 'e', location: 'Berlin', scope: 'listed', countries: ['DE'], label: 'Germany', ai_needed: true },
    ]);
  });

  it('reads a place in the title, so the AI is not paid to find it', () => {
    const plan = planHiringRows([
      { ...row('a', 'Anywhere'), title: 'Marketing Manager (remote US)' },
      { ...row('b', 'Remote'), title: 'Senior Accountant (Remote - Canada)' },
      { ...row('c', 'Remote'), title: 'Senior Accountant' },
    ]);
    expect(plan).toEqual([
      { id: 'a', location: 'Anywhere', scope: 'listed', countries: ['US'], label: 'United States', ai_needed: false },
      { id: 'b', location: 'Remote', scope: 'listed', countries: ['CA'], label: 'Canada', ai_needed: false },
      { id: 'c', location: 'Remote', scope: 'unknown', countries: [], label: null, ai_needed: true },
    ]);
  });

  it('works the same as before while the database still sends no title', () => {
    const [a] = planHiringRows([row('a', 'Anywhere')]);
    expect(a).toMatchObject({ scope: 'worldwide', label: 'Worldwide' });
  });
});

describe('runRulesPass', () => {
  it('reads batches until the backlog is empty and writes them in chunks', async () => {
    const first = Array.from({ length: 4 }, (_, i) => row(`j${i}`, 'Worldwide'));
    const db = fakeDb({ jobs_hiring_backlog: [first, [row('last', 'UK')], []], apply_job_hiring: [2] });
    const result = await runRulesPass(db, { batch: 4, writeChunk: 2, maxBatches: 5, budgetMs: 10_000 });

    const reads = db.calls.filter(c => c.name === 'jobs_hiring_backlog');
    const writes = db.calls.filter(c => c.name === 'apply_job_hiring');
    expect(reads.map(c => c.args)).toEqual([{ p_limit: 4 }, { p_limit: 4 }]);
    expect(writes.map(c => c.args.p_rows.length)).toEqual([2, 2, 1]);
    expect(writes[2].args.p_rows[0]).toMatchObject({ id: 'last', scope: 'listed', countries: ['GB'] });
    expect(result).toEqual({ read: 5, written: 6, done: true, error: null });
  });

  it('writes at most 100 rows at a time by default, so one write stays well under the database time limit', async () => {
    const rows = Array.from({ length: 250 }, (_, i) => row(`j${i}`, 'Worldwide'));
    const db = fakeDb({ jobs_hiring_backlog: [rows, []], apply_job_hiring: [100] });
    await runRulesPass(db, { batch: 1000, maxBatches: 1, budgetMs: 10_000 });

    const writes = db.calls.filter(c => c.name === 'apply_job_hiring');
    expect(writes.map(c => c.args.p_rows.length)).toEqual([100, 100, 50]);
  });

  it('stops at the batch limit and says the backlog is not done', async () => {
    const full = Array.from({ length: 2 }, (_, i) => row(`j${i}`, 'Remote'));
    const db = fakeDb({ jobs_hiring_backlog: [full], apply_job_hiring: [2] });
    const result = await runRulesPass(db, { batch: 2, writeChunk: 500, maxBatches: 3, budgetMs: 10_000 });
    expect(db.calls.filter(c => c.name === 'jobs_hiring_backlog')).toHaveLength(3);
    expect(result).toMatchObject({ read: 6, done: false, error: null });
  });

  it('stops when nothing could be written, so a stuck row cannot loop', async () => {
    const db = fakeDb({ jobs_hiring_backlog: [[row('x', 'Remote')]], apply_job_hiring: [0] });
    const result = await runRulesPass(db, { batch: 1, writeChunk: 500, maxBatches: 5, budgetMs: 10_000 });
    expect(db.calls.filter(c => c.name === 'jobs_hiring_backlog')).toHaveLength(1);
    expect(result.done).toBe(false);
  });

  it('reports a database error instead of pretending it finished', async () => {
    const db = fakeDb({ jobs_hiring_backlog: [new Error('function jobs_hiring_backlog does not exist')] });
    const result = await runRulesPass(db, { batch: 10, writeChunk: 5, maxBatches: 2, budgetMs: 10_000 });
    expect(result).toEqual({ read: 0, written: 0, done: false, error: 'function jobs_hiring_backlog does not exist' });
  });
});

describe('readAiAnswer', () => {
  const jobs = [
    { id: 'a', desc_md5: 'm1', hiring_scope: 'unknown' },
    { id: 'b', desc_md5: 'm2', hiring_scope: 'unknown' },
    { id: 'c', desc_md5: 'm3', hiring_scope: 'listed' },
  ];

  it('turns the answer into rows the database accepts', () => {
    const text = JSON.stringify({ jobs: [
      { job: 1, hires_from: 'worldwide', countries: [], regions: [], relocation: false, visa: true },
      { job: 2, hires_from: 'countries', countries: ['ng', 'KE', 'XX'], regions: ['West Africa', 'Narnia'], relocation: true, visa: false },
      { job: 3, hires_from: 'not_stated', countries: [], regions: [], relocation: false, visa: false },
    ] });
    const rows = readAiAnswer(text, jobs);
    expect(rows[0]).toEqual({ id: 'a', desc_md5: 'm1', scope: 'worldwide', countries: [], label: 'Worldwide', relocation: false, visa: true });
    expect(rows[1]).toMatchObject({ id: 'b', desc_md5: 'm2', scope: 'listed', relocation: true, visa: false, label: 'West Africa and Kenya' });
    expect(rows[1].countries).toContain('NG');
    expect(rows[1].countries).toContain('GH');
    expect(rows[1].countries).toContain('KE');
    expect(rows[1].countries).not.toContain('XX');
    expect(rows[2]).toEqual({ id: 'c', desc_md5: 'm3', scope: 'unknown', countries: [], label: null, relocation: false, visa: false });
  });

  it('treats a missing or broken entry as "not stated" with no offers', () => {
    const rows = readAiAnswer(JSON.stringify({ jobs: [{ job: 2, hires_from: 'countries', countries: [], regions: [] }] }), jobs);
    expect(rows.map(r => [r.id, r.scope, r.relocation, r.visa])).toEqual([
      ['a', 'unknown', false, false],
      ['b', 'unknown', false, false],
      ['c', 'unknown', false, false],
    ]);
  });

  it('throws when the text is not JSON, so nothing is saved', () => {
    expect(() => readAiAnswer('Sorry, I cannot help', jobs)).toThrow();
  });

  it('asks for exactly the fields it reads', () => {
    const item = (AI_SHAPE as any).properties.jobs.items;
    expect(item.required).toEqual(['job', 'hires_from', 'countries', 'regions', 'relocation', 'visa']);
    expect(item.properties.hires_from.enum).toEqual(['worldwide', 'countries', 'not_stated']);
  });
});

describe('runAiPass', () => {
  const queue = Array.from({ length: 3 }, (_, i) => ({
    id: `q${i}`, title: 'Engineer', location: 'Remote', workplace_type: 'remote', hiring_scope: 'unknown',
    description: `Ad ${i}. We hire anywhere.`, desc_md5: `m${i}`,
  }));
  const answer = (n: number) => JSON.stringify({ jobs: Array.from({ length: n }, (_, i) => (
    { job: i + 1, hires_from: 'worldwide', countries: [], regions: [], relocation: false, visa: false })) });

  it('does nothing without an AI provider', async () => {
    const db = fakeDb({});
    const result = await runAiPass(db, { config: null, complete: vi.fn(), limit: 10, perCall: 2, budgetMs: 10_000 });
    expect(result).toEqual({ checked: 0, skipped: 'no-provider', error: null });
    expect(db.calls).toHaveLength(0);
  });

  it('uses the small Claude model, sends the shape and saves each group', async () => {
    const db = fakeDb({ jobs_ai_queue: [queue], apply_job_ai_checks: [2, 1] });
    const complete = vi.fn().mockResolvedValueOnce(answer(2)).mockResolvedValueOnce(answer(1));
    const result = await runAiPass(db, {
      config: { providerId: 'claude', apiKey: 'k', model: 'claude-sonnet-5-6' }, complete, limit: 10, perCall: 2, budgetMs: 10_000,
    });
    expect(complete).toHaveBeenCalledTimes(2);
    const first = complete.mock.calls[0][0];
    expect(first.config.model).toBe('claude-haiku-5-5');
    expect(first.shape).toBe(AI_SHAPE);
    expect(first.prompt).toContain('Job 1');
    expect(first.prompt).toContain('Ad 0.');
    expect(first.prompt).not.toContain('Ad 2.');
    const saved = db.calls.filter(c => c.name === 'apply_job_ai_checks').map(c => c.args.p_rows.map((r: any) => r.id));
    expect(saved).toEqual([['q0', 'q1'], ['q2']]);
    expect(result).toEqual({ checked: 3, skipped: null, error: null });
  });

  it('keeps the admin model and sends no shape for other providers', async () => {
    const db = fakeDb({ jobs_ai_queue: [queue.slice(0, 1)], apply_job_ai_checks: [1] });
    const complete = vi.fn().mockResolvedValue(answer(1));
    await runAiPass(db, { config: { providerId: 'openai', apiKey: 'k', model: 'gpt-4o-mini' }, complete, limit: 10, perCall: 8, budgetMs: 10_000 });
    expect(complete.mock.calls[0][0].config.model).toBe('gpt-4o-mini');
    expect(complete.mock.calls[0][0].shape).toBeUndefined();
  });

  it('marks a group it cannot read as checked, so a bad ad is not paid for every run', async () => {
    const db = fakeDb({ jobs_ai_queue: [queue.slice(0, 2)], apply_job_ai_checks: [2] });
    const complete = vi.fn().mockRejectedValue(new AiError('Claude stopped early: refusal'));
    const result = await runAiPass(db, { config: { providerId: 'claude', apiKey: 'k', model: 'm' }, complete, limit: 10, perCall: 8, budgetMs: 10_000 });
    const rows = db.calls.find(c => c.name === 'apply_job_ai_checks')!.args.p_rows;
    expect(rows.map((r: any) => [r.id, r.scope, r.visa])).toEqual([['q0', 'unknown', false], ['q1', 'unknown', false]]);
    expect(result.checked).toBe(2);
  });

  it('stops on an error from the AI service and leaves the jobs for the next run', async () => {
    for (const status of [429, 500, 401]) {
      const db = fakeDb({ jobs_ai_queue: [queue] });
      const complete = vi.fn().mockRejectedValue(new AiError(`Anthropic API returned ${status}.`, status));
      const result = await runAiPass(db, { config: { providerId: 'claude', apiKey: 'k', model: 'm' }, complete, limit: 10, perCall: 2, budgetMs: 10_000 });
      expect(db.calls.some(c => c.name === 'apply_job_ai_checks')).toBe(false);
      expect(result.error).toContain(String(status));
    }
  });

  it('asks again one ad at a time when a group gets no answer, so one bad ad does not write off the rest', async () => {
    const db = fakeDb({ jobs_ai_queue: [queue.slice(0, 2)], apply_job_ai_checks: [2] });
    const complete = vi.fn()
      .mockRejectedValueOnce(new AiError('Claude stopped early: refusal'))
      .mockResolvedValueOnce(answer(1))
      .mockRejectedValueOnce(new AiError('Claude stopped early: refusal'));
    const result = await runAiPass(db, { config: { providerId: 'claude', apiKey: 'k', model: 'm' }, complete, limit: 10, perCall: 8, budgetMs: 10_000 });
    expect(complete).toHaveBeenCalledTimes(3);
    expect(complete.mock.calls[1][0].prompt).toContain('Ad 0.');
    const rows = db.calls.find(c => c.name === 'apply_job_ai_checks')!.args.p_rows;
    expect(rows.map((r: any) => [r.id, r.scope])).toEqual([['q0', 'worldwide'], ['q1', 'unknown']]);
    expect(result.checked).toBe(2);
  });

  it('leaves room for the model to think before it answers', async () => {
    const db = fakeDb({ jobs_ai_queue: [queue], apply_job_ai_checks: [3] });
    const complete = vi.fn().mockResolvedValue(answer(3));
    await runAiPass(db, { config: { providerId: 'claude', apiKey: 'k', model: 'm' }, complete, limit: 10, perCall: 8, budgetMs: 10_000 });
    expect(complete.mock.calls[0][0].maxTokens).toBeGreaterThanOrEqual(2000);
  });

  it('stops on a network or provider outage and leaves the jobs for the next run', async () => {
    const db = fakeDb({ jobs_ai_queue: [queue] });
    const complete = vi.fn().mockRejectedValue(new Error('Anthropic 529 overloaded'));
    const result = await runAiPass(db, { config: { providerId: 'claude', apiKey: 'k', model: 'm' }, complete, limit: 10, perCall: 2, budgetMs: 10_000 });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(db.calls.some(c => c.name === 'apply_job_ai_checks')).toBe(false);
    expect(result).toEqual({ checked: 0, skipped: null, error: 'Anthropic 529 overloaded' });
  });
});
