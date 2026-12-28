// lib/insights/hiring-index.ts — data for the public Remote Hiring Index.
// Server only: it reads with the service role key.
//
// One row per month in hiring_index_snapshots, filled from the SQL function
// hiring_index_stats() (supabase/migrations/20261228213000_job_hiring_countries.sql).
import { unstable_cache } from 'next/cache';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminSupabaseClient } from '@/lib/supabase/server';

const TABLE = 'hiring_index_snapshots';

export interface HiringStats {
  open_jobs: number;
  new_7d: number;
  workplace: { remote: number; hybrid: number; onsite: number; unknown: number };
  remote: {
    total: number; checked: number; worldwide: number; open_to_africa: number;
    open_to_nigeria: number; not_stated: number; us_only: number;
  };
  remote_where: { label: string; jobs: number }[];
  fields: { category: string; jobs: number; open_to_africa: number }[];
  relocation: { relocation: number; visa: number; either: number };
  move_to: { country: string; jobs: number }[];
  generated_at: string | null;
}

export interface HiringSnapshot {
  /** First day of the month, YYYY-MM-01. */
  month: string;
  updatedAt: string | null;
  stats: HiringStats;
}

type Json = Record<string, unknown>;
const object = (value: unknown): Json => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : {});
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0);
const text = (value: unknown) => (typeof value === 'string' && value ? value : null);

function numbers<K extends string>(value: unknown, keys: readonly K[]): Record<K, number> {
  const source = object(value);
  return Object.fromEntries(keys.map(key => [key, num(source[key])])) as Record<K, number>;
}

/** List entries that have their name; anything else is dropped. */
function list<N extends string, K extends string>(value: unknown, name: N, keys: readonly K[]) {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    const label = text(object(item)[name]);
    return label ? [{ [name]: label, ...numbers(item, keys) } as Record<N, string> & Record<K, number>] : [];
  });
}

export function parseStats(value: unknown): HiringStats {
  const source = object(value);
  return {
    open_jobs: num(source.open_jobs),
    new_7d: num(source.new_7d),
    workplace: numbers(source.workplace, ['remote', 'hybrid', 'onsite', 'unknown']),
    remote: numbers(source.remote, ['total', 'checked', 'worldwide', 'open_to_africa', 'open_to_nigeria', 'not_stated', 'us_only']),
    remote_where: list(source.remote_where, 'label', ['jobs']),
    fields: list(source.fields, 'category', ['jobs', 'open_to_africa']),
    relocation: numbers(source.relocation, ['relocation', 'visa', 'either']),
    move_to: list(source.move_to, 'country', ['jobs']),
    generated_at: text(source.generated_at),
  };
}

async function readSnapshots(): Promise<HiringSnapshot[] | null> {
  const { data, error } = await createAdminSupabaseClient()
    .from(TABLE)
    .select('month,stats,updated_at')
    .order('month', { ascending: false })
    .limit(13);
  if (error) {
    // The table arrives with a database update; until then there are no figures.
    if (error.code === '42P01' || error.code === 'PGRST205') return null;
    // Anything else throws, so unstable_cache does not keep a failed read.
    throw new Error(error.message);
  }
  const rows = (data ?? []).flatMap(row => {
    const month = text(row.month);
    return month && /^\d{4}-\d{2}-01$/.test(month)
      ? [{ month, updatedAt: text(row.updated_at), stats: parseStats(row.stats) }]
      : [];
  });
  return rows.length ? rows : null;
}

/** Up to 13 monthly snapshots, newest first, or null when there are none yet. */
export const getHiringIndex = unstable_cache(readSnapshots, ['hiring-index-v1'], {
  revalidate: 3600,
  tags: ['hiring-index'],
});

/** Counts the live jobs now and saves them as this month's record. */
export async function refreshHiringIndexSnapshot(db: SupabaseClient): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data, error } = await db.rpc('hiring_index_stats');
    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: 'hiring_index_stats returned nothing' };
    const now = new Date().toISOString();
    const { error: writeError } = await db
      .from(TABLE)
      .upsert({ month: `${now.slice(0, 7)}-01`, stats: data, updated_at: now }, { onConflict: 'month' });
    return writeError ? { ok: false, error: writeError.message } : { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Percentage with one decimal, or null when there is nothing to divide by. */
export function pct(part: number, whole: number): number | null {
  return whole > 0 ? round1((part / whole) * 100) : null;
}

export const formatPct = (value: number | null) => (value === null ? 'n/a' : `${value.toFixed(1)}%`);

function utcLabel(value: string, options: Intl.DateTimeFormatOptions): string | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(date);
}

/** "December 2026" for a snapshot month. */
export const monthLabel = (month: string) => utcLabel(month, { month: 'long', year: 'numeric' }) ?? month;

/** "28 December 2026", or null for a date that cannot be read. */
export const dayLabel = (value: string) => utcLabel(value, { day: 'numeric', month: 'long', year: 'numeric' });

/** Change from the calendar month before the newest one, if it was recorded. */
export function monthOverMonth(snapshots: HiringSnapshot[]) {
  const [latest, previous] = snapshots;
  if (!latest || !previous) return null;
  const before = new Date(`${latest.month}T00:00:00Z`);
  before.setUTCMonth(before.getUTCMonth() - 1);
  if (previous.month !== before.toISOString().slice(0, 10)) return null;

  const share = ({ stats }: HiringSnapshot) => (stats.remote.checked > 0 ? pct(stats.remote.open_to_africa, stats.remote.total) : null);
  const now = share(latest);
  const then = share(previous);
  return {
    previousMonth: previous.month,
    openJobs: latest.stats.open_jobs - previous.stats.open_jobs,
    africaPoints: now === null || then === null ? null : round1(now - then),
  };
}
