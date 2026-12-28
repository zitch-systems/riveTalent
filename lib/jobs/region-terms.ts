// lib/jobs/region-terms.ts — single source of truth for the place filters:
// region and country (/jobs, /api/jobs, /jobs/country, /jobs/region,
// /jobs/city) and time zone (/jobs, /jobs/timezone). Every value a page or the
// filter UI can submit has a curated list here (country name, major cities,
// common spellings), so a filter and the landing page that links to it always
// list the same jobs.
//
// Terms match as WHOLE WORDS (see wordPattern below). The previous
// `location.ilike.%term%` matched inside words: "uk" listed Ukraine and
// Milwaukee, "india" listed Indianapolis, "est" listed Budapest and Seattle.
//
// Keep this in sync with the REGIONS + COUNTRIES + TIMEZONES option lists in
// components/jobs/JobsFiltersBar.tsx and with lib/seo-slices.ts.
export const REGION_TERMS: Record<string, string[]> = {
  // ── Regions ──────────────────────────────────────────────────────────
  africa:        ['africa','nigeria','lagos','abuja','ghana','accra','kenya','nairobi','south africa','johannesburg','cape town','egypt','cairo','ethiopia','morocco','casablanca','rwanda','kigali','uganda','kampala','tanzania','cameroon','senegal','tunisia','algeria','zimbabwe','zambia','botswana','mauritius','ivory coast'],
  europe:        ['europe','european union','eu','emea','uk','united kingdom','england','scotland','ireland','germany','france','netherlands','spain','italy','sweden','poland','portugal','belgium','austria','switzerland','denmark','norway','finland','czech republic','czechia','romania','greece','hungary'],
  americas:      ['americas','north america','south america','latin america','latam','united states','usa','us','canada','brazil','mexico','colombia','argentina','chile','peru','costa rica'],
  latam:         ['latin america','latam','brazil','mexico','colombia','argentina','chile','peru','costa rica','uruguay'],
  asia:          ['asia','apac','india','singapore','japan','china','hong kong','taiwan','korea','indonesia','vietnam','philippines','pakistan','malaysia','thailand','bangladesh','sri lanka'],
  'middle-east': ['middle east','mena','uae','united arab emirates','dubai','abu dhabi','saudi arabia','riyadh','qatar','doha','kuwait','bahrain','oman','muscat','amman','beirut','israel','tel aviv','turkey','istanbul'],
  // "Remote" alone says nothing about eligible countries. A US-only remote
  // opening must not appear in the worldwide filter.
  worldwide:     ['worldwide','work from anywhere'],

  // ── Africa ───────────────────────────────────────────────────────────
  nigeria:       ['nigeria','lagos','abuja','port harcourt'],
  ghana:         ['ghana','accra'],
  kenya:         ['kenya','nairobi'],
  'south-africa':['south africa','johannesburg','cape town','durban','pretoria'],
  egypt:         ['egypt','cairo','alexandria'],
  ethiopia:      ['ethiopia','addis ababa'],
  tanzania:      ['tanzania','dar es salaam','dodoma'],
  rwanda:        ['rwanda','kigali'],
  senegal:       ['senegal','dakar'],
  cameroon:      ['cameroon','douala','yaounde','yaoundé'],
  morocco:       ['morocco','casablanca','rabat','marrakech','tangier'],
  uganda:        ['uganda','kampala'],
  tunisia:       ['tunisia','tunis'],
  algeria:       ['algeria','algiers'],
  'ivory-coast': ['ivory coast',"cote d'ivoire","côte d'ivoire",'abidjan'],
  zimbabwe:      ['zimbabwe','harare'],
  zambia:        ['zambia','lusaka'],
  botswana:      ['botswana','gaborone'],
  mauritius:     ['mauritius','port louis'],

  // ── Americas ─────────────────────────────────────────────────────────
  us:            ['united states','usa','us','new york','san francisco','los angeles','chicago','austin'],
  canada:        ['canada','toronto','vancouver','montreal','ottawa'],
  brazil:        ['brazil','brasil','são paulo','sao paulo','rio de janeiro'],
  mexico:        ['mexico','méxico','mexico city','guadalajara','monterrey'],
  colombia:      ['colombia','bogota','bogotá','medellin','medellín'],
  argentina:     ['argentina','buenos aires','córdoba','cordoba'],

  // ── Europe ───────────────────────────────────────────────────────────
  uk:            ['uk','united kingdom','london','england','scotland','wales','manchester'],
  germany:       ['germany','deutschland','berlin','munich','münchen','hamburg','frankfurt'],
  france:        ['france','paris','lyon','marseille','toulouse'],
  netherlands:   ['netherlands','holland','amsterdam','rotterdam','the hague','utrecht'],
  spain:         ['spain','españa','espana','madrid','barcelona','valencia'],
  sweden:        ['sweden','sverige','stockholm','gothenburg','göteborg'],
  poland:        ['poland','polska','warsaw','warszawa','krakow','kraków','wroclaw'],
  portugal:      ['portugal','lisbon','lisboa','porto'],

  // ── Asia-Pacific ─────────────────────────────────────────────────────
  india:         ['india','bangalore','bengaluru','mumbai','delhi','hyderabad','pune','chennai'],
  singapore:     ['singapore'],
  australia:     ['australia','sydney','melbourne','brisbane','perth','canberra'],
  indonesia:     ['indonesia','jakarta','bali','surabaya'],
  philippines:   ['philippines','manila','cebu','davao'],
  pakistan:      ['pakistan','karachi','lahore','islamabad'],

  // ── Middle East ──────────────────────────────────────────────────────
  uae:           ['uae','united arab emirates','dubai','abu dhabi','emirates','sharjah'],
};

/** A plain word or phrase, or a pattern where a plain word would match the wrong thing. */
export type Term = string | RegExp;

// ── Time zones ─────────────────────────────────────────────────────────
// jobs.timezone is empty for every feed we import, so a time zone filter on
// that column listed nothing. The places that keep the time zone's hours are
// what a listing actually states.
export const TIMEZONE_TERMS: Record<string, Term[]> = {
  wat:  ['wat','west africa','nigeria','lagos','abuja','cameroon','benin','niger','gabon','angola','congo'],
  eat:  ['eat','east africa','kenya','nairobi','mombasa','uganda','kampala','tanzania','dar es salaam','ethiopia','addis ababa'],
  sast: ['sast','south africa','southern africa','johannesburg','cape town','durban','pretoria','botswana','zimbabwe','zambia','namibia','mozambique','rwanda','kigali'],
  gmt:  ['gmt','utc','uk','united kingdom','england','scotland','wales','london','manchester','ireland','dublin','portugal','lisbon','ghana','accra','senegal','dakar'],
  cet:  ['cet','central europe','germany','berlin','munich','hamburg','france','paris','spain','madrid','barcelona','italy','milan','rome','netherlands','amsterdam','belgium','brussels','austria','vienna','switzerland','zurich','poland','warsaw','krakow','sweden','stockholm','denmark','copenhagen','norway','oslo','czech republic','czechia','prague','hungary','budapest'],
  // Not "Grand Est", the French region around Strasbourg.
  est:  [/(?<!grand )est/,'edt','eastern time','east coast','new york','new jersey','boston','massachusetts','philadelphia','pennsylvania','washington dc','washington, dc','virginia','atlanta','miami','florida','north carolina','ohio','michigan','toronto','montreal','ottawa'],
  pst:  ['pst','pdt','pacific time','west coast','california','san francisco','los angeles','san diego','san jose','palo alto','mountain view','seattle','portland','oregon','las vegas','vancouver','british columbia'],
  ist:  ['ist','india','bangalore','bengaluru','mumbai','delhi','new delhi','hyderabad','pune','chennai','gurgaon','gurugram','noida'],
  // "Timezone flexible" in the filter.
  any:  ['worldwide','work from anywhere'],
};

// What may stand on either side of a word. Written out, and without the long
// dashes, because that is what the trigram indexes can use: with \m and \M they
// cannot look up a word of two letters, so "UK" read every job.
const EDGE = `[ ,;:./()|&+_"'·\\[\\]-]`;

/** A pattern that matches any of the terms as whole words, for Postgres (`~*`)
 *  and for JavaScript (with the "i" flag). */
export function wordPattern(terms: readonly Term[]): string {
  const words = terms.map(term =>
    term instanceof RegExp ? term.source : term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return `(^|${EDGE})(${words.join('|')})(${EDGE}|$)`;
}

// The indexes narrow a short pattern to the matching jobs, but a long one to
// most of the table, so a long list is matched a few words at a time.
const WORDS_LENGTH = 24;

/** A filter for `.or()`: the column has any of the terms as a whole word.
 *  Served by the trigram indexes on these three columns of jobs. */
export function anyWord(column: 'location' | 'title' | 'company', terms: readonly Term[]): string {
  const groups: Term[][] = [];
  let length = Infinity;
  for (const term of terms) {
    const size = (term instanceof RegExp ? term.source : term).length;
    if (length + size > WORDS_LENGTH) { groups.push([]); length = 0; }
    groups[groups.length - 1].push(term);
    length += size;
  }
  return groups
    .map(group => `${column}.imatch."${wordPattern(group).replace(/["\\]/g, '\\$&')}"`)
    .join(',');
}

/** Listings that say they hire anywhere. */
export const WORLDWIDE: readonly Term[] = REGION_TERMS.worldwide;

// Object.hasOwn: the key comes from the URL, so 'constructor' and friends must
// not resolve to something inherited.
function termsFor(lists: Record<string, Term[]>, key: string): readonly Term[] | null {
  return Object.hasOwn(lists, key) ? lists[key] : null;
}

/** What a location says for a region or country value, or null when it is not one we know. */
export function placeTerms(key: string): readonly Term[] | null {
  return termsFor(REGION_TERMS, key.toLowerCase());
}

/** What a location says for a time zone value ("EST"), or null when it is not one we know. */
export function timezoneTerms(key: string): readonly Term[] | null {
  return termsFor(TIMEZONE_TERMS, key.toLowerCase());
}

type LocationQuery<T> = {
  or: (filters: string) => T;
  ilike: (column: string, pattern: string) => T;
};

// A value outside the lists is matched as plain text, with the ILIKE wildcards
// escaped so it cannot widen the search.
function matchLocation<T extends LocationQuery<T>>(query: T, terms: readonly Term[] | null, value: string): T {
  if (terms) return query.or(anyWord('location', terms));
  return query.ilike('location', `%${value.replace(/[\\%_]/g, '\\$&').slice(0, 100)}%`);
}

/** Keeps the jobs whose location names a region or country. */
export function applyPlaceFilter<T extends LocationQuery<T>>(query: T, place: string): T {
  return place ? matchLocation(query, placeTerms(place), place) : query;
}

/** Keeps the jobs whose location is in a time zone. */
export function applyTimezoneFilter<T extends LocationQuery<T>>(query: T, timezone: string): T {
  return timezone ? matchLocation(query, timezoneTerms(timezone), timezone) : query;
}
