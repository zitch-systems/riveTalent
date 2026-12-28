// lib/ingestion.ts — turns one item of a job feed into our Job shape.
import type { Job, JobType } from './types';
import { uid } from './utils';
import { guessCategory, guessLevel } from '@/lib/jobs/classify';
import { extractSkills } from '@/lib/jobs/skills';

// Length caps on every user-/feed-supplied string before it reaches
// the jobs table. Admin-added sources (/admin/sources) flow through
// parseXMLFeed / parseJSONFeed → normalizeJob → INSERT, so without
// these caps a malicious feed can dump megabytes-per-job into the
// database. The hardcoded in-code SOURCES (Remotive, Jobicy, etc.)
// each already cap description at 5000; this brings the user-added
// path to the same floor.
const TITLE_MAX       = 300;
const COMPANY_MAX     = 200;
const DESCRIPTION_MAX = 10_000; // matches /api/jobs POST validateJobBody
const LOCATION_MAX    = 200;
const APPLY_URL_MAX   = 2000;   // longest sane URL; well past RFC 7230 8KB

function clamp(s: string, n: number): string {
  return s.length > n ? s.slice(0, n) : s;
}

export function normalizeJob(raw: Record<string, any>, sourceUrl: string): Partial<Job> {
  const title: string = clamp(String(raw.title ?? raw.position ?? raw.role ?? ''), TITLE_MAX);
  const company: string = clamp(String(raw.company ?? raw.organization ?? raw.employer ?? extractDomain(sourceUrl)), COMPANY_MAX);
  const description: string = clamp(String(raw.description ?? raw.content ?? raw.summary ?? raw.snippet ?? ''), DESCRIPTION_MAX);
  const applyUrl: string = clamp(String(raw.applyUrl ?? raw.apply_url ?? raw.link ?? raw.url ?? raw.href ?? ''), APPLY_URL_MAX);
  const location: string = clamp(String(raw.location ?? raw.region ?? 'Remote / Worldwide'), LOCATION_MAX);
  const posted: string = String(raw.posted ?? raw.date ?? raw.pubDate ?? raw.publishedAt ?? new Date().toISOString());
  // parseSalary regex-scans the input — cap before it sees the string so
  // a feed-supplied 10MB salary text can't tie up the regex engine.
  const salary = parseSalary(clamp(String(raw.salary ?? raw.compensation ?? raw.salaryRange ?? ''), 200));

  return {
    id: 'ext_' + uid(),
    title,
    company,
    description,
    applyUrl,
    location: location || 'Worldwide',
    posted: safeDate(posted),
    remote: true,
    featured: false,
    isNew: true,
    // Never 'api': that is what employer job boards are stored as, and the
    // board refresh would try to read this feed as one.
    source: 'rss',
    sourceUrl,
    category: guessCategory(title, description),
    type: guessType(`${raw.type ?? ''} ${title}`),
    level: guessLevel(`${raw.level ?? ''} ${title}`),
    skills: extractSkills(title + ' ' + description),
    ...salary,
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────
function extractDomain(url: string): string {
  try { return new URL(url).hostname.replace('www.', '').replace('jobs.', ''); } catch { return url; }
}

function safeDate(raw: string): string {
  try { return new Date(raw).toISOString(); } catch { return new Date().toISOString(); }
}

function parseSalary(raw: string): { salaryMin?: number; salaryMax?: number; currency?: string } {
  if (!raw) return {};
  const nums = raw.replace(/,/g, '').match(/\d{2,6}k?/gi) ?? [];
  const parse = (s: string) => {
    const n = parseFloat(s);
    return s.toLowerCase().endsWith('k') ? n * 1000 : n;
  };
  const currency = raw.includes('€') ? 'EUR' : raw.includes('£') ? 'GBP' : 'USD';
  if (nums.length >= 2) return { salaryMin: parse(nums[0]!), salaryMax: parse(nums[1]!), currency };
  if (nums.length === 1) return { salaryMin: parse(nums[0]!), currency };
  return {};
}

function guessType(text: string): JobType {
  if (/\bpart[- ]?time\b/i.test(text)) return 'part-time';
  if (/\bfreelance(?:r)?\b/i.test(text)) return 'freelance';
  if (/\bcontract(?:or)?\b/i.test(text)) return 'contract';
  return 'full-time';
}
