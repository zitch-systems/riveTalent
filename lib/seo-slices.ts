// lib/seo-slices.ts
// Catalogue of "slices" the SEO landing pages cover. Each slice maps a slug
// (the URL piece) to a label + a PostgREST filter description. The generated
// listing pages (/jobs/category/[slug] etc.) use this to fetch matching jobs
// and to render seo-friendly titles + descriptions.

export const CATEGORIES = [
  { slug: 'engineering', label: 'Engineering',     blurb: 'Remote software, backend, frontend, devops, and infrastructure jobs.' },
  { slug: 'design',      label: 'Design',          blurb: 'Remote UX, UI, product, and visual design roles.' },
  { slug: 'marketing',   label: 'Marketing',       blurb: 'Remote growth, content, SEO, and brand marketing jobs.' },
  { slug: 'finance',     label: 'Finance',         blurb: 'Remote finance, accounting, and FP&A roles.' },
  { slug: 'sales',       label: 'Sales',           blurb: 'Remote AE, SDR, BDR, and account-management roles.' },
  { slug: 'data',        label: 'Data & Analytics',blurb: 'Remote data science, analytics, and ML jobs.' },
  { slug: 'hr',          label: 'HR & People',     blurb: 'Remote recruiting, people ops, and HR jobs.' },
  { slug: 'product',     label: 'Product',         blurb: 'Remote product manager, product owner, and PM roles.' },
  { slug: 'legal',       label: 'Legal',           blurb: 'Remote legal counsel, compliance, and paralegal jobs.' },
  { slug: 'operations',  label: 'Operations',      blurb: 'Remote ops, customer success, and program management roles.' },
] as const;

export const COUNTRIES = [
  { slug: 'nigeria',       label: 'Nigeria' },
  { slug: 'south-africa',  label: 'South Africa' },
  { slug: 'kenya',         label: 'Kenya' },
  { slug: 'ghana',         label: 'Ghana' },
  { slug: 'egypt',         label: 'Egypt' },
  { slug: 'morocco',       label: 'Morocco' },
  { slug: 'rwanda',        label: 'Rwanda' },
  { slug: 'uganda',        label: 'Uganda' },
  { slug: 'india',         label: 'India' },
  { slug: 'philippines',   label: 'Philippines' },
  { slug: 'pakistan',      label: 'Pakistan' },
  { slug: 'brazil',        label: 'Brazil' },
  { slug: 'mexico',        label: 'Mexico' },
  { slug: 'argentina',     label: 'Argentina' },
  { slug: 'worldwide',     label: 'Worldwide' },
  // Expanded country catalogue
  { slug: 'tunisia',       label: 'Tunisia' },
  { slug: 'algeria',       label: 'Algeria' },
  { slug: 'senegal',       label: 'Senegal' },
  { slug: 'ethiopia',      label: 'Ethiopia' },
  { slug: 'ivory-coast',   label: 'Ivory Coast' },
  { slug: 'tanzania',      label: 'Tanzania' },
  { slug: 'zimbabwe',      label: 'Zimbabwe' },
  { slug: 'zambia',        label: 'Zambia' },
  { slug: 'cameroon',      label: 'Cameroon' },
  { slug: 'botswana',      label: 'Botswana' },
  { slug: 'mauritius',     label: 'Mauritius' },
  { slug: 'usa',           label: 'United States' },
  { slug: 'uk',            label: 'United Kingdom' },
  { slug: 'canada',        label: 'Canada' },
  { slug: 'germany',       label: 'Germany' },
] as const;

export const SKILLS = [
  { slug: 'react',         label: 'React',          blurb: 'Remote React engineering and frontend jobs.' },
  { slug: 'typescript',    label: 'TypeScript',     blurb: 'Remote TypeScript engineering roles, frontend and backend.' },
  { slug: 'node',          label: 'Node.js',        blurb: 'Remote Node.js backend and full-stack engineering jobs.' },
  { slug: 'python',        label: 'Python',         blurb: 'Remote Python engineering, data, and ML roles.' },
  { slug: 'django',        label: 'Django',         blurb: 'Remote Django backend engineering jobs.' },
  { slug: 'rails',         label: 'Rails',          blurb: 'Remote Ruby on Rails engineering jobs.' },
  { slug: 'go',            label: 'Go',             blurb: 'Remote Golang engineering jobs.' },
  { slug: 'rust',          label: 'Rust',           blurb: 'Remote Rust systems engineering jobs.' },
  { slug: 'java',          label: 'Java',           blurb: 'Remote Java backend and platform engineering jobs.' },
  { slug: 'kotlin',        label: 'Kotlin',         blurb: 'Remote Kotlin Android and backend engineering jobs.' },
  { slug: 'swift',         label: 'Swift',          blurb: 'Remote iOS / Swift engineering jobs.' },
  { slug: 'flutter',       label: 'Flutter',        blurb: 'Remote Flutter mobile engineering jobs.' },
  { slug: 'react-native',  label: 'React Native',   blurb: 'Remote React Native mobile engineering jobs.' },
  { slug: 'devops',        label: 'DevOps',         blurb: 'Remote DevOps, SRE, and platform engineering jobs.' },
  { slug: 'aws',           label: 'AWS',            blurb: 'Remote AWS cloud engineering and architecture jobs.' },
  { slug: 'kubernetes',    label: 'Kubernetes',     blurb: 'Remote Kubernetes / container platform engineering jobs.' },
  { slug: 'terraform',     label: 'Terraform',      blurb: 'Remote Terraform / IaC platform engineering jobs.' },
  { slug: 'sql',           label: 'SQL',            blurb: 'Remote SQL, database, and analytics-engineering jobs.' },
  { slug: 'postgres',      label: 'Postgres',       blurb: 'Remote Postgres / PostgreSQL backend and DBA jobs.' },
  { slug: 'figma',         label: 'Figma',          blurb: 'Remote Figma-centric product and UX design jobs.' },
  { slug: 'seo',           label: 'SEO',            blurb: 'Remote SEO and organic-growth marketing jobs.' },
  { slug: 'content',       label: 'Content',        blurb: 'Remote content writer, editor, and strategist jobs.' },
  { slug: 'copywriting',   label: 'Copywriting',    blurb: 'Remote copywriting and conversion-writing jobs.' },
  { slug: 'sales-dev',     label: 'Sales Dev',      blurb: 'Remote sales development and BDR jobs.' },
  // Expanded skill catalogue for SEO breadth
  { slug: 'vue',           label: 'Vue.js',         blurb: 'Remote Vue.js frontend engineering jobs.' },
  { slug: 'angular',       label: 'Angular',        blurb: 'Remote Angular frontend engineering jobs.' },
  { slug: 'svelte',        label: 'Svelte',         blurb: 'Remote Svelte / SvelteKit frontend engineering jobs.' },
  { slug: 'nextjs',        label: 'Next.js',        blurb: 'Remote Next.js / React full-stack engineering jobs.' },
  { slug: 'nestjs',        label: 'NestJS',         blurb: 'Remote NestJS / Node.js backend engineering jobs.' },
  { slug: 'fastapi',       label: 'FastAPI',        blurb: 'Remote FastAPI / Python backend engineering jobs.' },
  { slug: 'scala',         label: 'Scala',          blurb: 'Remote Scala / JVM backend and data engineering jobs.' },
  { slug: 'elixir',        label: 'Elixir',         blurb: 'Remote Elixir / Phoenix backend engineering jobs.' },
  { slug: 'csharp',        label: 'C# / .NET',      blurb: 'Remote C# and .NET engineering jobs.' },
  { slug: 'ruby',          label: 'Ruby',           blurb: 'Remote Ruby backend engineering jobs.' },
  { slug: 'php',           label: 'PHP',            blurb: 'Remote PHP / Laravel backend engineering jobs.' },
  { slug: 'graphql',       label: 'GraphQL',        blurb: 'Remote GraphQL API engineering jobs.' },
  { slug: 'mongodb',       label: 'MongoDB',        blurb: 'Remote MongoDB backend and data engineering jobs.' },
  { slug: 'redis',         label: 'Redis',          blurb: 'Remote Redis / caching backend engineering jobs.' },
  { slug: 'docker',        label: 'Docker',         blurb: 'Remote Docker / container platform engineering jobs.' },
  { slug: 'gcp',           label: 'GCP',            blurb: 'Remote Google Cloud Platform engineering jobs.' },
  { slug: 'azure',         label: 'Azure',          blurb: 'Remote Azure cloud engineering jobs.' },
  { slug: 'data-engineering',label: 'Data Engineering', blurb: 'Remote data engineering, ETL, and warehousing jobs.' },
  { slug: 'machine-learning',label: 'Machine Learning', blurb: 'Remote machine learning and applied-AI engineering jobs.' },
  { slug: 'cybersecurity', label: 'Cybersecurity',  blurb: 'Remote security engineering, AppSec, and infosec jobs.' },
] as const;

export const TIMEZONES = [
  { slug: 'wat',  label: 'West Africa Time (WAT, UTC+1)' },
  { slug: 'eat',  label: 'East Africa Time (EAT, UTC+3)' },
  { slug: 'sast', label: 'South Africa Time (SAST, UTC+2)' },
  { slug: 'gmt',  label: 'GMT / UTC' },
  { slug: 'cet',  label: 'Central European Time (CET, UTC+1)' },
  { slug: 'est',  label: 'US Eastern (EST, UTC-5)' },
  { slug: 'pst',  label: 'US Pacific (PST, UTC-8)' },
] as const;

export const REGIONS = [
  { slug: 'africa',         label: 'Africa' },
  { slug: 'europe',         label: 'Europe' },
  { slug: 'americas',       label: 'Americas' },
  { slug: 'asia',           label: 'Asia' },
  { slug: 'middle-east',    label: 'Middle East' },
  { slug: 'worldwide',      label: 'Worldwide' },
] as const;

/** Where, after "Remote Jobs": "in Nigeria", "in the United States", "Worldwide". */
export function inPlace(label: string): string {
  if (label === 'Worldwide') return label;
  return /^(United |Philippines|Americas|Middle East)/.test(label) ? `in the ${label}` : `in ${label}`;
}

export function findCategory(slug: string)  { return CATEGORIES.find(c => c.slug === slug); }
export function findCountry(slug: string)   { return COUNTRIES.find(c => c.slug === slug); }
export function findSkill(slug: string)     { return SKILLS.find(c => c.slug === slug); }
// Map common timezone synonyms to their canonical slug. "utc" is the
// most-typed query but the entry is keyed by "gmt"; "uk" maps to
// London (GMT). Keep this list tight — synonyms cost no extra storage
// but bloat the surface map.
const TIMEZONE_ALIASES: Record<string, string> = {
  utc: 'gmt',
  uk:  'gmt',
};
export function findTimezone(slug: string) {
  const canonical = TIMEZONE_ALIASES[slug] ?? slug;
  return TIMEZONES.find(c => c.slug === canonical);
}
export function findRegion(slug: string)    { return REGIONS.find(c => c.slug === slug); }

// Map a freeform skill name (from a job's skills[] array) to its canonical
// SKILLS slug, or null if no match. Used by JobCard/job-detail to link skill
// chips to the indexable /jobs/skill/[slug] page — unknown skills fall back
// to /jobs?q=… because hitting /jobs/skill/unknown-slug 404s.
const SKILL_LABEL_TO_SLUG: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const s of SKILLS) {
    map[s.label.toLowerCase()] = s.slug;
    map[s.slug] = s.slug;
  }
  // Common aliases & casing variants the scraped data uses
  map['next.js']      = 'nextjs';
  map['nest.js']      = 'nestjs';
  map['c#']           = 'csharp';
  map['c sharp']      = 'csharp';
  map['.net']         = 'csharp';
  map['vue.js']       = 'vue';
  map['node.js']      = 'node';
  map['ml']           = 'machine-learning';
  map['ai']           = 'machine-learning';
  return map;
})();

export function skillSlug(name: string): string | null {
  if (!name) return null;
  return SKILL_LABEL_TO_SLUG[name.trim().toLowerCase()] ?? null;
}
