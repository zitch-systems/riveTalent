// lib/sitemap.ts — the contents of the sitemap.
//
//   /sitemap-index.xml            the index: every file below
//   /sitemap/0.xml                site pages, articles and landing pages
//   /sitemap/jobs-<yyyy-mm>.xml   the jobs posted in one month
//
// Jobs are split by the month they were posted in: a job stays in the same
// file, and listing the files takes no query. PostgREST returns 1,000 rows at
// most, so each file is read in pages that size.
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { retryStatementTimeout } from '@/lib/jobs/read-retry';
import { CATEGORIES, COUNTRIES, SKILLS, TIMEZONES, REGIONS } from '@/lib/seo-slices';
import { INDUSTRIES, CITIES, SALARY_ROLES, COMPETITORS } from '@/lib/seo-extra';
import { ARTICLES } from '@/lib/resources';
import { OPEN_TO_COUNTRIES } from '@/lib/jobs/open-to';

// The deploy's own address, so a preview does not point search engines at the
// live site.
const BASE = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.rivetalent.com').replace(/\/$/, '');

const PAGE = 1000;
// A sitemap may hold 50,000 addresses, but the response may not pass 4.5 MB.
const JOBS_PER_FILE = 35_000;
const MONTHS = 12;

interface Entry { path: string; modified?: string; changes?: string; priority?: number }

const day = (date: string | Date) => new Date(date).toISOString().slice(0, 10);

function xml(root: 'urlset' | 'sitemapindex', items: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items.join('\n')}\n</${root}>\n`;
}

function urlset(entries: Entry[]): string {
  return xml('urlset', entries.map(({ path, modified, changes, priority }) =>
    `<url><loc>${BASE}${path}</loc>`
    + (modified ? `<lastmod>${modified}</lastmod>` : '')
    + (changes ? `<changefreq>${changes}</changefreq>` : '')
    + (priority ? `<priority>${priority}</priority>` : '')
    + '</url>'));
}

/** The months that have a jobs file, newest first. The last one also holds
 *  every older job. */
export function jobMonths(now: Date): string[] {
  return Array.from({ length: MONTHS }, (_, i) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i)).toISOString().slice(0, 7));
}

export function sitemapIndex(now = new Date()): string {
  const files = ['0', ...jobMonths(now).map(month => `jobs-${month}`)];
  return xml('sitemapindex', files.map(file =>
    `<sitemap><loc>${BASE}/sitemap/${file}.xml</loc><lastmod>${day(now)}</lastmod></sitemap>`));
}

export function sitePages(now = new Date()): string {
  const today = day(now);
  const pages = (paths: string[], changes: string, priority: number, modified?: string): Entry[] =>
    paths.map(path => ({ path, changes, priority, modified }));
  const each = (prefix: string, items: readonly { slug: string }[]) => items.map(({ slug }) => `${prefix}/${slug}`);

  // /login, /register and /forgot-password are left out on purpose: they are
  // marked noindex, and a sitemap must not list pages it asks to skip.
  return urlset([
    ...pages(['/'], 'daily', 1, today),
    ...pages(['/jobs'], 'hourly', 0.95, today),
    ...pages(['/resources', '/salary-guide'], 'weekly', 0.9),
    ...pages(['/jobs/industry', '/jobs/city', '/interview-prep', '/pricing', '/rive-ai', '/courses'], 'weekly', 0.85),
    ...pages(['/insights/hiring-index'], 'weekly', 0.8),
    ...pages(['/how-it-works', '/for-employers', '/blog', '/ai'], 'monthly', 0.8),
    ...pages(['/faq'], 'monthly', 0.75),
    ...pages(['/compare', '/about'], 'monthly', 0.7),
    ...pages(['/contact'], 'monthly', 0.5),
    ...pages(['/privacy', '/terms', '/cookies'], 'yearly', 0.3),
    ...pages(['/blog/how-to-find-remote-jobs-in-nigeria'], 'monthly', 0.75),
    ...pages(['/blog/remote-job-interview-tips', '/blog/best-remote-jobs-for-beginners'], 'monthly', 0.7),
    ...ARTICLES.map(a => ({ path: `/resources/${a.slug}`, changes: 'monthly', priority: 0.75, modified: day(a.updated) })),
    ...pages([...each('/jobs/category', CATEGORIES), ...each('/jobs/country', COUNTRIES), ...each('/jobs/skill', SKILLS)], 'daily', 0.8, today),
    ...pages([
      '/jobs/entry-level', '/jobs/visa-sponsorship', '/jobs/relocation', '/jobs/remote-100k',
      ...each('/jobs/open-to', OPEN_TO_COUNTRIES),
    ], 'daily', 0.8, today),
    ...pages([
      ...each('/jobs/timezone', TIMEZONES), ...each('/jobs/region', REGIONS),
      ...each('/jobs/industry', INDUSTRIES), ...each('/jobs/city', CITIES),
    ], 'daily', 0.75, today),
    ...pages(each('/salary-guide', SALARY_ROLES), 'monthly', 0.8),
    ...pages(each('/compare', COMPETITORS), 'monthly', 0.7),
  ]);
}

/** The open jobs posted in a month, or null for a month that has no file. */
export async function monthOfJobs(month: string, now = new Date()): Promise<string | null> {
  const months = jobMonths(now);
  if (!months.includes(month)) return null;
  const start = new Date(`${month}-01T00:00:00Z`);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1));

  const entries: Entry[] = [];
  let last: { id: string; posted_at: string } | null = null;
  while (entries.length < JOBS_PER_FILE) {
    const after: typeof last = last;
    const { data, error } = await retryStatementTimeout(() => {
      let query = createAdminSupabaseClient()
        .from('jobs')
        .select('id,posted_at,updated_at')
        .eq('is_active', true)
        .or(notExpired())
        .or(NOT_FLAGGED)
        .lt('posted_at', end.toISOString());
      if (month !== months.at(-1)) query = query.gte('posted_at', start.toISOString());
      // Carry on after the last row: many jobs share a posting time, so the id
      // settles the order between them.
      if (after) query = query.lte('posted_at', after.posted_at).or(`posted_at.lt."${after.posted_at}",id.gt.${after.id}`);
      return query.order('posted_at', { ascending: false }).order('id').limit(PAGE);
    });
    // Throwing keeps the last good file; a short one would drop jobs from search.
    if (error || !data) throw new Error(`Could not read jobs for the sitemap: ${error?.message || 'no rows returned'}`);
    for (const job of data) entries.push({ path: `/jobs/${job.id}`, modified: day(job.updated_at ?? job.posted_at) });
    if (data.length < PAGE) return urlset(entries);
    last = data[data.length - 1];
  }
  console.warn(`[sitemap] ${month} has more than ${JOBS_PER_FILE} jobs; the oldest are left out`);
  return urlset(entries);
}
