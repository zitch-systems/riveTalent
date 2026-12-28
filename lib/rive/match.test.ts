import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';
import { sampleProfile } from '@/lib/test/rive';

const db = vi.hoisted(() => ({ jobs: [] as any[], applied: [] as any[], queries: [] as any[] }));
const ai = vi.hoisted(() => ({ prompts: [] as string[], answer: (_prompt: string): any => ({ jobs: [] }) }));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => makeSupabaseMock((ctx: any) => {
    db.queries.push(ctx);
    return { data: ctx.table === 'applications' ? db.applied : db.jobs };
  }),
}));
vi.mock('@/lib/log', () => ({ logError: () => {}, logWarn: () => {}, logInfo: () => {} }));
vi.mock('@/lib/ai/json', () => ({ completeJson: async ({ prompt }: any) => { ai.prompts.push(prompt); return ai.answer(prompt); } }));
const { hiringLocation, matchJobs, shortlist } = await import('./match');

const job = (n: number, more = {}) => ({
  id: `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`, title: `Customer Support Specialist ${n}`, company: `Acme ${n}`,
  location: 'Worldwide', level: 'mid', type: 'full-time', category: 'other', skills: ['Zendesk'], currency: 'USD',
  description: `Answer customers in Zendesk at Acme ${n}. Apply at https://acme${n}.example/jobs`, posted_at: new Date().toISOString(), ...more,
});
/** Answers with a full score for every job it is shown. */
const topMarks = (prompt: string) => ({ jobs: [...prompt.matchAll(/<job n="(\d+)">/g)].map(([, n]) => ({ n: Number(n), skills: 40, experience: 30, field: 20, location: 10, why: ['ok'], gaps: [] })) });

beforeEach(() => { db.jobs = []; db.applied = []; db.queries = []; ai.prompts = []; ai.answer = topMarks; });

describe('hiringLocation, for someone in Nigeria', () => {
  it.each([
    ['Worldwide', 'stated'], ['Remote - Africa', 'stated'], ['Lagos, Nigeria', 'stated'], ['EMEA', 'stated'], ['Anywhere', 'stated'],
    ['US, Canada, Nigeria', 'stated'],
    ['Remote', 'unclear'], ['', 'unclear'], [null, 'unclear'],
    ['Anywhere in the US', 'closed'], ['Remote, United States', 'closed'], ['London', 'closed'], ['Nigerian Street, Ohio', 'closed'],
  ])('%s is %s', (location, open) => expect(hiringLocation(location, 'Nigeria')).toBe(open));
  it('does not take South Africa for all of Africa', () => {
    expect(hiringLocation('South Africa', 'Nigeria')).toBe('closed');
    expect(hiringLocation('Cape Town, South Africa', 'South Africa')).toBe('stated');
    expect(hiringLocation('Africa', 'Nigeria')).toBe('stated');
    expect(hiringLocation('South Africa or anywhere in Africa', 'Nigeria')).toBe('stated');
  });
  it('reads the title when the location only says remote', () => {
    const open = (title: string, location = 'Remote', country = 'Nigeria') => hiringLocation(location, country, title);
    expect(open('Support Specialist, US Tier 1')).toBe('closed');
    expect(open('Support Specialist, APAC Tier 1')).toBe('closed');
    expect(open('Support Specialist, EMEA')).toBe('stated');
    expect(open('Support Specialist (Nigeria)')).toBe('stated');
    expect(open('Come and support us in Sales')).toBe('unclear');
    expect(open('Support Specialist, US Tier 1', 'Remote', 'United States')).toBe('stated');
    // The ad says it hires anywhere, so a US client or market is fine; a US town is not.
    expect(open('US Tax Preparer', 'Worldwide')).toBe('stated');
    expect(open('Service Representative in Bakersfield, CA - Earn Competitive Pay', 'Anywhere')).toBe('closed');
    expect(open('Service Representative in Bakersfield, CA', 'Anywhere', 'United States')).toBe('stated');
  });
  it('knows other countries', () => {
    expect(hiringLocation('Remote, US', 'United States')).toBe('stated');
    expect(hiringLocation('Remote, UK', 'England')).toBe('stated');
    expect(hiringLocation('Remote - Malawi', 'Malawi')).toBe('stated');
  });
});

describe('shortlist', () => {
  it('puts the closest titles and skills first and leaves out places that do not hire there', () => {
    const jobs = [job(1, { title: 'Senior Welder', skills: [], description: 'Weld.' }), job(2), job(3, { location: 'Remote, US' })];
    expect(shortlist(jobs, sampleProfile()).map((j: any) => j.id)).toEqual([jobs[1].id, jobs[0].id]);
  });
  it('shows the same opening once and no employer more than three times', () => {
    const same = [job(1), job(2, { title: job(1).title, company: 'Acme 1' })];
    expect(shortlist(same, sampleProfile())).toHaveLength(1);
    expect(shortlist(Array.from({ length: 6 }, (_, i) => job(i, { company: 'One' })), sampleProfile())).toHaveLength(3);
  });
});

describe('matchJobs', () => {
  const match = (seeCompany = false) => matchJobs(sampleProfile(), { userId: 'u', seePaid: seeCompany, seeCompany, config: null as any });

  it('returns scored jobs, best first, and drops poor ones', async () => {
    db.jobs = [job(1), job(2), job(3)];
    ai.answer = () => ({ jobs: [
      { n: 1, skills: 20, experience: 20, field: 10, location: 5, why: ['a'], gaps: ['b'] },
      { n: 2, skills: 40, experience: 25, field: 20, location: 10, why: ['c'], gaps: [] },
      { n: 3, skills: 5, experience: 5, field: 5, location: 5, why: [], gaps: [] },
      { n: 99, skills: 40, experience: 30, field: 20, location: 10, why: [], gaps: [] },
    ] });
    expect((await match()).map(m => [m.score, m.why])).toEqual([[95, ['c']], [55, ['a']]]);
  });

  it('hides the employer from a free member, in the answer and from the AI', async () => {
    db.jobs = [job(1)];
    const [free] = await match(false);
    expect(free.companyHidden).toBe(true);
    expect(JSON.stringify(free) + ai.prompts.join()).not.toMatch(/acme/i);
    expect((await match(true))[0].company).toBe('Acme 1');
  });

  it('hides the employer in ads stored as HTML, and in what the AI writes', async () => {
    db.jobs = [job(1, { company: 'Catonetworks', description: '<p>Join Cato&nbsp;Networks today.</p>' })];
    ai.answer = prompt => ({ jobs: topMarks(prompt).jobs.map(j => ({ ...j, why: ['Cato Networks needs your Zendesk work'], gaps: ['Products of Catonetworks'] })) });
    const [free] = await match(false);
    expect(ai.prompts.join()).not.toMatch(/cato/i);
    expect(free.why).toEqual(['The company needs your Zendesk work']);
    expect(JSON.stringify(free)).not.toMatch(/cato/i);
  });

  it('does not call a job without a location worldwide', async () => {
    db.jobs = [job(1, { location: null })];
    expect((await match())[0]).toMatchObject({ location: 'Remote', locationStated: false });
  });

  it('leaves out jobs the member applied to', async () => {
    db.jobs = [job(1), job(2)];
    db.applied = [{ job_id: job(1).id }];
    expect((await match()).map(m => m.id)).toEqual([job(2).id]);
  });

  it('keeps the other batches when one fails, and fails when all do', async () => {
    db.jobs = Array.from({ length: 12 }, (_, i) => job(i));
    let calls = 0;
    ai.answer = prompt => { calls += 1; if (calls === 1) throw new Error('busy'); return topMarks(prompt); };
    expect((await match()).length).toBeGreaterThan(2);
    ai.answer = () => { throw new Error('busy'); };
    await expect(match()).rejects.toThrow('busy');
  });

  it('asks the AI nothing when no job fits', async () => {
    expect(await match()).toEqual([]);
    expect(ai.prompts).toEqual([]);
  });
});
