import { beforeEach, expect, it, vi } from 'vitest';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';

let queries: QueryContext[];
let answer: (query: QueryContext) => { data?: unknown; error?: unknown };
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => makeSupabaseMock(query => { queries.push(query); return answer(query); }),
}));

const { OPEN_TO_COUNTRIES } = await import('./jobs/open-to');
const { jobMonths, monthOfJobs, sitePages, sitemapIndex } = await import('./sitemap');

const now = new Date('2026-02-10T00:00:00Z');
const rows = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `job-${from + i}`, posted_at: '2026-01-15T00:00:00Z', updated_at: null }));

beforeEach(() => { queries = []; answer = () => ({ data: [] }); });

it('has one file for each of the last twelve months', () => {
  const months = jobMonths(now);
  expect(months).toHaveLength(12);
  expect([months[0], months[1], months.at(-1)]).toEqual(['2026-02', '2026-01', '2025-03']);
  expect(sitemapIndex(now).match(/<loc>/g)).toHaveLength(13);
});

it('lists every job of a month, 1,000 rows at a time', async () => {
  answer = () => ({ data: queries.length === 1 ? rows(0, 1000) : rows(1000, 3) });
  const xml = await monthOfJobs('2026-01', now);
  expect(xml!.match(/<loc>/g)).toHaveLength(1003);
  expect(xml).toContain('/jobs/job-1002</loc><lastmod>2026-01-15</lastmod>');
  expect(JSON.stringify(queries[1].args)).toContain('id.gt.job-999');
});

it('has no file for other months, and fails when a read fails', async () => {
  expect(await monthOfJobs('2024-01', now)).toBeNull();
  expect(queries).toHaveLength(0);
  answer = () => ({ error: { message: 'timeout' } });
  await expect(monthOfJobs('2026-01', now)).rejects.toThrow('timeout');
});

it('lists the landing pages, and no page that asks not to be listed', () => {
  const xml = sitePages(now);
  for (const path of ['/jobs/skill/react', '/jobs/city/lagos', '/jobs/country/nigeria', '/salary-guide/frontend-engineer']) {
    expect(xml).toContain(`${path}</loc>`);
  }
  for (const path of ['/jobs/entry-level', '/jobs/visa-sponsorship', '/jobs/relocation', '/jobs/remote-100k',
    '/jobs/open-to/nigeria', '/jobs/open-to/turkey']) {
    expect(xml).toContain(`${path}</loc><lastmod>2026-02-10</lastmod><changefreq>daily</changefreq><priority>0.8</priority>`);
  }
  expect(xml.match(/\/jobs\/open-to\//g)).toHaveLength(OPEN_TO_COUNTRIES.length);
  expect(xml).not.toMatch(/\/(login|register|forgot-password)</);
});
