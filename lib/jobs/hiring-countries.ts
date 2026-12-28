// lib/jobs/hiring-countries.ts — "Can I apply from my country?"
//
// Reads the location a job ad gives and works out where a candidate may live:
// worldwide, a list of countries, or not stated. The answer is stored on each
// job (hiring_scope, hiring_countries, hiring_label) by the hiring check
// (lib/jobs/hiring-check.ts), and the jobs page filters on it.
//
// It errs on the side of "not stated": telling someone a job is open to them
// when it is not wastes their time, so a bare "Remote", a state name that is
// also a country, or a two-letter code on its own stays unknown.
import {
  AU_STATE_CODES, CA_PROVINCE_CODES, US_STATE_CODES, WORLDWIDE,
  cityCountry, countryName, isCountryCode, normalise, termsByFirstWord,
} from './hiring-geo';

export type HiringScope = 'worldwide' | 'listed' | 'unknown';

export interface HiringAnswer {
  scope: HiringScope;
  /** ISO 3166-1 alpha-2 codes, sorted. Empty unless scope is 'listed'. */
  countries: string[];
  /** Short words for people: "Europe", "United States and Canada", "Worldwide". */
  label: string | null;
}

const UNKNOWN: HiringAnswer = { scope: 'unknown', countries: [], label: null };

// Upper-case words that name a country or region on their own.
const CODE_WORDS: Record<string, string> = {
  USA: 'US', 'U.S.': 'US', 'U.S.A.': 'US', US: 'US', UK: 'GB', UAE: 'AE', KSA: 'SA',
};

/** One ad can name several places: "Southaven, MS; Memphis, TN", "US/Canada", "CA or Remote". */
function locations(raw: string): string[] {
  return raw.split(/\s*[;|•/]\s*|\s+or\s+/).map(s => s.trim()).filter(Boolean);
}

/** Pieces of one place, split on commas, brackets, dashes and "and". */
function segments(place: string): string[] {
  return place
    .split(/\s*(?:[,()]|\s[-–—]\s|\band\b|&)\s*/)
    .map(s => s.trim())
    .filter(Boolean);
}

// Words that say how someone works, not where: dropped before reading codes, so
// "Hybrid - Boston, MA" reads as "Boston, MA".
const WORK_WORDS = /^(?:fully remote|remote|remote first|hybrid|on-?site|in[- ]office|office|home[- ]based|work from home|wfh)$/i;

/** Countries named by codes in the original letters: "Austin, TX, US", "Berlin, DE". */
function countriesFromCodes(raw: string): string[] {
  const found = new Set<string>();
  for (const place of locations(raw)) {
    const parts = segments(place).filter(part => !WORK_WORDS.test(part));
    for (const part of parts) {
      const word = CODE_WORDS[part];
      if (word) found.add(word);
      if (AU_STATE_CODES.has(part)) found.add('AU');
    }

    const last = parts.at(-1) ?? '';
    if (parts.length < 2 || !/^[A-Z]{2}$/.test(last)) continue;
    const before = parts[parts.length - 2];
    // A region code and then the country: "Toronto, ON, CA", "Austin, TX, US", "Bengaluru, KA, IN".
    if ((/^[A-Z]{2}$/.test(before) && !CODE_WORDS[before]) || CA_PROVINCE_CODES.has(before) || AU_STATE_CODES.has(before)) {
      if (isCountryCode(last)) found.add(last);
      continue;
    }
    const city = cityCountry(before);
    if (US_STATE_CODES.has(last)) {
      // "Berlin, DE" and "Munich, Bavaria, DE" are Germany; "Wilmington, DE"
      // and "Remote, US - Atlanta, GA" are US states. "A, B, CO" with nothing
      // else to go on could be Colorado or Colombia, so it adds nothing.
      const cityOf = parts.slice(0, -1).map(cityCountry).find(Boolean);
      if (cityOf === last) found.add(last);
      else if (parts.length === 2 || city === 'US' || parts.some(part => CODE_WORDS[part] === 'US')) found.add('US');
    } else if (city) {
      // "Belo Horizonte, MG" is Minas Gerais in Brazil, not Madagascar.
      found.add(city);
    } else if (isCountryCode(last)) {
      found.add(last);
    }
  }
  return Array.from(found);
}

interface TextHits { region: string[][]; country: string[][]; city: string[][]; labels: { kind: string; label: string }[] }

/** Countries, regions and cities named in words, longest names first. */
function placesInWords(norm: string): TextHits {
  const words = norm.split(' ').filter(Boolean);
  const index = termsByFirstWord();
  const hits: TextHits = { region: [], country: [], city: [], labels: [] };
  for (let i = 0; i < words.length;) {
    const candidates = index.get(words[i]);
    const hit = candidates?.find(t => t.words.every((w, k) => words[i + k] === w));
    if (!hit) { i += 1; continue; }
    hits[hit.kind].push(hit.countries);
    hits.labels.push({ kind: hit.kind, label: hit.label });
    i += hit.words.length;
  }
  return hits;
}

/** "A and B", "A, B and C", "A, B and 3 more". */
export function joinLabels(labels: string[]): string | null {
  const unique = Array.from(new Set(labels));
  if (unique.length === 0) return null;
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return `${unique[0]} and ${unique[1]}`;
  if (unique.length === 3) return `${unique[0]}, ${unique[1]} and ${unique[2]}`;
  return `${unique[0]}, ${unique[1]} and ${unique.length - 2} more`;
}

const EXCLUDES = /\b(?:except|excluding|excludes?|excluded|exclusions?|not|outside|other than|non)\b/;

const sorted = (lists: string[][]) => Array.from(new Set(lists.flat())).sort();

/** Where a candidate may live, from the location text of a job ad. */
export function hiringFromLocation(location: string | null | undefined): HiringAnswer {
  const raw = (location ?? '').trim();
  if (!raw) return UNKNOWN;
  const norm = normalise(raw);
  // "Remote, excluding India" names India to rule it out: the AI check reads those.
  if (EXCLUDES.test(norm)) return UNKNOWN;
  const codes = countriesFromCodes(raw);
  const words = placesInWords(norm);

  const named = [...words.region, ...words.country, codes];
  if (named.some(list => list.length > 0)) {
    // Labels in the order the ad gives them; codes only when no word named the place.
    const labels = words.labels.filter(l => l.kind !== 'city').map(l => l.label);
    const inWords = new Set([...words.region, ...words.country].flat());
    const fromCodes = codes.filter(c => !inWords.has(c)).map(countryName);
    return { scope: 'listed', countries: sorted(named), label: joinLabels([...labels, ...fromCodes]) };
  }
  if (WORLDWIDE.test(norm)) {
    // "Global HQ, London" is an office, not an open door: leave it to the AI check.
    return words.city.length > 0 ? UNKNOWN : { scope: 'worldwide', countries: [], label: 'Worldwide' };
  }
  if (words.city.length > 0) {
    return {
      scope: 'listed',
      countries: sorted(words.city),
      label: joinLabels(words.labels.filter(l => l.kind === 'city').map(l => l.label)),
    };
  }
  return UNKNOWN;
}

/** The hiring answer for a job row: the stored one, or read from its location until the check has run. */
export function jobHiring(row: { location?: string | null; hiring_scope?: string | null; hiring_countries?: string[] | null; hiring_label?: string | null }) {
  const stored = row.hiring_scope === 'worldwide' || row.hiring_scope === 'listed' || row.hiring_scope === 'unknown';
  const answer = stored
    ? { scope: row.hiring_scope as HiringScope, countries: row.hiring_countries ?? [], label: row.hiring_label ?? null }
    : hiringFromLocation(row.location);
  return { hiringScope: answer.scope, hiringCountries: answer.countries, hiringLabel: answer.label };
}

/** One line for a job card or job page. */
export function hiringLabel(answer: Pick<HiringAnswer, 'scope' | 'label'> | null | undefined): string {
  if (answer?.scope === 'worldwide') return 'Hires worldwide';
  if (answer?.scope === 'listed' && answer.label) return `Hires in ${answer.label}`;
  return 'Hiring countries not stated';
}

// The country list and the yes/no check live in open-to.ts, small enough for the browser.
export { OPEN_TO_COUNTRIES, canApplyFrom, openToCode, openToSlug, type ApplyAnswer } from './open-to';
