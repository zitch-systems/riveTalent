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
  cityCountry, countryName, isCountryCode, normalise, termsByFirstWord, type PlaceTerm,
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

// ---------------------------------------------------------------------------
// Places named in a job title. Many ads give "Anywhere" or nothing as the
// location and put the real limit in the title: "Marketing Manager (remote US)",
// "Customer Success Manager, APAC". The title is read only where the location
// does not name a place, and only a part of the title that is about nothing
// but the place counts, so "India Growth Lead" or "Engineer (Turkey Operations)"
// add nothing.

// Words that may stand next to a place in a title: "(Remote, US Eastern Time)".
const TITLE_FILLER = new Set([
  'remote', 'remotely', 'fully', 'hybrid', 'onsite', 'on', 'site', 'office', 'home', 'based', 'only', 'in', 'within',
  'across', 'from', 'the', 'and', 'or', 'first', 'friendly', 'virtual', 'distributed', 'resident', 'residents',
  'citizen', 'citizens', 'time', 'timezone', 'timezones', 'zone', 'zones', 'tz', 'hours', 'hrs',
  'est', 'edt', 'cst', 'cdt', 'mst', 'mdt', 'pst', 'pdt', 'et', 'ct', 'mt', 'pt', 'cet', 'cest', 'gmt', 'bst', 'utc',
  'eastern', 'central', 'mountain', 'pacific', 'east', 'west', 'north', 'south', 'coast', 'midwest',
  'northeast', 'northwest', 'southeast', 'southwest',
]);

// "English (US)", "Spanish-Mexico" and "EN-US" name a language, not where to live.
const LANGUAGES = [
  'english|spanish|portuguese|french|german|italian|dutch|chinese|mandarin|cantonese|japanese|korean|arabic|hindi',
  'russian|turkish|polish|swedish|norwegian|danish|finnish|icelandic|vietnamese|thai|indonesian|malay|tagalog|filipino',
  'hebrew|greek|czech|slovak|slovenian|croatian|serbian|bulgarian|romanian|hungarian|ukrainian|estonian|latvian',
  'lithuanian|catalan|bengali|urdu|punjabi|gujarati|marathi|tamil|telugu|kannada|malayalam|nepali|sinhala|burmese',
  'khmer|lao|mongolian|kazakh|uzbek|azerbaijani|armenian|persian|farsi|swahili|amharic|yoruba|igbo|hausa|zulu|afrikaans',
].join('|');
// A short bracket right after the language, unless it says how or where to work:
// "English/Spanish (Remote, US)" is about the place.
const LANGUAGE_VARIANT = new RegExp(
  `\\b(${LANGUAGES})(?:\\s*[([](?!\\s*(?:remote|based|hybrid|on-?site|work))[^)\\]]{1,20}[)\\]]|[-_][a-z]+)`, 'gi');
const LOCALE_CODE = /\b(?:en|es|pt|fr|de|it|nl|zh|ja|ko|ar)[-_][a-z]{2}\b/gi;

// "100% remote Worldwide - LATAM timezone" is open to anyone: the time zone is
// about working hours. "Global" and "International" are left out: they are
// often part of the job's name ("Global Account Director, EMEA").
const TITLE_WORLDWIDE = /\b(?:worldwide|world wide|anywhere|any location|any country|all countries|location independent)\b/;

// How a title is cut into parts, tried in turn while a part is not only a place:
// "Sales Lead - Asia-Pacific", "Engineer, Platform (EMEA)", "Manager-US Remote".
// Commas come second so "London, ON" stays together.
const TITLE_SPLITS = [/\s*[|–—]\s*|\s+(?:[-:/]|in)\s+/i, /\s*[,;]\s*/, /-/];

/** The place terms in a part of a title, or null if the part says anything else. */
function placeOnly(part: string): PlaceTerm[] | null {
  const words = normalise(part).split(' ').filter(Boolean);
  const capitals = new Set(part.match(/\b[A-Z]{2}\b/g) ?? []);
  const index = termsByFirstWord();
  const hits: PlaceTerm[] = [];
  let state: { code: string; country: string } | null = null;
  for (let i = 0; i < words.length;) {
    const hit = index.get(words[i])?.find(t => t.words.every((w, k) => words[i + k] === w));
    if (hit) { hits.push(hit); i += hit.words.length; continue; }
    const code = words[i].toUpperCase();
    if (capitals.has(code) && (US_STATE_CODES.has(code) || CA_PROVINCE_CODES.has(code))) {
      state = { code, country: US_STATE_CODES.has(code) ? 'US' : 'CA' };
    } else if (!TITLE_FILLER.has(words[i]) && !/^\d+$/.test(words[i])) {
      return null;
    }
    i += 1;
  }
  if (hits.length === 0) return null;
  // "us" in small letters is a word: "Grow with us".
  if (hits.some(h => h.term === 'us' || h.term === 'the us') && !/\bU\.?S\b/.test(part)) return null;
  if (!state) return hits;
  // "Dublin, OH" is in Ohio and "London, ON" in Ontario; "Berlin, DE" is Germany.
  const { code, country } = state;
  return hits.map(h => h.kind !== 'city' || h.countries.includes(code) ? h : { ...h, countries: [country], label: countryName(country) });
}

/** The places in each part of a title that is only about a place. */
function placesInPart(part: string, level = 0): PlaceTerm[][] {
  const whole = placeOnly(part);
  if (whole) return [/\bbased\b/i.test(part) ? narrowest(whole) : whole];
  const split = TITLE_SPLITS[level];
  if (!split) return [];
  const pieces = part.split(split).map(p => p.trim()).filter(Boolean);
  return pieces.length < 2 ? placesInPart(part, level + 1) : pieces.flatMap(p => placesInPart(p, level + 1));
}

/** Drops a region when a country inside it is named too: in the same part, or in the others given. */
function narrowest(hits: PlaceTerm[], others: PlaceTerm[] = hits): PlaceTerm[] {
  const countries = others.filter(h => h.kind === 'country');
  return hits.filter(h => h.kind !== 'region' || !countries.some(c => c.countries.every(code => h.countries.includes(code))));
}

/** Where a candidate may live, from a place the job title sets apart, or null if it names none. */
export function placeInTitle(title: string | null | undefined): HiringAnswer | null {
  const raw = (title ?? '').replace(LANGUAGE_VARIANT, '$1').replace(LOCALE_CODE, ' ').trim();
  const norm = normalise(raw);
  if (!norm || EXCLUDES.test(norm)) return null;
  if (TITLE_WORLDWIDE.test(norm.replace(/\banywhere (?:in|within|across)\b/g, ''))) return null;
  const bracketed: string[] = [];
  const outside = raw.replace(/[([]([^)\]]*)[)\]]/g, (_, inner: string) => { bracketed.push(inner); return ' | '; });
  const parts = [...bracketed, outside].flatMap(part => placesInPart(part));
  if (parts.length === 0) return null;

  // "APAC (Based in India)" and "MENA (Saudi Arabia)": a country set apart from
  // the region is where the role is. "Middle East & Turkey" keeps both.
  const hits = parts.flatMap((part, i) => narrowest(part, parts.filter((_, j) => j !== i).flat()));
  const named = hits.filter(h => h.kind !== 'city');
  const used = named.length > 0 ? named : hits;
  return { scope: 'listed', countries: sorted(used.map(h => h.countries)), label: joinLabels(used.map(h => h.label)) };
}

/** Where a candidate may live, from the location of a job ad and, where that names no place, its title. */
export function hiringFromJob(location: string | null | undefined, title: string | null | undefined): HiringAnswer {
  const fromLocation = hiringFromLocation(location);
  if (fromLocation.scope === 'listed') return fromLocation;
  // "Remote, excluding Germany" with "(Europe)" in the title: leave it to the AI check.
  if (EXCLUDES.test(normalise(location ?? ''))) return fromLocation;
  return placeInTitle(title) ?? fromLocation;
}

/** The hiring answer for a job row: the stored one, or read from its location and title until the check has run. */
export function jobHiring(row: { location?: string | null; title?: string | null; hiring_scope?: string | null; hiring_countries?: string[] | null; hiring_label?: string | null }) {
  const stored = row.hiring_scope === 'worldwide' || row.hiring_scope === 'listed' || row.hiring_scope === 'unknown';
  const answer = stored
    ? { scope: row.hiring_scope as HiringScope, countries: row.hiring_countries ?? [], label: row.hiring_label ?? null }
    : hiringFromJob(row.location, row.title);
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
