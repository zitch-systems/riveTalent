import type { SupabaseClient } from '@supabase/supabase-js';
import { CATEGORY_META } from '@/lib/utils';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { anyWord, type Term } from '@/lib/jobs/region-terms';

const ALERT_CATEGORIES = new Set(Object.keys(CATEGORY_META));

export function normalizeAlertCategory(value: unknown): string | null | undefined {
  if (value == null || value === '') return null;
  const category = String(value).trim().toLowerCase();
  return ALERT_CATEGORIES.has(category) ? category : undefined;
}

export interface JobAlert { category: string | null; keywords: string | null }

export interface AlertJob { id: string; title: string; company: string | null; location: string | null }

/** The most jobs one alert lists in an email. */
export const ALERT_JOBS = 10;
const LOOKED_AT = 60;
const POSTED_WITHIN_MS = 14 * 86_400_000;

// Every job in an alert is remote, and few titles say so: asking for the word
// would lose nearly all of them.
const NOT_A_KEYWORD = /^(remote|jobs?|and|or|of|in|for|the)$/;

/** The words an alert asks for. */
export function alertWords(keywords: string | null): string[] {
  const words = (keywords ?? '').toLowerCase().split(/[,\s]+/)
    .filter(word => /[\p{L}\p{N}]/u.test(word) && !NOT_A_KEYWORD.test(word));
  return [...new Set(words)];
}

// "design" also finds a designer, but "ai" must not find "maintenance", nor
// "java" JavaScript or "sales" Salesforce.
function wordTerm(word: string): Term {
  if (word.length <= 3 || word === 'java' || word === 'sales') return word;
  return new RegExp(`${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]*`);
}

/** The same search for two alerts that ask for the same thing. */
export function alertKey({ category, keywords }: JobAlert): string {
  return [category || 'all', ...alertWords(keywords).sort()].join(' ');
}

/** What an alert asks for, in words: "Engineering: react, senior". */
export function alertLabel({ category, keywords }: JobAlert): string {
  const label = CATEGORY_META[(category || 'all') as keyof typeof CATEGORY_META]?.label ?? 'All Jobs';
  const words = alertWords(keywords);
  return words.length > 0 ? `${label}: ${words.join(', ')}` : label;
}

/** The alert as a search on the job list. */
export function alertPath({ category, keywords }: JobAlert): string {
  const params = new URLSearchParams();
  if (category && category !== 'all') params.set('category', category);
  const words = alertWords(keywords);
  if (words.length > 0) params.set('q', words.join(' '));
  return params.size > 0 ? `/jobs?${params}` : '/jobs';
}

/** The newest remote jobs added from `since` until `until` that match an alert. */
export async function jobsForAlert(
  db: SupabaseClient, alert: JobAlert, since: string, until: string,
): Promise<{ jobs: AlertJob[]; more: boolean }> {
  let query = db
    .from('jobs')
    .select('id, title, company, location')
    .eq('is_active', true)
    .or(NOT_FLAGGED)
    .or(notExpired())
    .eq('workplace_type', 'remote')
    // When we added a job says whether it is new to the member; feeds report
    // old publish dates, so when it was published only rules out stale ones.
    .gte('created_at', since)
    .lt('created_at', until)
    .gte('posted_at', new Date(Date.parse(until) - POSTED_WITHIN_MS).toISOString());
  if (alert.category && alert.category !== 'all') query = query.eq('category', alert.category);
  for (const word of alertWords(alert.keywords)) {
    const term = [wordTerm(word)];
    query = query.or(`${anyWord('title', term)},${anyWord('company', term)}`);
  }
  const { data, error } = await query.order('posted_at', { ascending: false }).limit(LOOKED_AT);
  if (error) throw new Error(error.message);
  // One role is often listed once per city. The newest of them stands for all.
  const roles = new Map<string, AlertJob>();
  for (const job of data as AlertJob[]) {
    const role = `${job.title} ${job.company}`.toLowerCase();
    if (!roles.has(role)) roles.set(role, job);
  }
  return { jobs: [...roles.values()].slice(0, ALERT_JOBS), more: roles.size > ALERT_JOBS || data.length === LOOKED_AT };
}
