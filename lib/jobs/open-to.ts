// lib/jobs/open-to.ts — the countries people can pick in "Open to people in…",
// and whether a job's stored hiring answer includes one. Kept free of the
// location tables in hiring-geo.ts so job cards can use it in the browser.

export type ApplyAnswer = 'yes' | 'no' | 'unknown';

/** Can someone who lives in `code` apply? */
export function canApplyFrom(answer: { scope: string | null; countries: string[] | null } | null | undefined, code: string): ApplyAnswer {
  if (!answer || !answer.scope || answer.scope === 'unknown') return 'unknown';
  if (answer.scope === 'worldwide') return 'yes';
  return (answer.countries ?? []).includes(code) ? 'yes' : 'no';
}

/** Countries people can pick in "Open to people in…". Slugs match /jobs/country. */
export interface OpenToCountry { slug: string; code: string; name: string; group: string }

export const OPEN_TO_COUNTRIES: OpenToCountry[] = [
  { slug: 'nigeria', code: 'NG', name: 'Nigeria', group: 'Africa' },
  { slug: 'ghana', code: 'GH', name: 'Ghana', group: 'Africa' },
  { slug: 'kenya', code: 'KE', name: 'Kenya', group: 'Africa' },
  { slug: 'south-africa', code: 'ZA', name: 'South Africa', group: 'Africa' },
  { slug: 'egypt', code: 'EG', name: 'Egypt', group: 'Africa' },
  { slug: 'ethiopia', code: 'ET', name: 'Ethiopia', group: 'Africa' },
  { slug: 'tanzania', code: 'TZ', name: 'Tanzania', group: 'Africa' },
  { slug: 'uganda', code: 'UG', name: 'Uganda', group: 'Africa' },
  { slug: 'rwanda', code: 'RW', name: 'Rwanda', group: 'Africa' },
  { slug: 'senegal', code: 'SN', name: 'Senegal', group: 'Africa' },
  { slug: 'cameroon', code: 'CM', name: 'Cameroon', group: 'Africa' },
  { slug: 'morocco', code: 'MA', name: 'Morocco', group: 'Africa' },
  { slug: 'ivory-coast', code: 'CI', name: 'Côte d’Ivoire', group: 'Africa' },
  { slug: 'zimbabwe', code: 'ZW', name: 'Zimbabwe', group: 'Africa' },
  { slug: 'zambia', code: 'ZM', name: 'Zambia', group: 'Africa' },
  { slug: 'us', code: 'US', name: 'United States', group: 'Americas' },
  { slug: 'canada', code: 'CA', name: 'Canada', group: 'Americas' },
  { slug: 'brazil', code: 'BR', name: 'Brazil', group: 'Americas' },
  { slug: 'mexico', code: 'MX', name: 'Mexico', group: 'Americas' },
  { slug: 'colombia', code: 'CO', name: 'Colombia', group: 'Americas' },
  { slug: 'argentina', code: 'AR', name: 'Argentina', group: 'Americas' },
  { slug: 'uk', code: 'GB', name: 'United Kingdom', group: 'Europe' },
  { slug: 'ireland', code: 'IE', name: 'Ireland', group: 'Europe' },
  { slug: 'germany', code: 'DE', name: 'Germany', group: 'Europe' },
  { slug: 'france', code: 'FR', name: 'France', group: 'Europe' },
  { slug: 'netherlands', code: 'NL', name: 'Netherlands', group: 'Europe' },
  { slug: 'spain', code: 'ES', name: 'Spain', group: 'Europe' },
  { slug: 'portugal', code: 'PT', name: 'Portugal', group: 'Europe' },
  { slug: 'poland', code: 'PL', name: 'Poland', group: 'Europe' },
  { slug: 'sweden', code: 'SE', name: 'Sweden', group: 'Europe' },
  { slug: 'india', code: 'IN', name: 'India', group: 'Asia-Pacific' },
  { slug: 'pakistan', code: 'PK', name: 'Pakistan', group: 'Asia-Pacific' },
  { slug: 'bangladesh', code: 'BD', name: 'Bangladesh', group: 'Asia-Pacific' },
  { slug: 'philippines', code: 'PH', name: 'Philippines', group: 'Asia-Pacific' },
  { slug: 'indonesia', code: 'ID', name: 'Indonesia', group: 'Asia-Pacific' },
  { slug: 'vietnam', code: 'VN', name: 'Vietnam', group: 'Asia-Pacific' },
  { slug: 'singapore', code: 'SG', name: 'Singapore', group: 'Asia-Pacific' },
  { slug: 'australia', code: 'AU', name: 'Australia', group: 'Asia-Pacific' },
  { slug: 'uae', code: 'AE', name: 'United Arab Emirates', group: 'Middle East' },
  { slug: 'saudi-arabia', code: 'SA', name: 'Saudi Arabia', group: 'Middle East' },
  { slug: 'turkey', code: 'TR', name: 'Türkiye', group: 'Middle East' },
];

const BY_SLUG = new Map(OPEN_TO_COUNTRIES.map(c => [c.slug, c.code]));

/** The country code behind a `from=` value, or null when it is not one we offer. */
export function openToCode(slug: string | null | undefined): string | null {
  return slug ? BY_SLUG.get(slug) ?? null : null;
}

export function openToSlug(code: string): string | null {
  return OPEN_TO_COUNTRIES.find(c => c.code === code)?.slug ?? null;
}

export function openToCountry(slug: string | null | undefined): OpenToCountry | null {
  return OPEN_TO_COUNTRIES.find(c => c.slug === slug) ?? null;
}

/** Where the visitor said they live, kept in this browser only. */
export const SAVED_COUNTRY_KEY = 'rt-from';
