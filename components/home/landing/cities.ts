// The cities a visitor can put in the hero rings, and the places behind the
// "Jobs by country" windows. Each photo in public/images/cities shows the
// named place (credits in public/images/CREDITS.md). `jobs` points at an
// existing listing page: a country page where one exists, else its region.
export type CityRegion = 'Africa' | 'Europe' | 'Americas' | 'Asia and the Gulf';

export interface City {
  slug: string;
  name: string;
  timeZone: string;
  region: CityRegion;
  /** Average colour of the photo, shown until it loads. */
  tint: string;
  jobs: { href: string; place: string };
}

const country = (slug: string, place: string) => ({ href: `/jobs/country/${slug}`, place });
const region = (slug: string, place: string) => ({ href: `/jobs/region/${slug}`, place });

export const CITIES: City[] = [
  { slug: 'lagos',         name: 'Lagos',         timeZone: 'Africa/Lagos',        region: 'Africa',            tint: '#9f9a95', jobs: country('nigeria', 'Nigeria') },
  { slug: 'abuja',         name: 'Abuja',         timeZone: 'Africa/Lagos',        region: 'Africa',            tint: '#747d80', jobs: country('nigeria', 'Nigeria') },
  { slug: 'accra',         name: 'Accra',         timeZone: 'Africa/Accra',        region: 'Africa',            tint: '#446b8b', jobs: country('ghana', 'Ghana') },
  { slug: 'nairobi',       name: 'Nairobi',       timeZone: 'Africa/Nairobi',      region: 'Africa',            tint: '#736258', jobs: country('kenya', 'Kenya') },
  { slug: 'kigali',        name: 'Kigali',        timeZone: 'Africa/Kigali',       region: 'Africa',            tint: '#597a88', jobs: country('rwanda', 'Rwanda') },
  { slug: 'cape-town',     name: 'Cape Town',     timeZone: 'Africa/Johannesburg', region: 'Africa',            tint: '#61778d', jobs: country('south-africa', 'South Africa') },
  { slug: 'cairo',         name: 'Cairo',         timeZone: 'Africa/Cairo',        region: 'Africa',            tint: '#9f8a76', jobs: country('egypt', 'Egypt') },
  { slug: 'london',        name: 'London',        timeZone: 'Europe/London',       region: 'Europe',            tint: '#778582', jobs: country('uk', 'the UK') },
  { slug: 'berlin',        name: 'Berlin',        timeZone: 'Europe/Berlin',       region: 'Europe',            tint: '#908f8b', jobs: country('germany', 'Germany') },
  { slug: 'amsterdam',     name: 'Amsterdam',     timeZone: 'Europe/Amsterdam',    region: 'Europe',            tint: '#685e60', jobs: region('europe', 'Europe') },
  { slug: 'new-york',      name: 'New York',      timeZone: 'America/New_York',    region: 'Americas',          tint: '#61777f', jobs: country('usa', 'the US') },
  { slug: 'san-francisco', name: 'San Francisco', timeZone: 'America/Los_Angeles', region: 'Americas',          tint: '#b1b9ba', jobs: country('usa', 'the US') },
  { slug: 'toronto',       name: 'Toronto',       timeZone: 'America/Toronto',     region: 'Americas',          tint: '#6e8cad', jobs: country('canada', 'Canada') },
  { slug: 'sao-paulo',     name: 'São Paulo',     timeZone: 'America/Sao_Paulo',   region: 'Americas',          tint: '#7b7977', jobs: country('brazil', 'Brazil') },
  { slug: 'dubai',         name: 'Dubai',         timeZone: 'Asia/Dubai',          region: 'Asia and the Gulf', tint: '#6d7685', jobs: region('middle-east', 'the Middle East') },
  { slug: 'mumbai',        name: 'Mumbai',        timeZone: 'Asia/Kolkata',        region: 'Asia and the Gulf', tint: '#759599', jobs: country('india', 'India') },
  { slug: 'singapore',     name: 'Singapore',     timeZone: 'Asia/Singapore',      region: 'Asia and the Gulf', tint: '#8fa095', jobs: region('asia', 'Asia') },
  { slug: 'manila',        name: 'Manila',        timeZone: 'Asia/Manila',         region: 'Asia and the Gulf', tint: '#91a8ab', jobs: country('philippines', 'the Philippines') },
];

export const REGIONS: CityRegion[] = ['Africa', 'Europe', 'Americas', 'Asia and the Gulf'];

export const DEFAULT_HERE = 'lagos';
export const DEFAULT_THERE = 'london';

export function findCity(slug: string): City {
  return CITIES.find(c => c.slug === slug) ?? CITIES[0];
}

export function cityPhoto(slug: string): string {
  return `/images/cities/${slug}.jpg`;
}

/** The first listed city that keeps the visitor's time zone, if there is one. */
export function cityForTimeZone(timeZone: string): City | undefined {
  // Older browsers still report India's zone under its former name.
  const zone = timeZone === 'Asia/Calcutta' ? 'Asia/Kolkata' : timeZone;
  return CITIES.find(c => c.timeZone === zone);
}
