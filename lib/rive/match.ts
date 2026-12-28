// lib/rive/match.ts — finds the open jobs that fit a CV.
//
// 1. The database gives recent remote jobs with a fitting title or text that
//    hire where the member lives.
// 2. A quick score by title, skills and level picks the best 24.
// 3. The AI reads each of those next to the CV and scores it on four fixed
//    parts, so scores from separate requests can be compared.
//
// A member who may not see the employer must not learn it here either: the AI
// only reads the scrubbed text for them.
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { completeJson } from '@/lib/ai/json';
import type { AiConfig } from '@/lib/ai/provider';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { applyTextSearch, searchText } from '@/lib/jobs/text-search';
import { anyWord, REGION_TERMS, wordPattern } from '@/lib/jobs/region-terms';
import { transformRecommendedJob } from '@/lib/jobs/recommendation-transform';
import { retryStatementTimeout } from '@/lib/jobs/read-retry';
import { scrubCompanyIdentity } from '@/lib/jobs/company-mask';
import { normalizeJobDescription } from '@/lib/job-description';
import { profileText } from './facts';
import { rankingSchema } from './schemas';
import { quoted, VOICE } from './voice';
import type { RiveMatch, RiveProfile } from './types';

const POOL = 60;
const RANKED = 24;
const BATCH = 8;
const SHOWN = 12;
/** Below this the job is not worth the member's time. */
const WORTH_SHOWING = 45;
const COLUMNS = 'id, title, company, logo, category, type, level, location, description, skills, salary_min, salary_max, currency, posted_at, created_at, source, remote';

// ── Where a job hires ──────────────────────────────────────────────────

const REGIONS = ['africa', 'europe', 'americas', 'latam', 'asia', 'middle-east', 'worldwide'];
const COUNTRY_KEYS = Object.keys(REGION_TERMS).filter(key => !REGIONS.includes(key));
const ANYWHERE = ['worldwide', 'work from anywhere', 'anywhere', 'global'];
const CONTINENTS: [terms: string[], countries: string][] = [
  [['africa', 'emea'], 'algeria angola benin botswana burkina-faso burundi cameroon cape-verde central-african-republic chad comoros congo dr-congo djibouti egypt equatorial-guinea eritrea eswatini ethiopia gabon gambia ghana guinea guinea-bissau ivory-coast kenya lesotho liberia libya madagascar malawi mali mauritania mauritius morocco mozambique namibia niger nigeria rwanda sao-tome senegal seychelles sierra-leone somalia south-africa south-sudan sudan tanzania togo tunisia uganda zambia zimbabwe'],
  [['europe', 'european union', 'eu', 'emea'], 'uk ireland germany france netherlands spain sweden poland portugal italy belgium austria switzerland denmark norway finland czechia romania greece hungary ukraine'],
  [['latin america', 'latam', 'south america', 'americas'], 'brazil mexico colombia argentina chile peru costa-rica uruguay'],
  [['north america', 'americas'], 'us canada'],
  [['asia', 'apac'], 'india singapore japan china indonesia vietnam philippines pakistan malaysia thailand bangladesh sri-lanka australia'],
  [['middle east', 'mena', 'emea'], 'uae saudi-arabia qatar kuwait bahrain oman jordan lebanon turkey israel egypt morocco tunisia algeria'],
];
const ALIASES: Record<string, string> = {
  usa: 'us', 'united-states': 'us', 'united-states-of-america': 'us', america: 'us',
  'united-kingdom': 'uk', england: 'uk', scotland: 'uk', wales: 'uk', 'great-britain': 'uk',
  'united-arab-emirates': 'uae', 'cote-d-ivoire': 'ivory-coast',
};

function placesOf(country: string): { own: string[]; continents: string[] } {
  const slug = country.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
  if (!slug) return { own: [], continents: [] };
  const key = ALIASES[slug] ?? slug;
  return {
    own: Object.hasOwn(REGION_TERMS, key) ? REGION_TERMS[key] : [key.replace(/-/g, ' ')],
    continents: CONTINENTS.filter(([, countries]) => countries.split(' ').includes(key)).flatMap(([terms]) => terms),
  };
}

const names = (location: string, terms: string[]) => new RegExp(wordPattern(terms), 'i').test(location);
const JUST_REMOTE = '^ *(fully |100% )?remote *$';
const ALL_COUNTRIES = COUNTRY_KEYS.flatMap(key => REGION_TERMS[key]);
const ALL_CONTINENTS = CONTINENTS.flatMap(([terms]) => terms);
/** "Bakersfield, CA" */
const US_TOWN = /[a-z], (?:A[KLRZ]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY])\b/;

/** Whether a text names this country or its continent, or only other places. */
function placeNamed(text: string, { own, continents }: { own: string[]; continents: string[] }): 'here' | 'elsewhere' | 'nowhere' {
  if (own.length > 0 && names(text, own)) return 'here';
  // South Africa is not all of Africa.
  const rest = text.replace(new RegExp(wordPattern(ALL_COUNTRIES), 'gi'), ' ');
  if (continents.length > 0 && names(rest, continents)) return 'here';
  return rest !== text || names(rest, ALL_CONTINENTS) ? 'elsewhere' : 'nowhere';
}

/** Whether a job is open to someone in this country: it says so, it names no
 *  place at all, or it names other places. */
export function hiringLocation(location: string | null | undefined, country: string, title = ''): 'stated' | 'unclear' | 'closed' {
  const text = location?.trim() ?? '';
  const places = placesOf(country);
  const elsewhere = US_TOWN.test(title) && !places.own.includes('us');
  if (!text || new RegExp(JUST_REMOTE, 'i').test(text)) {
    // "Support Specialist, US Tier 1": the title says it. In "join us" it doesn't.
    const named = placeNamed(title.replace(/\b[a-z]{2,3}\b/g, ' '), places);
    return named === 'here' ? 'stated' : named === 'elsewhere' || elsewhere ? 'closed' : 'unclear';
  }
  const named = placeNamed(text, places);
  if (named === 'here') return 'stated';
  // "Anywhere in the US" is not anywhere.
  return named === 'nowhere' && names(text, ANYWHERE) && !elsewhere ? 'stated' : 'closed';
}

// ── Finding and shortlisting ───────────────────────────────────────────

const phrases = (p: RiveProfile) => [...new Set([...p.searches, ...p.roles].map(x => x.toLowerCase().replace(/[^\p{L}\p{M}\p{N}+#&/ -]/gu, ' ').replace(/\s+/g, ' ').trim()))].filter(x => x.length >= 3);

async function findJobs(profile: RiveProfile, seeCompany: boolean): Promise<any[]> {
  const db = createAdminSupabaseClient();
  const { own, continents } = placesOf(profile.country);
  const open = () => db.from('jobs').select(COLUMNS)
    .eq('is_active', true).or(notExpired()).or(NOT_FLAGGED).eq('workplace_type', 'remote')
    .or(`${anyWord('location', [...own, ...continents, ...ANYWHERE])},location.imatch."${JUST_REMOTE}",location.is.null`)
    .order('posted_at', { ascending: false }).limit(POOL);
  const wanted = phrases(profile);
  const results = await Promise.all([
    wanted.length > 0 && retryStatementTimeout(() => open().or(wanted.map(x => `title.ilike."%${x}%"`).join(','))),
    wanted.length > 0 && retryStatementTimeout(() => applyTextSearch(open() as any, searchText(wanted.slice(0, 6).join(' or ')), seeCompany) as any),
    profile.field !== 'other' && retryStatementTimeout(() => open().eq('category', profile.field)),
  ]);
  const read = results.filter(Boolean) as { data: any[] | null; error: { message: string } | null }[];
  // One slow query may fail; the others still give a good list.
  if (read.length > 0 && read.every(r => r.error)) throw new Error(read[0].error!.message);
  return [...new Map(read.flatMap(r => r.data ?? []).map(j => [j.id, j])).values()];
}

const LEVELS = ['entry', 'mid', 'senior', 'lead', 'executive'];
const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{M}\p{N}+#]{2,}/gu) ?? []);

/** The jobs worth showing to the AI, best guess first. */
export function shortlist(jobs: any[], profile: RiveProfile): any[] {
  const wanted = phrases(profile).map(x => [...words(x)]);
  const skills = profile.skills.map(s => s.toLowerCase());
  const scored = jobs.flatMap(job => {
    const place = hiringLocation(job.location, profile.country, job.title ?? '');
    if (place === 'closed') return [];
    const title = words(job.title ?? '');
    const text = `${job.title} ${(job.skills ?? []).join(' ')} ${job.description ?? ''}`.toLowerCase();
    const titleFit = Math.max(0, ...wanted.map(x => x.filter(w => title.has(w)).length / x.length));
    const skillFit = Math.min(6, skills.filter(s => text.includes(s)).length) / 6;
    const level = LEVELS.indexOf(job.level);
    const levelFit = level < 0 ? 0.5 : 1 - Math.min(2, Math.abs(level - LEVELS.indexOf(profile.level))) / 2;
    const days = (Date.now() - new Date(job.posted_at ?? 0).getTime()) / 86_400_000;
    return [{ job, points: titleFit * 45 + skillFit * 30 + levelFit * 12 + (place === 'stated' ? 8 : 0) + (days < 30 ? 5 : 0) }];
  }).sort((a, b) => b.points - a.points);

  const openings = new Set<string>();
  const perCompany = new Map<string, number>();
  return scored.filter(({ job }) => {
    const company = String(job.company ?? '').toLowerCase();
    const opening = `${company}|${String(job.title).toLowerCase()}`;
    const count = perCompany.get(company) ?? 0;
    if (openings.has(opening) || (company && count >= 3)) return false;
    openings.add(opening);
    perCompany.set(company, count + 1);
    return true;
  }).slice(0, RANKED).map(x => x.job);
}

// ── Reading them with the AI ───────────────────────────────────────────

/** The start of an ad says what the job is, the requirements say who gets it. */
export function keyParts(description: string): string {
  const text = normalizeJobDescription(description);
  if (text.length <= 1_800) return text;
  const at = text.search(/\b(?:requirements|qualifications|what you(?:'|’)ll (?:need|bring)|what we(?:'|’)re looking for|who you are|you have|your profile|about you|must have)\b/i);
  return at > 600 ? `${text.slice(0, 600)}\n[…]\n${text.slice(at, at + 1_200)}` : text.slice(0, 1_800);
}

const SYSTEM = `${VOICE}

Your task: score how well each job fits the person in the CV, the way an experienced recruiter would when deciding who to call.

For each job give four whole numbers:
- skills, 0 to 40: how many of the must-have skills and duties the CV proves, not just mentions.
- experience, 0 to 30: years and seniority. A job clearly above or below their level gets under 12.
- field, 0 to 20: same kind of work and industry as they have done.
- location, 0 to 10: whether someone in their country can be hired. 10 if the ad says so, 5 if it does not say, 0 if it asks for residence, a work permit or office days elsewhere.
Use the whole range. A job that insists on a language, licence or degree the CV does not show totals under 45. A job they would lose in the first screening totals under 45. Only a job they could start tomorrow totals above 85.

why: one or two reasons, each naming something real in the CV and what in the job it answers. Under 18 words each.
gaps: up to two skills, tools or kinds of experience the job asks for and the CV does not show. Under 14 words each. Not steps in the application, such as trying the product. Empty when there is none.
If the employer's name is hidden, do not guess it. Answer for every job, using its n.`;

export async function matchJobs(
  profile: RiveProfile,
  { userId, seePaid, seeCompany, config, refund }: { userId: string; seePaid: boolean; seeCompany: boolean; config: AiConfig; refund?: () => Promise<void> },
): Promise<RiveMatch[]> {
  const [found, applied] = await Promise.all([
    findJobs(profile, seeCompany),
    createAdminSupabaseClient().from('applications').select('job_id').eq('user_id', userId).limit(500),
  ]);
  const done = new Set((applied.data ?? []).map((a: { job_id: string }) => a.job_id));
  const jobs = shortlist(found.filter(job => !done.has(job.id)), profile)
    // An ad without a location must not be passed off as worldwide.
    .map(job => ({
      ...transformRecommendedJob(job, seePaid, seeCompany), location: job.location?.trim() || 'Remote',
      hide: (text: string) => seeCompany ? text : scrubCompanyIdentity(text, job.company),
    }));
  if (jobs.length === 0) { await refund?.(); return []; }

  const cv = quoted(profileText(profile)).slice(0, 9_000);
  const batches = Array.from({ length: Math.ceil(jobs.length / BATCH) }, (_, i) => jobs.slice(i * BATCH, (i + 1) * BATCH));
  const answers = await Promise.allSettled(batches.map(async (batch, b) => {
    const ads = batch.map((job, i) => `<job n="${b * BATCH + i + 1}">\nTitle: ${quoted(job.title)}\nLevel: ${job.level}. Type: ${job.type}. Location: ${quoted(job.location)}.\n${quoted(job.hide(keyParts(job.description)))}\n</job>`);
    const { jobs: scored } = await completeJson({
      tool: 'match', system: SYSTEM, schema: rankingSchema, config, maxTokens: 6_000, timeoutMs: 60_000,
      prompt: `<cv>\n${cv}\nLives in: ${quoted(profile.country || 'not stated')}\n</cv>\n\n${ads.join('\n\n')}\n\nScore these ${batch.length} jobs.`,
    });
    // Only the jobs this request was about.
    return scored.filter(s => s.n > b * BATCH && s.n <= b * BATCH + batch.length);
  }));
  const good = answers.filter(a => a.status === 'fulfilled');
  if (good.length === 0) throw (answers[0] as PromiseRejectedResult).reason;

  const scores = new Map(good.flatMap(a => a.value).map(s => [s.n, s]));
  return jobs.flatMap((job, i): RiveMatch[] => {
    const s = scores.get(i + 1);
    if (!s) return [];
    const score = s.skills + s.experience + s.field + s.location;
    if (score < WORTH_SHOWING) return [];
    return [{
      id: job.id, title: job.title, company: job.company, companyHidden: !seeCompany, logo: job.logo,
      location: job.location, locationStated: hiringLocation(job.location, profile.country, job.title ?? '') === 'stated',
      type: job.type, level: job.level, category: job.category,
      salaryMin: job.salaryMin, salaryMax: job.salaryMax, currency: job.currency, posted: job.posted,
      score, why: s.why.map(job.hide), gaps: s.gaps.map(job.hide),
    }];
  }).sort((a, b) => b.score - a.score).slice(0, SHOWN);
}
