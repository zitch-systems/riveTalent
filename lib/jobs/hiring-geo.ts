// lib/jobs/hiring-geo.ts — place names behind "Can I apply from my country?".
//
// Countries are ISO 3166-1 alpha-2 codes (upper case). English names come from
// Intl.DisplayNames, so every country is known without a hand-kept list; the
// aliases below add the other spellings job ads use. Regions expand to the
// countries they cover, so "Europe" or "EMEA" in a job ad turns into the list
// of countries a candidate may live in.

const ISO =
  'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO ' +
  'FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO ' +
  'JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP ' +
  'MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW ' +
  'PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM ' +
  'TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW';
export const ISO_CODES: readonly string[] = ISO.split(' ');
const ISO_SET = new Set(ISO_CODES);
export const isCountryCode = (code: string) => ISO_SET.has(code);

// Short names for labels. Everything else uses the Intl name.
const SHORT_NAME: Record<string, string> = {
  US: 'United States', GB: 'United Kingdom', AE: 'UAE', CD: 'DR Congo', CG: 'Congo', CI: 'Ivory Coast',
  HK: 'Hong Kong', MO: 'Macau', MM: 'Myanmar', PS: 'Palestine', TR: 'Turkey', CZ: 'Czech Republic',
  BA: 'Bosnia and Herzegovina', XK: 'Kosovo', KR: 'South Korea', KP: 'North Korea',
};

let displayNames: Intl.DisplayNames | null = null;
export function countryName(code: string): string {
  if (SHORT_NAME[code]) return SHORT_NAME[code];
  try {
    displayNames ??= new Intl.DisplayNames(['en'], { type: 'region' });
    return displayNames.of(code) ?? code;
  } catch {
    return code;
  }
}

// Other spellings of country names, written the way normalise() leaves them.
const ALIASES: Record<string, string[]> = {
  US: ['us', 'united states', 'united states of america', 'usa', 'u s a', 'u s', 'america', 'the us', 'the usa', 'stateside', 'new england'],
  GB: ['united kingdom', 'uk', 'u k', 'great britain', 'britain', 'england', 'scotland', 'wales', 'northern ireland'],
  AE: ['uae', 'united arab emirates', 'emirates', 'u a e'],
  SA: ['ksa', 'saudi', 'kingdom of saudi arabia'],
  CD: ['dr congo', 'drc', 'democratic republic of the congo', 'congo kinshasa'],
  CG: ['republic of the congo', 'congo brazzaville'],
  CI: ['ivory coast', 'cote d ivoire', 'cote divoire'],
  MM: ['myanmar', 'burma'],
  HK: ['hong kong'],
  MO: ['macau', 'macao'],
  TR: ['turkey', 'turkiye'],
  CZ: ['czech republic', 'czechia'],
  BA: ['bosnia', 'bosnia and herzegovina'],
  KR: ['south korea', 'korea', 'republic of korea'],
  NL: ['netherlands', 'the netherlands', 'holland'],
  DE: ['germany', 'deutschland'],
  ES: ['spain', 'espana'],
  BR: ['brazil', 'brasil'],
  CH: ['switzerland', 'schweiz', 'suisse'],
  AT: ['austria', 'osterreich'],
  PL: ['poland', 'polska'],
  IT: ['italy', 'italia'],
  PS: ['palestine', 'palestinian territories'],
  SZ: ['eswatini', 'swaziland'],
  CV: ['cape verde', 'cabo verde'],
  MK: ['north macedonia', 'macedonia'],
  TT: ['trinidad and tobago', 'trinidad'],
  VN: ['vietnam', 'viet nam'],
  RU: ['russia', 'russian federation'],
  PH: ['philippines', 'the philippines'],
  NZ: ['new zealand', 'aotearoa'],
  IE: ['ireland', 'republic of ireland', 'leinster', 'munster'],
  CA: ['ontario', 'quebec', 'british columbia', 'alberta', 'nova scotia', 'manitoba', 'saskatchewan', 'new brunswick'],
  // Longer names win over the "wales" and "england" inside them.
  AU: ['new south wales', 'victoria australia', 'queensland', 'western australia', 'south australia', 'tasmania'],
};

// Words that look like country names but are not used that way in locations.
const SKIP_NAME = new Set(['jersey', 'guernsey', 'chad', 'georgia']);

const US_STATES: Record<string, string> = {
  AL: 'alabama', AK: 'alaska', AZ: 'arizona', AR: 'arkansas', CA: 'california', CO: 'colorado', CT: 'connecticut',
  DE: 'delaware', FL: 'florida', GA: 'georgia', HI: 'hawaii', ID: 'idaho', IL: 'illinois', IN: 'indiana', IA: 'iowa',
  KS: 'kansas', KY: 'kentucky', LA: 'louisiana', ME: 'maine', MD: 'maryland', MA: 'massachusetts', MI: 'michigan',
  MN: 'minnesota', MS: 'mississippi', MO: 'missouri', MT: 'montana', NE: 'nebraska', NV: 'nevada',
  NH: 'new hampshire', NJ: 'new jersey', NM: 'new mexico', NY: 'new york', NC: 'north carolina',
  ND: 'north dakota', OH: 'ohio', OK: 'oklahoma', OR: 'oregon', PA: 'pennsylvania', RI: 'rhode island',
  SC: 'south carolina', SD: 'south dakota', TN: 'tennessee', TX: 'texas', UT: 'utah', VT: 'vermont',
  VA: 'virginia', WA: 'washington', WV: 'west virginia', WI: 'wisconsin', WY: 'wyoming', DC: 'district of columbia',
};
export const US_STATE_CODES = new Set(Object.keys(US_STATES));
export const CA_PROVINCE_CODES = new Set(['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT']);
export const AU_STATE_CODES = new Set(['NSW', 'VIC', 'QLD', 'TAS', 'ACT']);
// "Georgia" and "Washington" alone are left out: the US state, the country and
// the city are all common, and a wrong guess would tell people a job is open to
// them when it is not. Atlanta, Seattle or a US code still place those jobs.

// Big cities job ads name without a country. Whole words only.
const CITIES: Record<string, string[]> = {
  US: ['new york city', 'nyc', 'san francisco', 'los angeles', 'chicago', 'austin', 'seattle', 'boston', 'atlanta',
    'denver', 'dallas', 'houston', 'miami', 'philadelphia', 'phoenix', 'san diego', 'san jose', 'washington dc',
    'washington d c', 'silicon valley', 'bay area', 'brooklyn', 'manhattan', 'nashville', 'charlotte', 'raleigh',
    'salt lake city', 'pittsburgh', 'minneapolis', 'detroit', 'portland', 'columbus', 'orlando', 'tampa',
    'las vegas', 'baltimore', 'st louis', 'kansas city', 'indianapolis', 'cincinnati', 'cleveland', 'sacramento',
    'palo alto', 'mountain view', 'menlo park', 'sunnyvale', 'cambridge ma', 'irvine', 'boulder', 'des moines'],
  CA: ['toronto', 'vancouver', 'montreal', 'ottawa', 'calgary', 'edmonton', 'waterloo', 'quebec city', 'winnipeg'],
  GB: ['london', 'manchester', 'edinburgh', 'glasgow', 'birmingham', 'bristol', 'leeds', 'belfast', 'cardiff',
    'liverpool', 'oxford'],
  IE: ['dublin', 'cork', 'galway'],
  DE: ['berlin', 'munich', 'munchen', 'hamburg', 'frankfurt', 'cologne', 'koln', 'stuttgart', 'dusseldorf', 'leipzig'],
  FR: ['paris', 'lyon', 'marseille', 'toulouse', 'nantes', 'lille', 'bordeaux'],
  NL: ['amsterdam', 'rotterdam', 'the hague', 'utrecht', 'eindhoven'],
  ES: ['madrid', 'barcelona', 'valencia', 'seville', 'malaga'],
  PT: ['lisbon', 'lisboa', 'porto'],
  IT: ['milan', 'milano', 'rome', 'roma', 'turin', 'torino'],
  CH: ['zurich', 'geneva', 'basel', 'lausanne'],
  AT: ['vienna', 'wien'],
  BE: ['brussels', 'antwerp'],
  SE: ['stockholm', 'gothenburg', 'malmo'],
  DK: ['copenhagen'],
  NO: ['oslo'],
  FI: ['helsinki', 'espoo', 'tampere'],
  PL: ['warsaw', 'warszawa', 'krakow', 'wroclaw', 'gdansk', 'poznan'],
  CZ: ['prague', 'praha', 'brno'],
  RO: ['bucharest', 'cluj napoca', 'cluj'],
  HU: ['budapest'],
  GR: ['athens'],
  UA: ['kyiv', 'kiev', 'lviv'],
  EE: ['tallinn'],
  LT: ['vilnius'],
  LV: ['riga'],
  RS: ['belgrade'],
  BG: ['sofia'],
  HR: ['zagreb'],
  TR: ['istanbul', 'ankara', 'izmir'],
  IL: ['tel aviv', 'jerusalem', 'haifa'],
  AE: ['dubai', 'abu dhabi', 'sharjah'],
  SA: ['riyadh', 'jeddah'],
  QA: ['doha'],
  KW: ['kuwait city'],
  BH: ['manama'],
  OM: ['muscat'],
  JO: ['amman'],
  LB: ['beirut'],
  EG: ['cairo', 'alexandria egypt', 'giza'],
  NG: ['lagos', 'abuja', 'port harcourt', 'ibadan', 'kano'],
  GH: ['accra', 'kumasi'],
  KE: ['nairobi', 'mombasa'],
  ZA: ['johannesburg', 'cape town', 'durban', 'pretoria'],
  ET: ['addis ababa'],
  GE: ['tbilisi'],
  TZ: ['dar es salaam', 'dodoma'],
  RW: ['kigali'],
  UG: ['kampala'],
  SN: ['dakar'],
  CM: ['douala', 'yaounde'],
  MA: ['casablanca', 'rabat', 'marrakech', 'tangier'],
  TN: ['tunis'],
  DZ: ['algiers'],
  CI: ['abidjan'],
  ZW: ['harare'],
  ZM: ['lusaka'],
  BW: ['gaborone'],
  MU: ['port louis'],
  IN: ['bangalore', 'bengaluru', 'mumbai', 'new delhi', 'delhi', 'hyderabad', 'pune', 'chennai', 'kolkata',
    'gurgaon', 'gurugram', 'noida', 'ahmedabad', 'jaipur', 'kochi'],
  PK: ['karachi', 'lahore', 'islamabad'],
  BD: ['dhaka'],
  LK: ['colombo'],
  SG: ['singapore'],
  MY: ['kuala lumpur'],
  ID: ['jakarta', 'bali'],
  TH: ['bangkok'],
  VN: ['ho chi minh city', 'hanoi'],
  PH: ['manila', 'cebu', 'makati', 'taguig'],
  JP: ['tokyo', 'osaka'],
  KR: ['seoul'],
  CN: ['beijing', 'shanghai', 'shenzhen', 'guangzhou'],
  TW: ['taipei'],
  AU: ['sydney', 'melbourne', 'brisbane', 'perth', 'adelaide', 'canberra'],
  NZ: ['auckland', 'wellington', 'christchurch'],
  BR: ['sao paulo', 'rio de janeiro', 'belo horizonte', 'curitiba', 'porto alegre', 'brasilia'],
  MX: ['mexico city', 'guadalajara', 'monterrey', 'ciudad de mexico', 'cdmx'],
  CO: ['bogota', 'medellin'],
  AR: ['buenos aires'],
  PE: ['lima'],
  UY: ['montevideo'],
  CR: ['san jose costa rica'],
};

const AFRICA = 'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW EH RE YT SH';
const NORTH_AFRICA = 'DZ EG LY MA TN SD EH';
const WEST_AFRICA = 'BJ BF CV CI GM GH GN GW LR ML MR NE NG SN SL TG';
const EAST_AFRICA = 'BI KM DJ ER ET KE MG MW MU MZ RW SC SO SS TZ UG ZM ZW';
const SOUTHERN_AFRICA = 'ZA NA BW LS SZ ZW ZM MZ MW AO';
const EUROPE = 'AL AD AT BY BE BA BG HR CY CZ DK EE FI FR DE GR HU IS IE IT XK LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA FO GI IM JE GG AX';
const EU = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE';
const EEA = `${EU} IS LI NO`;
const NORDICS = 'DK FI IS NO SE';
const DACH = 'DE AT CH';
const BENELUX = 'BE NL LU';
const CEE = 'BG HR CZ EE HU LV LT PL RO SK SI RS BA ME MK AL MD UA XK';
const MIDDLE_EAST = 'AE BH IL IQ IR JO KW LB OM PS QA SA SY TR YE';
const GCC = 'AE BH KW OM QA SA';
const NORTH_AMERICA = 'US CA MX';
const CENTRAL_AMERICA = 'BZ CR SV GT HN NI PA';
const SOUTH_AMERICA = 'AR BO BR CL CO EC GY PY PE SR UY VE';
const CARIBBEAN = 'AG BS BB CU DM DO GD HT JM KN LC VC TT PR';
const LATAM = 'AR BO BR CL CO CR CU DO EC SV GT HN MX NI PA PY PE PR UY VE';
const ASIA = 'AF BD BT BN KH CN HK IN ID JP KZ KG LA MO MY MV MN MM NP KP PK PH SG KR LK TW TJ TH TL TM UZ VN';
const SOUTHEAST_ASIA = 'BN KH ID LA MY MM PH SG TH TL VN';
const SOUTH_ASIA = 'AF BD BT IN MV NP PK LK';
const OCEANIA = 'AU NZ FJ PG SB VU WS TO KI FM MH NR PW TV';
const APAC = `AU NZ JP KR CN HK TW MO SG MY ID TH VN PH IN PK BD LK NP KH LA MM BN MN FJ PG`;

const codes = (...lists: string[]) => Array.from(new Set(lists.join(' ').split(/\s+/).filter(Boolean)));

export interface RegionDef { label: string; countries: string[]; terms: string[] }

// Order matters only for the label: the first region a job names is shown.
export const REGIONS: RegionDef[] = [
  { label: 'EMEA', countries: codes(EUROPE, MIDDLE_EAST, AFRICA), terms: ['emea', 'europe middle east and africa'] },
  { label: 'MENA', countries: codes(MIDDLE_EAST, NORTH_AFRICA, 'EG'), terms: ['mena', 'middle east and north africa'] },
  { label: 'Sub-Saharan Africa', countries: AFRICA.split(' ').filter(c => !'DZ EG LY MA TN EH'.includes(c)), terms: ['sub saharan africa', 'subsaharan africa', 'ssa'] },
  { label: 'West Africa', countries: codes(WEST_AFRICA), terms: ['west africa', 'western africa'] },
  { label: 'East Africa', countries: codes(EAST_AFRICA), terms: ['east africa', 'eastern africa'] },
  { label: 'North Africa', countries: codes(NORTH_AFRICA), terms: ['north africa', 'northern africa'] },
  { label: 'Southern Africa', countries: codes(SOUTHERN_AFRICA), terms: ['southern africa'] },
  { label: 'Africa', countries: codes(AFRICA), terms: ['africa', 'african', 'pan africa', 'pan african'] },
  { label: 'EU', countries: codes(EU), terms: ['eu', 'european union', 'eu member states', 'within the eu'] },
  { label: 'EEA', countries: codes(EEA), terms: ['eea', 'european economic area'] },
  { label: 'Nordics', countries: codes(NORDICS), terms: ['nordics', 'nordic', 'scandinavia'] },
  { label: 'DACH', countries: codes(DACH), terms: ['dach'] },
  { label: 'Benelux', countries: codes(BENELUX), terms: ['benelux'] },
  { label: 'UK and Ireland', countries: ['GB', 'IE'], terms: ['uk and ireland', 'uk ireland', 'uki'] },
  { label: 'Central and Eastern Europe', countries: codes(CEE), terms: ['cee', 'eastern europe', 'central europe', 'central and eastern europe', 'balkans'] },
  { label: 'Europe', countries: codes(EUROPE), terms: ['europe', 'european', 'western europe', 'european countries'] },
  { label: 'GCC', countries: codes(GCC), terms: ['gcc', 'gulf region', 'gulf countries', 'gulf states'] },
  { label: 'Middle East', countries: codes(MIDDLE_EAST), terms: ['middle east'] },
  { label: 'United States and Canada', countries: ['US', 'CA'], terms: ['us and canada', 'us canada', 'usa and canada', 'usa canada', 'canada and us', 'canada us', 'united states and canada'] },
  { label: 'North America', countries: codes(NORTH_AMERICA), terms: ['north america', 'na region'] },
  { label: 'Latin America', countries: codes(LATAM), terms: ['latin america', 'latam', 'lat am', 'latinoamerica'] },
  { label: 'South America', countries: codes(SOUTH_AMERICA), terms: ['south america'] },
  { label: 'Central America', countries: codes(CENTRAL_AMERICA), terms: ['central america'] },
  { label: 'Caribbean', countries: codes(CARIBBEAN), terms: ['caribbean'] },
  { label: 'Americas', countries: codes(NORTH_AMERICA, CENTRAL_AMERICA, SOUTH_AMERICA, CARIBBEAN), terms: ['americas', 'the americas'] },
  { label: 'Southeast Asia', countries: codes(SOUTHEAST_ASIA), terms: ['southeast asia', 'south east asia', 'sea region', 'asean'] },
  { label: 'South Asia', countries: codes(SOUTH_ASIA), terms: ['south asia'] },
  { label: 'APAC', countries: codes(APAC), terms: ['apac', 'asia pacific', 'asia pac', 'asiapac'] },
  { label: 'Asia', countries: codes(ASIA), terms: ['asia'] },
  { label: 'Australia and New Zealand', countries: ['AU', 'NZ'], terms: ['anz', 'australia and new zealand'] },
  { label: 'Oceania', countries: codes(OCEANIA), terms: ['oceania'] },
];

export const AFRICA_CODES: readonly string[] = codes(AFRICA);

/** Lower case, no accents, punctuation turned into spaces, single spaces. */
export function normalise(text: string): string {
  return text
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[’'`´]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export type PlaceKind = 'region' | 'country' | 'city';
export interface PlaceTerm { term: string; words: string[]; countries: string[]; label: string; kind: PlaceKind }

let termCache: PlaceTerm[] | null = null;

/** Every name we look for, longest first so "new jersey" wins over "jersey". */
export function placeTerms(): PlaceTerm[] {
  if (termCache) return termCache;
  const out = new Map<string, PlaceTerm>();
  const add = (term: string, countries: string[], label: string, kind: PlaceKind) => {
    const t = normalise(term);
    if (!t || out.has(t)) return;
    out.set(t, { term: t, words: t.split(' '), countries, label, kind });
  };
  for (const r of REGIONS) for (const t of r.terms) add(t, r.countries, r.label, 'region');
  for (const [code, list] of Object.entries(ALIASES)) for (const t of list) add(t, [code], countryName(code), 'country');
  for (const code of ISO_CODES) {
    const name = normalise(countryName(code));
    if (name && name !== code.toLowerCase() && !SKIP_NAME.has(name)) add(name, [code], countryName(code), 'country');
  }
  for (const name of Object.values(US_STATES)) {
    if (name !== 'georgia' && name !== 'washington') add(name, ['US'], countryName('US'), 'country');
  }
  for (const [code, list] of Object.entries(CITIES)) for (const t of list) add(t, [code], countryName(code), 'city');
  termCache = Array.from(out.values()).sort((a, b) => b.words.length - a.words.length || b.term.length - a.term.length);
  return termCache;
}

let firstWordIndex: Map<string, PlaceTerm[]> | null = null;

/** Terms grouped by their first word, longest first, for a fast left-to-right scan. */
export function termsByFirstWord(): Map<string, PlaceTerm[]> {
  if (firstWordIndex) return firstWordIndex;
  const index = new Map<string, PlaceTerm[]>();
  for (const t of placeTerms()) {
    const list = index.get(t.words[0]) ?? [];
    list.push(t);
    index.set(t.words[0], list);
  }
  firstWordIndex = index;
  return index;
}

/** City words for one country, used to read "Berlin, DE" as Germany, not Delaware. */
export function cityCountry(segment: string): string | null {
  const t = termsByFirstWord().get(normalise(segment).split(' ')[0] ?? '');
  const hit = t?.find(x => x.kind === 'city' && x.term === normalise(segment));
  return hit ? hit.countries[0] : null;
}

// Words meaning "you can live anywhere".
export const WORLDWIDE = /\b(worldwide|world wide|anywhere|globally|global|work from anywhere|any location|any country|all countries|international|internationally|location independent|fully distributed anywhere)\b/;
