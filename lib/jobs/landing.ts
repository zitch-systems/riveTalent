// lib/jobs/landing.ts — the jobs on the landing pages: /jobs/category, /skill,
// /industry, /country, /region, /city, /timezone, /open-to, /entry-level,
// /visa-sponsorship, /relocation and /remote-100k.
//
// Each page is rendered on its first visit and then kept for hours. A failed
// read therefore throws: Next.js keeps serving the last good page and tries
// again on the next visit, where an empty list would have replaced it.
import { cache } from 'react';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { publicJobTitle } from './company-mask';
import { hasWord, type Topic } from './landing-terms';
import { WORLDWIDE, anyWord, type Term } from './region-terms';
import { retryStatementTimeout } from './read-retry';
import { applyWorkplaceFilter } from './workplace-filter';
import { applyOpenToFilter, hiringColumnsReady } from './hiring-filter';

const LISTED = 30;

// How many of a topic's newest jobs are read, to list the closest ones first.
const RANKED = 100;

// PostgREST counts exactly up to its row limit and estimates beyond it.
const COUNTED = 1000;

/** One row of a landing page. The employer's name never leaves the server:
 *  the page is the same for everyone, so it cannot be shown to Pro members only. */
export interface ListingJob {
  id: string;
  title: string;
  location: string | null;
  postedAt: string | null;
}

/** Which jobs to read. Remote ones unless `workplace` says otherwise. */
interface Match {
  workplace?: 'remote' | 'all';
  level?: 'entry';
  visa?: boolean;
  relocation?: boolean;
  /** Yearly pay in US dollars that the top of the salary range must reach. */
  minUsdSalary?: number;
  /** A country code: jobs that hire there, or worldwide. */
  openTo?: string;
  category?: string;
  /** A tsquery over jobs.search_vector. */
  text?: string;
  title?: readonly Term[];
  location?: readonly Term[];
}

interface Found { jobs: ListingJob[]; total: number }

/** The newest jobs that match, and how many there are in all. */
async function find(match: Match, limit = LISTED): Promise<Found> {
  // An index answers these quickly enough to count every one.
  const exact = match.category || match.visa || match.relocation;
  const { data, count, error } = await retryStatementTimeout(() => {
    const visible = createAdminSupabaseClient()
      .from('jobs')
      .select('id,title,company,location,posted_at', { count: exact ? 'exact' : 'estimated' })
      .eq('is_active', true)
      .or(notExpired())
      .or(NOT_FLAGGED);
    let query = applyWorkplaceFilter(visible, match.workplace ?? 'remote');
    if (match.level) query = query.eq('level', match.level);
    if (match.visa) query = query.eq('visa_sponsorship', true);
    if (match.relocation) query = query.eq('relocation_supported', true);
    if (match.minUsdSalary) query = query.eq('currency', 'USD').gte('salary_max', match.minUsdSalary);
    if (match.openTo) query = applyOpenToFilter(query, match.openTo);
    if (match.category) query = query.eq('category', match.category);
    if (match.text) query = query.textSearch('search_vector', match.text, { config: 'english' });
    if (match.title) query = query.or(anyWord('title', match.title));
    if (match.location) query = query.or(anyWord('location', match.location));
    // With posted_at alone, Postgres walks the jobs by date and tests each one,
    // which for text means opening thousands of descriptions. Sorting by
    // `flagged` first, false for every job here, makes it look the words up.
    if (match.text || match.title) query = query.order('flagged');
    return query.order('posted_at', { ascending: false }).limit(limit);
  });
  if (error || !data || count === null) throw new Error(`Could not read jobs for a landing page: ${error?.message || 'no rows returned'}`);
  return {
    total: count,
    jobs: data.map(row => ({
      id: row.id,
      title: publicJobTitle(row.title ?? 'Open role', row.company),
      location: row.location,
      postedAt: row.posted_at,
    })),
  };
}

/** The first jobs of several lists, in order and without repeats. */
function fill(...lists: ListingJob[][]): ListingJob[] {
  return [...new Map(lists.flat().map(job => [job.id, job])).values()].slice(0, LISTED);
}

/** "1,000+" once the exact count stops. */
export function countLabel(total: number): string {
  return total > COUNTED ? `${COUNTED.toLocaleString('en-US')}+` : total.toLocaleString('en-US');
}

/** "December 2026". */
export function monthYear(now = new Date()): string {
  return now.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** A landing page's <title>: "1,000+ Remote Design Jobs, December 2026". */
export function landingTitle(title: string, total: number, now = new Date()): string {
  return `${total > 0 ? `${countLabel(total)} ` : ''}${title}, ${monthYear(now)}`;
}

function openRoles(label: string, total: number): string | null {
  return total > 0 ? `${label} open ${total === 1 ? 'role' : 'roles'}` : null;
}

export interface Listing {
  jobs: ListingJob[];
  /** How many jobs there are, in words. Null when there are none. */
  summary: string | null;
  total: number;
}

// cache() lets a page and its generateMetadata share one read per render.
export const categoryListing = cache(async (category: string): Promise<Listing> => {
  const { jobs, total } = await find({ category });
  return { jobs, total, summary: openRoles(total.toLocaleString('en-US'), total) };
});

/** A skill or an industry, closest jobs first. */
export const topicListing = cache(async ({ title, text, related = [] }: Topic): Promise<Listing> => {
  const [titled, mentioned] = await Promise.all([
    find({ title }),
    text ? find({ text }, RANKED) : { jobs: [], total: 0 },
  ]);
  const close = mentioned.jobs.filter(job => hasWord(job.title, related));
  const jobs = fill(titled.jobs, related.length ? close : [], mentioned.jobs);
  const total = Math.max(titled.total, mentioned.total, jobs.length);
  return { jobs, total, summary: openRoles(countLabel(total), total) };
});

async function matchListing(match: Match): Promise<Listing> {
  const { jobs, total } = await find(match);
  return { jobs, total, summary: openRoles(countLabel(total), total) };
}

export const entryLevelListing = cache(() => matchListing({ level: 'entry' }));
export const visaListing = cache(() => matchListing({ workplace: 'all', visa: true }));
export const relocationListing = cache(() => matchListing({ workplace: 'all', relocation: true }));
export const highSalaryListing = cache(() => matchListing({ minUsdSalary: 100_000 }));

/** Remote jobs open to people in one country. `ready` is false until the
 *  database has the hiring columns. */
export const openToListing = cache(async (code: string): Promise<Listing & { ready: boolean }> => {
  // applyOpenToFilter ignores anything else, which would list every job.
  if (!/^[A-Z]{2}$/.test(code)) throw new Error(`Not a country code: ${code}`);
  if (!await hiringColumnsReady()) return { jobs: [], summary: null, total: 0, ready: false };
  return { ...await matchListing({ openTo: code }), ready: true };
});

export interface PlaceListing extends Listing {
  inPlace: number;
  worldwide: number;
}

/**
 * Jobs for people in one place: those that name it, then those open worldwide.
 * `near` holds what a location may say, closest first (Lagos, then Nigeria); the
 * last one is the place that is counted, and `where` is its name in a sentence
 * ("in Nigeria"). Leave `near` empty for the worldwide pages.
 */
export function placeListing(near: (readonly Term[])[], where: string): Promise<PlaceListing> {
  // cache() compares arguments by identity and `near` is a new array on every
  // call, so the reads are remembered by what it holds.
  const reads = placeReads();
  const key = JSON.stringify([near.map(terms => terms.map(String)), where]);
  const read = reads.get(key) ?? readPlace(near, where);
  reads.set(key, read);
  return read;
}

const placeReads = cache(() => new Map<string, Promise<PlaceListing>>());

async function readPlace(near: (readonly Term[])[], where: string): Promise<PlaceListing> {
  const found = await Promise.all([...near, WORLDWIDE].map(location => find({ location })));
  const worldwide = found.at(-1)!.total;
  const inPlace = near.length ? found.at(-2)!.total : 0;
  const roles = (total: number) => `${countLabel(total)} ${total === 1 ? 'role' : 'roles'}`;
  const summary = inPlace && worldwide ? `${roles(inPlace)} ${where} and ${countLabel(worldwide)} open worldwide`
    : inPlace ? `${roles(inPlace)} ${where}`
    : worldwide ? `${roles(worldwide)} open worldwide`
    : null;
  const total = near.length ? inPlace : worldwide;
  return { jobs: fill(...found.map(group => group.jobs)), total, summary, inPlace, worldwide };
}

/** The landing pages for one kind of job, for the links between them. */
export const SPECIAL_PAGES = [
  { label: 'Remote entry-level jobs', href: '/jobs/entry-level' },
  { label: 'Jobs with visa sponsorship', href: '/jobs/visa-sponsorship' },
  { label: 'Jobs with relocation support', href: '/jobs/relocation' },
  { label: 'Remote jobs paying $100K+', href: '/jobs/remote-100k' },
];

/** Where a place page links to: the filter for the place, then the worldwide one. */
export function placeLinks({ inPlace, worldwide }: PlaceListing, label: string, href: string) {
  return [
    ...(inPlace > 0 ? [{ label, href }] : []),
    ...(worldwide > 0 ? [{ label: 'See worldwide jobs', href: '/jobs?country=worldwide' }] : []),
  ];
}
