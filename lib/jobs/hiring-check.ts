// lib/jobs/hiring-check.ts — fills in where each live job hires from.
//
// Two passes, both run by /api/cron/hiring:
// 1. Rules: read the location text of unchecked jobs, and the title where the
//    location names no place (hiring-countries.ts), and save the answer.
//    Cheap; does the bulk of the work.
// 2. AI: for remote jobs whose location says nothing, and for ads that talk
//    about visas or relocation in words the strict database pattern ignores,
//    ask a small model to read the ad. A few dozen ads per run.
import { AiError, complete as completeWithAi, type AiConfig } from '@/lib/ai/provider';
import { BULK_AI_MODELS } from '@/lib/ai/models';
import { hiringFromJob, joinLabels, type HiringScope } from './hiring-countries';
import { REGIONS, countryName, isCountryCode } from './hiring-geo';

type Rpc = { rpc(name: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> };

export interface BacklogRow {
  id: string; location: string | null; workplace_type: string | null; mentions_support: boolean;
  /** Sent by the database function from its second version on. */
  title?: string | null;
}
export interface HiringRow {
  id: string; location: string | null; scope: HiringScope; countries: string[]; label: string | null; ai_needed: boolean;
}

/** The answer from each job's location and title, and whether the AI should read the ad too. */
export function planHiringRows(rows: BacklogRow[]): HiringRow[] {
  return rows.map(r => {
    const answer = hiringFromJob(r.location, r.title);
    const remoteUnknown = r.workplace_type === 'remote' && answer.scope === 'unknown';
    return {
      id: r.id, location: r.location, scope: answer.scope, countries: answer.countries, label: answer.label,
      ai_needed: remoteUnknown || r.mentions_support === true,
    };
  });
}

export interface RulesResult { read: number; written: number; done: boolean; error: string | null }

// One write of 500 rows took up to 7.8 s on the live database, next to its 8 s
// statement limit, while other jobs were busy with the same table. 100 rows
// keeps each write well under it; the total work per run stays the same.
const WRITE_CHUNK = 100;

/** Works through the unchecked jobs, newest first, within a time and batch limit. */
export async function runRulesPass(
  db: Rpc,
  { batch = 1000, writeChunk = WRITE_CHUNK, maxBatches = 5, budgetMs = 45_000 } = {},
): Promise<RulesResult> {
  const started = Date.now();
  const result: RulesResult = { read: 0, written: 0, done: false, error: null };
  for (let n = 0; n < maxBatches && Date.now() - started < budgetMs; n++) {
    const { data, error } = await db.rpc('jobs_hiring_backlog', { p_limit: batch });
    if (error) return { ...result, error: error.message };
    const rows = (data ?? []) as BacklogRow[];
    result.read += rows.length;
    if (rows.length === 0) return { ...result, done: true };

    let writtenNow = 0;
    const plan = planHiringRows(rows);
    for (let i = 0; i < plan.length; i += writeChunk) {
      const res = await db.rpc('apply_job_hiring', { p_rows: plan.slice(i, i + writeChunk) });
      if (res.error) return { ...result, error: res.error.message };
      writtenNow += Number(res.data) || 0;
    }
    result.written += writtenNow;
    if (rows.length < batch) return { ...result, done: true };
    // Every row changed under us (or the write refused them): try again next run.
    if (writtenNow === 0) return result;
  }
  return result;
}

const REGION_LABELS = REGIONS.map(r => r.label);

/** The JSON the AI must answer with. Claude is held to it; other providers are asked. */
export const AI_SHAPE = {
  type: 'object',
  additionalProperties: false,
  required: ['jobs'],
  properties: {
    jobs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['job', 'hires_from', 'countries', 'regions', 'relocation', 'visa'],
        properties: {
          job: { type: 'integer' },
          hires_from: { type: 'string', enum: ['worldwide', 'countries', 'not_stated'] },
          countries: { type: 'array', items: { type: 'string' } },
          regions: { type: 'array', items: { type: 'string', enum: REGION_LABELS } },
          relocation: { type: 'boolean' },
          visa: { type: 'boolean' },
        },
      },
    },
  },
} as const;

const SYSTEM = [
  'You read job ads and say where the employer will hire people from, and what help with moving the ad offers.',
  'Answer only from the ad text. Never guess from the company name or where it is based.',
  'hires_from: "worldwide" only when the ad says people can work from anywhere or from any country.',
  '"countries" when the ad names the countries or regions people must live or be allowed to work in.',
  '"not_stated" when the ad does not say. A time zone or working-hours overlap on its own is not a country limit: answer "not_stated" for it.',
  'countries: ISO 3166-1 alpha-2 codes, for example US, GB, NG. regions: only from the allowed list.',
  'relocation: true only if the employer offers to pay for or help with moving. visa: true only if the employer offers to sponsor a visa or work permit.',
  'Phrases such as "no visa sponsorship", "must already have the right to work" or "relocation not provided" mean false.',
  `Allowed regions: ${REGION_LABELS.join(', ')}.`,
  'Return one entry per job, numbered as given.',
].join('\n');

export interface QueueRow {
  id: string; title: string | null; location: string | null; workplace_type: string | null;
  hiring_scope: string | null; description: string | null; desc_md5: string;
}
export interface AiRow {
  id: string; desc_md5: string; scope: HiringScope; countries: string[]; label: string | null; relocation: boolean; visa: boolean;
}

function prompt(jobs: QueueRow[]): string {
  return jobs.map((j, i) => [
    `Job ${i + 1}`,
    `Title: ${j.title ?? ''}`,
    `Location given: ${j.location ?? 'none'}`,
    `Ad:\n${(j.description ?? '').slice(0, 6000)}`,
  ].join('\n')).join('\n\n---\n\n');
}

const NOTHING = { scope: 'unknown' as const, countries: [], label: null, relocation: false, visa: false };

/** Checks the AI's answer and maps it back to the jobs by their number. */
export function readAiAnswer(text: string, jobs: Pick<QueueRow, 'id' | 'desc_md5'>[]): AiRow[] {
  const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  const entries: any[] = Array.isArray(json?.jobs) ? json.jobs : [];
  return jobs.map((job, i) => {
    const e = entries.find(x => Number(x?.job) === i + 1);
    const base = { id: job.id, desc_md5: job.desc_md5 };
    if (!e) return { ...base, ...NOTHING };
    const offers = { relocation: e.relocation === true, visa: e.visa === true };
    if (e.hires_from === 'worldwide') return { ...base, scope: 'worldwide', countries: [], label: 'Worldwide', ...offers };
    if (e.hires_from !== 'countries') return { ...base, ...NOTHING, ...offers };

    const regions = REGIONS.filter(r => Array.isArray(e.regions) && e.regions.includes(r.label));
    const named = (Array.isArray(e.countries) ? e.countries : [])
      .map((c: unknown) => String(c).trim().toUpperCase())
      .filter(isCountryCode);
    const inRegions = new Set(regions.flatMap(r => r.countries));
    const countries = Array.from(new Set([...regions.flatMap(r => r.countries), ...named])).sort();
    if (countries.length === 0) return { ...base, ...NOTHING, ...offers };
    const label = joinLabels([...regions.map(r => r.label), ...named.filter((c: string) => !inRegions.has(c)).map(countryName)]);
    return { ...base, scope: 'listed', countries, label, ...offers };
  });
}

export interface AiPassResult { checked: number; skipped: 'no-provider' | 'no-time' | null; error: string | null }

/** Reads a few ads with the AI and saves what it finds. */
export async function runAiPass(
  db: Rpc,
  {
    config, complete = completeWithAi, limit = 24, perCall = 8, budgetMs = 40_000,
  }: { config: AiConfig | null; complete?: typeof completeWithAi; limit?: number; perCall?: number; budgetMs?: number },
): Promise<AiPassResult> {
  if (!config) return { checked: 0, skipped: 'no-provider', error: null };
  if (budgetMs <= 0) return { checked: 0, skipped: 'no-time', error: null };
  const claude = config.providerId === 'claude';
  const ai: AiConfig = claude ? { ...config, model: BULK_AI_MODELS.claude } : config;

  const { data, error } = await db.rpc('jobs_ai_queue', { p_limit: limit });
  if (error) return { checked: 0, skipped: null, error: error.message };
  const queue = (data ?? []) as QueueRow[];

  // One call for a group of ads. Null: the AI answered but not usefully
  // (declined, cut off, not JSON). An error from the service itself (a rate
  // limit, an outage, a bad key) is thrown, so the ads wait for the next run.
  const ask = async (group: QueueRow[]): Promise<AiRow[] | null> => {
    try {
      const text = await complete({
        system: SYSTEM, prompt: prompt(group), maxTokens: 2000 + 250 * group.length, timeoutMs: 30_000,
        config: ai, tool: 'hiring-check', ...(claude && { shape: AI_SHAPE }),
      });
      return readAiAnswer(text, group);
    } catch (err) {
      if ((err instanceof AiError && err.status === undefined) || err instanceof SyntaxError) return null;
      throw err;
    }
  };

  const started = Date.now();
  let checked = 0;
  for (let i = 0; i < queue.length && Date.now() - started < budgetMs; i += perCall) {
    const group = queue.slice(i, i + perCall);
    let rows: AiRow[] = [];
    try {
      const answered = await ask(group);
      if (answered) rows = answered;
      else {
        // Ask about each ad on its own, so one ad the AI will not read does not
        // write off the others. An ad it still cannot read is recorded as
        // "not stated", so it is not paid for again every run.
        for (const job of group) {
          // Out of time: save what is answered, the rest waits for the next run.
          if (Date.now() - started >= budgetMs) break;
          rows.push(...((group.length > 1 ? await ask([job]) : null) ?? [{ id: job.id, desc_md5: job.desc_md5, ...NOTHING }]));
        }
      }
    } catch (err: any) {
      return { checked, skipped: null, error: err?.message ?? String(err) };
    }
    const saved = await db.rpc('apply_job_ai_checks', { p_rows: rows });
    if (saved.error) return { checked, skipped: null, error: saved.error.message };
    checked += Number(saved.data) || 0;
  }
  return { checked, skipped: null, error: null };
}
