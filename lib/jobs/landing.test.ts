import { beforeEach, expect, it, vi } from 'vitest';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';

let answer: (query: QueryContext) => { data?: unknown; count?: number; error?: unknown };
// The real ones need a running Next server.
vi.mock('react', () => ({ cache: (fn: unknown) => fn }));
vi.mock('next/cache', () => ({ unstable_cache: (read: unknown) => read }));
vi.mock('@/lib/supabase/server', () => ({ createAdminSupabaseClient: () => makeSupabaseMock(query => answer(query)) }));

const {
  countLabel, categoryListing, placeLinks, placeListing, topicListing, monthYear, landingTitle,
  entryLevelListing, visaListing, relocationListing, highSalaryListing, openToListing,
} = await import('./landing');
const { placeTerms } = await import('./region-terms');

const row = (id: string, title: string, company = 'Hiddenco') => ({ id, title, company, location: 'Lagos', posted_at: '2026-12-01' });
/** What a query filters on, as one string. */
const filters = (query: QueryContext) => JSON.stringify(query.args);

beforeEach(() => { answer = () => ({ data: [], count: 0 }); });

it('counts exactly up to 1,000, as the database does', () => {
  expect([1, 1000, 1001].map(countLabel)).toEqual(['1', '1,000', '1,000+']);
});

it('counts none, small and large numbers', () => {
  expect([0, 999, 25000].map(countLabel)).toEqual(['0', '999', '1,000+']);
});

it('names the month in UTC', () => {
  expect(monthYear(new Date('2026-12-28T12:00:00Z'))).toBe('December 2026');
  expect(monthYear(new Date('2026-12-31T23:30:00-05:00'))).toBe('January 2027');
});

it('puts the count and the month in a title, and no zero', () => {
  const now = new Date('2026-12-28T00:00:00Z');
  expect(landingTitle('Remote Design Jobs', 4210, now)).toBe('1,000+ Remote Design Jobs, December 2026');
  expect(landingTitle('Remote Design Jobs', 1000, now)).toBe('1,000 Remote Design Jobs, December 2026');
  expect(landingTitle('Remote Design Jobs', 37, now)).toBe('37 Remote Design Jobs, December 2026');
  expect(landingTitle('Remote Design Jobs', 0, now)).toBe('Remote Design Jobs, December 2026');
});

it('gives the number behind each summary', async () => {
  answer = () => ({ data: [row('1', 'Designer')], count: 7 });
  expect((await categoryListing('design')).total).toBe(7);
  expect((await topicListing({ title: ['figma'] })).total).toBe(7);
  answer = query => filters(query).includes('worldwide') ? { data: [], count: 30 } : { data: [], count: 4 };
  expect((await placeListing([placeTerms('nigeria')!], 'in Nigeria')).total).toBe(4);
  expect((await placeListing([], 'Worldwide')).total).toBe(30);
});

it('reads each new page with its own conditions, newest visible jobs only', async () => {
  const seen: string[] = [];
  answer = query => { seen.push(filters(query)); return { data: [row('1', 'Designer at Hiddenco')], count: 3 }; };
  const listings = [
    await entryLevelListing(), await visaListing(), await relocationListing(),
    await highSalaryListing(), await openToListing('NG'),
  ];
  expect(listings.map(l => [l.total, l.summary])).toEqual(Array(5).fill([3, '3 open roles']));
  expect(JSON.stringify(listings)).not.toMatch(/hiddenco/i);
  // openToListing also asks whether the hiring columns exist.
  const jobQueries = seen.filter(query => !query.startsWith('[["hiring_scope"]'));
  const [entry, visa, relocation, salary, openTo] = jobQueries;
  for (const query of jobQueries) expect(query).toContain('["is_active",true]');
  expect(entry).toContain('["level","entry"]');
  expect(entry).toContain('["workplace_type","remote"]');
  expect(visa).toContain('["visa_sponsorship",true]');
  expect(visa).not.toContain('workplace_type');
  expect(relocation).toContain('["relocation_supported",true]');
  expect(relocation).not.toContain('workplace_type');
  expect(salary).toContain('["currency","USD"]');
  expect(salary).toContain('["salary_max",100000]');
  expect(salary).toContain('["workplace_type","remote"]');
  expect(openTo).toContain('hiring_scope.eq.worldwide,hiring_countries.cs.{NG}');
  expect(openTo).toContain('["workplace_type","remote"]');
});

it('has no open-to list before the database has the hiring columns', async () => {
  answer = () => ({ error: { code: '42703' } });
  expect(await openToListing('NG')).toEqual({ jobs: [], summary: null, total: 0, ready: false });
});

it('never lists every job under a country it does not know', async () => {
  await expect(openToListing('nigeria')).rejects.toThrow('nigeria');
});

it('never sends the employer to the page', async () => {
  answer = () => ({ data: [row('1', 'Designer at Hiddenco')], count: 1 });
  const listing = await categoryListing('design');
  expect(listing.summary).toBe('1 open role');
  expect(JSON.stringify(listing)).not.toMatch(/hiddenco/i);
});

// Next.js then keeps the last good page. An empty list would replace it.
it('fails when a read fails, instead of showing an empty page', async () => {
  answer = () => ({ error: { message: 'canceling statement due to statement timeout' } });
  await expect(categoryListing('design')).rejects.toThrow('statement timeout');
  await expect(topicListing({ title: ['figma'], text: 'figma' })).rejects.toThrow('statement timeout');
  await expect(placeListing([placeTerms('nigeria')!], 'in Nigeria')).rejects.toThrow('statement timeout');
});

it('lists the closest jobs of a topic first, each once', async () => {
  answer = query => query.steps.includes('textSearch')
    ? { data: [row('2', 'Accountant'), row('3', 'UX Designer'), row('1', 'Figma Expert')], count: 40 }
    : { data: [row('1', 'Figma Expert')], count: 1 };
  const { jobs, summary } = await topicListing({ title: ['figma'], text: 'figma', related: ['designer'] });
  expect(jobs.map(job => job.id)).toEqual(['1', '3', '2']);
  expect(summary).toBe('40 open roles');
});

it('says how many jobs name the place and how many are open worldwide', async () => {
  answer = query => filters(query).includes('worldwide')
    ? { data: [row('9', 'Writer')], count: 1500 }
    : { data: [row('1', 'Nurse')], count: 1 };
  const listing = await placeListing([placeTerms('nigeria')!], 'in Nigeria');
  expect(listing.summary).toBe('1 role in Nigeria and 1,000+ open worldwide');
  expect(listing.jobs.map(job => job.id)).toEqual(['1', '9']);
  expect(placeLinks(listing, 'See all jobs in Nigeria', '/jobs?country=nigeria')).toHaveLength(2);
  expect(placeLinks({ ...listing, inPlace: 0 }, 'See all jobs in Nigeria', '/jobs?country=nigeria')).toHaveLength(1);
});
