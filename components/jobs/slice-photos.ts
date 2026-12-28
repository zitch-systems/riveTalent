// The photo behind each job listing page and each job. A page about a place
// shows that place and its local time; a page about a kind of work shows a
// workplace. Files are in public/images, credits in public/images/CREDITS.md.
import { CITIES as LANDING_CITIES, cityScene, type PlaceScene } from '@/components/home/landing/cities';

export interface SlicePhoto extends PlaceScene {
  /** Places only: whose clock to show, and how the sentence names it. */
  clock?: { timeZone: string; place: string };
}

export type SliceKind = 'country' | 'city' | 'timezone' | 'region' | 'category' | 'skill' | 'industry';

// Cities on the job pages that are not in the landing page's pickers.
const CITY_TINTS: Record<string, string> = {
  'abidjan': '#818883', 'addis-ababa': '#93a3b5', 'algiers': '#3b6e7c', 'buenos-aires': '#7c7e7b', 'casablanca': '#727b82',
  'dakar': '#6b6861', 'dar-es-salaam': '#898781', 'durban': '#92989b', 'gaborone': '#adadad', 'harare': '#7f7a79',
  'johannesburg': '#83858c', 'kampala': '#a59089', 'karachi': '#332925', 'mauritius': '#97a29d', 'mexico-city': '#7a898a',
  'mombasa': '#758186', 'sidi-bou-said': '#8a9ba5', 'victoria-falls': '#5f7482', 'yaounde': '#958a7c',
};

const SCENES = {
  'blue-desks': '#878f9a', 'glass-fins': '#66a3cf', 'glass-office': '#726b63', 'glass-roof': '#6898c4', 'home-study-wide': '#99897b',
  'earth': '#4c4e5c', 'kigali-boulevard': '#7a8b8f', 'library': '#8a756a', 'meeting-room': '#949291', 'office-night': '#335459', 'sea-desk': '#9aa6b3', 'window-desk': '#9e9d91',
};

const WORK = {
  data: '#848b94', design: '#84796e', engineering: '#604d36', finance: '#7e928a', marketing: '#238d98', operations: '#b4b3ae', people: '#958f8e', sales: '#56595d',
};

const city = (slug: string, timeZone?: string, place?: string): SlicePhoto => ({
  ...cityScene(LANDING_CITIES.find(c => c.slug === slug) ?? { slug, tint: CITY_TINTS[slug] }),
  ...(timeZone && place ? { clock: { timeZone, place } } : {}),
});
const scene = (name: keyof typeof SCENES, position?: string): SlicePhoto => ({ src: `/images/scenes/${name}.jpg`, tint: SCENES[name], position });
const work = (name: keyof typeof WORK, position?: string): SlicePhoto => ({ src: `/images/work/${name}.jpg`, tint: WORK[name], position });

// Skills share a few workplaces, by the kind of work.
const BACK_END = scene('home-study-wide', 'object-[30%_50%]');
const FRONT_END = work('engineering', 'object-[50%_30%]');
const MOBILE = scene('glass-office', 'object-[45%_50%]');
const CLOUD = scene('office-night');
const DATA = work('data', 'object-[50%_35%]');
const WRITING = work('marketing', 'object-[50%_30%]');

const PHOTOS: Record<SliceKind, Record<string, SlicePhoto>> = {
  // The country's own clock where it keeps one time; its city's where it does not.
  country: {
    'nigeria': city('lagos', 'Africa/Lagos', 'Nigeria'),
    'south-africa': city('cape-town', 'Africa/Johannesburg', 'South Africa'),
    'kenya': city('nairobi', 'Africa/Nairobi', 'Kenya'),
    'ghana': city('accra', 'Africa/Accra', 'Ghana'),
    'egypt': city('cairo', 'Africa/Cairo', 'Egypt'),
    'morocco': city('casablanca', 'Africa/Casablanca', 'Morocco'),
    'rwanda': city('kigali', 'Africa/Kigali', 'Rwanda'),
    'uganda': city('kampala', 'Africa/Kampala', 'Uganda'),
    'india': city('mumbai', 'Asia/Kolkata', 'India'),
    'philippines': city('manila', 'Asia/Manila', 'the Philippines'),
    'pakistan': city('karachi', 'Asia/Karachi', 'Pakistan'),
    'brazil': city('sao-paulo', 'America/Sao_Paulo', 'São Paulo'),
    'mexico': city('mexico-city', 'America/Mexico_City', 'Mexico City'),
    'argentina': city('buenos-aires', 'America/Argentina/Buenos_Aires', 'Argentina'),
    'worldwide': scene('sea-desk'),
    'tunisia': city('sidi-bou-said', 'Africa/Tunis', 'Tunisia'),
    'algeria': city('algiers', 'Africa/Algiers', 'Algeria'),
    'senegal': city('dakar', 'Africa/Dakar', 'Senegal'),
    'ethiopia': city('addis-ababa', 'Africa/Addis_Ababa', 'Ethiopia'),
    'ivory-coast': city('abidjan', 'Africa/Abidjan', 'Ivory Coast'),
    'tanzania': city('dar-es-salaam', 'Africa/Dar_es_Salaam', 'Tanzania'),
    'zimbabwe': city('harare', 'Africa/Harare', 'Zimbabwe'),
    'zambia': city('victoria-falls', 'Africa/Lusaka', 'Zambia'),
    'cameroon': city('yaounde', 'Africa/Douala', 'Cameroon'),
    'botswana': city('gaborone', 'Africa/Gaborone', 'Botswana'),
    'mauritius': city('mauritius', 'Indian/Mauritius', 'Mauritius'),
    'usa': city('new-york', 'America/New_York', 'New York'),
    'uk': city('london', 'Europe/London', 'the UK'),
    'canada': city('toronto', 'America/Toronto', 'Toronto'),
    'germany': city('berlin', 'Europe/Berlin', 'Germany'),
  },
  city: {
    'lagos': city('lagos', 'Africa/Lagos', 'Lagos'),
    'abuja': city('abuja', 'Africa/Lagos', 'Abuja'),
    // No licensed photo of Port Harcourt yet, so it gets a plain workplace.
    'port-harcourt': scene('window-desk'),
    'nairobi': city('nairobi', 'Africa/Nairobi', 'Nairobi'),
    'mombasa': city('mombasa', 'Africa/Nairobi', 'Mombasa'),
    'cape-town': city('cape-town', 'Africa/Johannesburg', 'Cape Town'),
    'johannesburg': city('johannesburg', 'Africa/Johannesburg', 'Johannesburg'),
    'durban': city('durban', 'Africa/Johannesburg', 'Durban'),
    'accra': city('accra', 'Africa/Accra', 'Accra'),
    'cairo': city('cairo', 'Africa/Cairo', 'Cairo'),
    'casablanca': city('casablanca', 'Africa/Casablanca', 'Casablanca'),
    'kampala': city('kampala', 'Africa/Kampala', 'Kampala'),
    'kigali': city('kigali', 'Africa/Kigali', 'Kigali'),
    'addis-ababa': city('addis-ababa', 'Africa/Addis_Ababa', 'Addis Ababa'),
    'dar-es-salaam': city('dar-es-salaam', 'Africa/Dar_es_Salaam', 'Dar es Salaam'),
  },
  timezone: {
    'wat': city('lagos', 'Africa/Lagos', 'Lagos'),
    'eat': city('nairobi', 'Africa/Nairobi', 'Nairobi'),
    'sast': city('cape-town', 'Africa/Johannesburg', 'Cape Town'),
    'gmt': city('accra', 'Africa/Accra', 'Accra'),
    'cet': city('berlin', 'Europe/Berlin', 'Berlin'),
    'est': city('new-york', 'America/New_York', 'New York'),
    'pst': city('san-francisco', 'America/Los_Angeles', 'San Francisco'),
  },
  region: {
    'africa': scene('kigali-boulevard'),
    'europe': city('amsterdam'),
    'americas': city('sao-paulo'),
    'asia': city('singapore'),
    'middle-east': city('dubai'),
    'worldwide': scene('sea-desk'),
  },
  category: {
    'engineering': FRONT_END,
    'design': work('design'),
    'marketing': WRITING,
    'finance': work('finance'),
    'sales': work('sales'),
    'data': DATA,
    'hr': work('people'),
    'product': scene('blue-desks'),
    'legal': scene('library', 'object-[40%_30%]'),
    'operations': work('operations'),
  },
  skill: {
    ...Object.fromEntries(['react', 'typescript', 'vue', 'angular', 'svelte', 'nextjs'].map(s => [s, FRONT_END])),
    ...Object.fromEntries(['node', 'python', 'django', 'rails', 'go', 'rust', 'java', 'nestjs', 'fastapi', 'scala', 'elixir', 'csharp', 'ruby', 'php', 'graphql'].map(s => [s, BACK_END])),
    ...Object.fromEntries(['kotlin', 'swift', 'flutter', 'react-native'].map(s => [s, MOBILE])),
    ...Object.fromEntries(['devops', 'aws', 'kubernetes', 'terraform', 'docker', 'gcp', 'azure', 'cybersecurity'].map(s => [s, CLOUD])),
    ...Object.fromEntries(['sql', 'postgres', 'mongodb', 'redis', 'data-engineering', 'machine-learning'].map(s => [s, DATA])),
    ...Object.fromEntries(['seo', 'content', 'copywriting'].map(s => [s, WRITING])),
    'figma': work('design'),
    'sales-dev': work('sales'),
  },
  industry: {
    'finance': work('finance'),
    'fintech': scene('glass-fins'),
    'crypto': scene('office-night'),
    'ai': DATA,
    'saas': scene('blue-desks'),
    'ecommerce': work('operations'),
    'healthtech': scene('window-desk'),
    'edtech': scene('library', 'object-[40%_30%]'),
    'climate': scene('glass-roof'),
    'gaming': WRITING,
    'agency': scene('meeting-room', 'object-[46%_50%]'),
  },
};

export function slicePhoto(kind: SliceKind, slug: string): SlicePhoto | undefined {
  return PHOTOS[kind][slug];
}

/* ── One job ────────────────────────────────────────────────────────────── */

// The country each photographed city is in, by country slug.
const COUNTRY_OF: Record<string, string> = {
  'lagos': 'nigeria', 'abuja': 'nigeria', 'accra': 'ghana', 'nairobi': 'kenya', 'mombasa': 'kenya', 'kigali': 'rwanda', 'kampala': 'uganda',
  'cape-town': 'south-africa', 'johannesburg': 'south-africa', 'durban': 'south-africa', 'cairo': 'egypt', 'casablanca': 'morocco',
  'addis-ababa': 'ethiopia', 'dar-es-salaam': 'tanzania', 'london': 'uk', 'berlin': 'germany', 'amsterdam': 'netherlands',
  'new-york': 'usa', 'san-francisco': 'usa', 'toronto': 'canada', 'sao-paulo': 'brazil', 'dubai': 'uae', 'mumbai': 'india',
  'singapore': 'singapore', 'manila': 'philippines',
};

// How listings write a place, longest first, where it is not simply the slug.
const NAMES: Record<string, string[]> = {
  'usa': ['united states of america', 'united states', 'usa', 'us'],
  'uk': ['united kingdom', 'great britain', 'uk'],
  'uae': ['united arab emirates', 'uae'],
  'ivory-coast': ['ivory coast', 'cote divoire'],
  'new-york': ['new york city', 'new york ny', 'new york', 'nyc'],
  'san-francisco': ['san francisco bay area ca', 'san francisco bay area', 'san francisco california', 'san francisco ca', 'san francisco'],
  'toronto': ['toronto ontario', 'toronto on', 'toronto', 'ontario'],
};

// Words that can stand beside a place without naming a second one.
const AROUND = new Set('remote hybrid onsite on site only based in the anywhere within from home office hq state city greater metro area england utc gmt'.split(' '));

const CITY_PHOTOS: Record<string, SlicePhoto> = {
  ...Object.fromEntries(LANDING_CITIES.map(c => [c.slug, city(c.slug, c.timeZone, c.name)])),
  ...PHOTOS.city,
};

/** Every role that states it hires worldwide shows the whole Earth. */
export const EARTH = scene('earth', 'object-[50%_38%]');
const WORLDWIDE = /^(remote )?(worldwide|(work from )?anywhere)( remote)?$/;

/**
 * The place a listing names, when it names exactly one we have a photo of.
 * Anything else in the text ("London, Ontario", "Kenya or Ghana", "New
 * Mexico") means no match, so a job never shows the wrong place or clock.
 */
function placePhoto(location: string): SlicePhoto | undefined {
  let rest = location.normalize('NFD').replace(/[\u0300-\u036f.'’]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
  if (WORLDWIDE.test(rest)) return EARTH;
  const take = (slug: string) => (NAMES[slug] ?? [slug.replace(/-/g, ' ')]).some(name => {
    const without = rest.replace(new RegExp(`\\b${name}\\b`, 'g'), ' ');
    const found = without !== rest;
    rest = without;
    return found;
  });
  const citySlug = Object.keys(COUNTRY_OF).find(take);
  const countrySlug = citySlug ? undefined : Object.keys(PHOTOS.country).find(slug => slug !== 'worldwide' && take(slug));
  if (citySlug) take(COUNTRY_OF[citySlug]);
  if (rest.split(' ').some(word => word && !AROUND.has(word))) return undefined;
  return citySlug ? CITY_PHOTOS[citySlug] : countrySlug ? PHOTOS.country[countrySlug] : undefined;
}

/** The photo for one job: the place it names, else its kind of work. */
export function jobPhoto(category: string, location = ''): SlicePhoto {
  return placePhoto(location) ?? PHOTOS.category[category] ?? scene('sea-desk');
}
