import { beforeEach, expect, it, vi } from 'vitest';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';

let answer: (query: QueryContext) => { data?: unknown; count?: number; error?: unknown };
vi.mock('@/lib/supabase/server', () => ({ createAdminSupabaseClient: () => makeSupabaseMock(query => answer(query)) }));

const { countLabel, categoryListing, placeLinks, placeListing, topicListing } = await import('./landing');
const { placeTerms } = await import('./region-terms');

const row = (id: string, title: string, company = 'Hiddenco') => ({ id, title, company, location: 'Lagos', posted_at: '2026-12-01' });
/** What a query filters on, as one string. */
const filters = (query: QueryContext) => JSON.stringify(query.args);

beforeEach(() => { answer = () => ({ data: [], count: 0 }); });

it('counts exactly up to 1,000, as the database does', () => {
  expect([1, 1000, 1001].map(countLabel)).toEqual(['1', '1,000', '1,000+']);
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
