// The cities a visitor can put in the hero rings, and the places behind the
// "Jobs by country" windows. Each photo in public/images/cities shows the
// named place, and cities/night holds the same city after dark (credits in
// public/images/CREDITS.md). `jobs` points at an existing listing page: a
// country page where one exists, else its region.
export type CityRegion = 'Africa' | 'Europe' | 'Americas' | 'Asia and the Gulf';

export interface City {
  slug: string;
  name: string;
  timeZone: string;
  region: CityRegion;
  /** Average colour of the photo, shown until it loads. */
  tint: string;
  /** The same for the city's after-dark photo, where it has one. */
  night?: string;
  /** How much blue the day photo needs behind the hero clock, from 0 to 1. */
  sky: number;
  /** The hero has a closer crop of its own by day (cities/ring), with open sky behind the clock. */
  ring?: true;
  /** What tiles and page headers keep in frame, as an object-position class. */
  position?: string;
  /** How people there say hello, the usual way first. Short, and in letters the page's font has. */
  hello: string[];
  jobs: { href: string; place: string };
}

const country = (slug: string, place: string) => ({ href: `/jobs/country/${slug}`, place });
const region = (slug: string, place: string) => ({ href: `/jobs/region/${slug}`, place });

export const CITIES: City[] = [
  { slug: 'lagos',         name: 'Lagos',         timeZone: 'Africa/Lagos',        region: 'Africa',            tint: '#a1bcc5', night: '#4e325c', sky: 0.9,  hello: ['Báwo ni?', 'How far?', 'Ndewo!'], jobs: country('nigeria', 'Nigeria'), ring: true, position: 'object-[50%_64%]' },
  { slug: 'abuja',         name: 'Abuja',         timeZone: 'Africa/Lagos',        region: 'Africa',            tint: '#747d80',                   sky: 0.45, hello: ['Sannu!', 'How far?', 'Báwo ni?'], jobs: country('nigeria', 'Nigeria') },
  { slug: 'accra',         name: 'Accra',         timeZone: 'Africa/Accra',        region: 'Africa',            tint: '#446b8b',                   sky: 0.95, hello: ['Akwaaba!', 'Ete sen?'], jobs: country('ghana', 'Ghana') },
  { slug: 'nairobi',       name: 'Nairobi',       timeZone: 'Africa/Nairobi',      region: 'Africa',            tint: '#736258', night: '#5c717f', sky: 0.8,  hello: ['Habari!', 'Sasa?', 'Niaje?'], jobs: country('kenya', 'Kenya') },
  { slug: 'kigali',        name: 'Kigali',        timeZone: 'Africa/Kigali',       region: 'Africa',            tint: '#597a88',                   sky: 0.9,  hello: ['Muraho!', 'Amakuru?'], jobs: country('rwanda', 'Rwanda') },
  { slug: 'cape-town',     name: 'Cape Town',     timeZone: 'Africa/Johannesburg', region: 'Africa',            tint: '#61778d', night: '#48463e', sky: 0.3,  hello: ['Molo!', 'Howzit!', 'Hallo!'], jobs: country('south-africa', 'South Africa') },
  { slug: 'cairo',         name: 'Cairo',         timeZone: 'Africa/Cairo',        region: 'Africa',            tint: '#9f8a76', night: '#76583e', sky: 0.8,  hello: ['Ahlan!', 'Salam!'], jobs: country('egypt', 'Egypt') },
  { slug: 'london',        name: 'London',        timeZone: 'Europe/London',       region: 'Europe',            tint: '#7d929e', night: '#2c394b', sky: 0.85, hello: ['Hello!', 'Hiya!', 'Alright?'], jobs: country('uk', 'the UK'), ring: true, position: 'object-[62%_58%]' },
  { slug: 'berlin',        name: 'Berlin',        timeZone: 'Europe/Berlin',       region: 'Europe',            tint: '#908f8b', night: '#403235', sky: 0.9,  hello: ['Hallo!', 'Guten Tag!', 'Hi!'], jobs: country('germany', 'Germany') },
  { slug: 'amsterdam',     name: 'Amsterdam',     timeZone: 'Europe/Amsterdam',    region: 'Europe',            tint: '#685e60', night: '#4a3f2f', sky: 0.75, hello: ['Hoi!', 'Hallo!'], jobs: region('europe', 'Europe') },
  { slug: 'new-york',      name: 'New York',      timeZone: 'America/New_York',    region: 'Americas',          tint: '#61777f', night: '#2d3135', sky: 0.55, hello: ['Hey!', 'Hi there!'], jobs: country('usa', 'the US') },
  { slug: 'san-francisco', name: 'San Francisco', timeZone: 'America/Los_Angeles', region: 'Americas',          tint: '#b1b9ba', night: '#343c49', sky: 0.85, hello: ['Hey!', 'Hi there!'], jobs: country('usa', 'the US') },
  { slug: 'toronto',       name: 'Toronto',       timeZone: 'America/Toronto',     region: 'Americas',          tint: '#6e8cad', night: '#23213a', sky: 0.7,  hello: ['Hi!', 'Bonjour!', 'Hey!'], jobs: country('canada', 'Canada') },
  { slug: 'sao-paulo',     name: 'São Paulo',     timeZone: 'America/Sao_Paulo',   region: 'Americas',          tint: '#7b7977', night: '#575754', sky: 0.9,  hello: ['Olá!', 'Oi!', 'E aí?'], jobs: country('brazil', 'Brazil') },
  { slug: 'dubai',         name: 'Dubai',         timeZone: 'Asia/Dubai',          region: 'Asia and the Gulf', tint: '#6d7685', night: '#232a3d', sky: 0.65, hello: ['Marhaba!', 'Ahlan!'], jobs: region('middle-east', 'the Middle East') },
  { slug: 'mumbai',        name: 'Mumbai',        timeZone: 'Asia/Kolkata',        region: 'Asia and the Gulf', tint: '#759599', night: '#3e3f44', sky: 0.8,  hello: ['Namaste!', 'Namaskar!'], jobs: country('india', 'India') },
  { slug: 'singapore',     name: 'Singapore',     timeZone: 'Asia/Singapore',      region: 'Asia and the Gulf', tint: '#8fa095', night: '#826c67', sky: 1,    hello: ['Hello!', 'Ni hao!', 'Apa khabar?', 'Vanakkam!'], jobs: region('asia', 'Asia') },
  { slug: 'manila',        name: 'Manila',        timeZone: 'Asia/Manila',         region: 'Asia and the Gulf', tint: '#91a8ab', night: '#433a40', sky: 0.95, hello: ['Kumusta!', 'Hello po!'], jobs: country('philippines', 'the Philippines') },
];

export const REGIONS: CityRegion[] = ['Africa', 'Europe', 'Americas', 'Asia and the Gulf'];

export const DEFAULT_HERE = 'lagos';
export const DEFAULT_THERE = 'london';

export function findCity(slug: string): City {
  return CITIES.find(c => c.slug === slug) ?? CITIES[0];
}

/** A photo of a place, and the one to use after dark there if it has one. */
export interface PlaceScene {
  src: string;
  /** Average colour, shown until the photo loads. */
  tint: string;
  /** An object-position class for the day photo. */
  position?: string;
  night?: { src: string; tint: string };
}

export function cityScene({ slug, tint, night, position }: Pick<City, 'slug' | 'tint' | 'night' | 'position'>): PlaceScene {
  return {
    src: `/images/cities/${slug}.jpg`,
    tint,
    ...(position ? { position } : {}),
    ...(night ? { night: { src: `/images/cities/night/${slug}.jpg`, tint: night } } : {}),
  };
}

/** The same place framed for the hero rings. */
export function ringScene(city: City): PlaceScene {
  return city.ring ? { ...cityScene(city), src: `/images/cities/ring/${city.slug}.jpg`, position: undefined } : cityScene(city);
}

/** The first listed city that keeps the visitor's time zone, if there is one. */
export function cityForTimeZone(timeZone: string): City | undefined {
  // Older browsers still report India's zone under its former name.
  const zone = timeZone === 'Asia/Calcutta' ? 'Asia/Kolkata' : timeZone;
  return CITIES.find(c => c.timeZone === zone);
}
