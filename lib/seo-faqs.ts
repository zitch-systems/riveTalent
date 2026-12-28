// lib/seo-faqs.ts
//
// Templated FAQ questions per slice type. Each landing page calls
// `buildSliceFaqs(type, label)` and gets back 4 Q&A items tailored
// to its slice. The same items are rendered visibly on the page AND
// emitted as FAQPage JSON-LD — Google sometimes shows them as an
// accordion under the SERP result and ChatGPT / Perplexity pull them
// as direct-answer fodder.
//
// Why templated rather than per-slug hand-written: there are 200+ slices
// across 7 page types. Hand-writing FAQs for each is not realistic; a
// template that interpolates the label gives Google enough variance to
// treat each page as unique without flagging them as doorway content.
//
// Plan prices and limits come from lib/plan-display so the copy can't drift
// from what checkout charges or what the server allows.
import { PLAN_PRICE, DAY_PASS_APPLICATIONS, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';

export type SliceType =
  | 'category'
  | 'skill'
  | 'country'
  | 'region'
  | 'timezone'
  | 'industry'
  | 'city';

export interface Faq {
  q: string;
  a: string;
}

const TEMPLATES: Record<SliceType, (label: string) => Faq[]> = {
  category: (label) => [
    {
      q: `Can I work remotely in ${label} from Africa?`,
      a: `Yes. Most companies hiring remotely for ${label} roles accept candidates from any timezone, including Nigeria, Kenya, South Africa, Ghana and other African markets. Many list "Worldwide" or "EMEA" explicitly; others overlap with European or US business hours. Use the Country and Region filters on /jobs to find roles that accept your location.`,
    },
    {
      q: `How much do remote ${label} jobs pay?`,
      a: `Salary varies widely with seniority, employer and location rules. For roles that disclose a range on the source posting, you'll see it on the job card. Use the salary filter on /jobs to narrow to a band.`,
    },
    {
      q: `What companies are hiring remote ${label} right now?`,
      a: `We aggregate from Remotive, RemoteOK, Arbeitnow, Jobicy, Findwork, Greenhouse, Lever, Ashby, Workable and Google Jobs. The live list above shows the latest roles; Pro members see each employer's name and can browse /companies for the employer directory.`,
    },
    {
      q: `How do I apply for remote ${label} jobs through RiveTalent AI?`,
      a: `Browsing is free, and a free account includes ${FREE_TRIAL_APPLICATIONS} applications in your first ${FREE_TRIAL_DAYS} days. The Day Pass (${PLAN_PRICE.dayPass}) gives you 24 hours of apply-link access with up to ${DAY_PASS_APPLICATIONS} applications — useful for a focused sprint. Pro Monthly (${PLAN_PRICE.pro}) adds unlimited applications, company names and job alerts. The AI CV review works on every account: 1 review a day free, 20 a day on a Day Pass or Pro.`,
    },
  ],

  skill: (label) => [
    {
      q: `Which companies hire remote ${label} engineers?`,
      a: `Both well-known remote-first companies and smaller startups post ${label} roles remotely. We aggregate from public job feeds and direct company ATS boards, and the list refreshes automatically several times a day.`,
    },
    {
      q: `What's the typical salary for a remote ${label} role?`,
      a: `It depends on seniority, the employer and whether the role is paid on a global or a regional band. When the source posting discloses a range, you'll see it on the job card; use the salary filter on /jobs to narrow to a band.`,
    },
    {
      q: `Can I get a ${label} job without a CS degree?`,
      a: `Yes — most companies prioritise demonstrated experience over credentials. A solid portfolio (GitHub, side projects), a focused CV, and 1-2 referrals usually outweigh a degree. The AI CV review (on every account: 1 review a day free, 20 a day on a Day Pass or Pro) points out gaps and ATS keywords your CV is missing.`,
    },
    {
      q: `What level of experience do remote ${label} jobs require?`,
      a: `Listings range from junior (0-2 years) to staff/principal (8+ years). Use the Level filter on /jobs to match your seniority. Most listings explicitly state required experience in the body.`,
    },
  ],

  country: (label) => [
    {
      q: `Are remote jobs from ${label} legitimate?`,
      a: `Yes when you apply through verified ATS feeds (Greenhouse, Lever, Ashby, Workable) or aggregators we've vetted. We flag suspicious patterns at ingest (Telegram/WhatsApp apply requests, MLM signals, "earn $5k/week" claims) so they don't reach the public board.`,
    },
    {
      q: `How do international companies pay people in ${label}?`,
      a: `Most pay via Wise, Deel, Remote.com, Payoneer or direct USD/EUR bank transfer to a local USD-domiciled account. Wise and Deel are the most popular options for African remote workers — both let you receive USD and convert to local currency at near-interbank rates.`,
    },
    {
      q: `What's the timezone overlap between ${label} and US/EU companies?`,
      a: `${label}-based candidates overlap meaningfully with European mornings/afternoons (CET/GMT/UTC) and US Eastern mornings (EST). Most async-remote companies require 3-4 hours of overlap; some are fully async. Listings on /jobs/country/${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')} surface the timezone requirement when the upstream feed exposes it.`,
    },
    {
      q: `Do I need a visa to work remotely for a US/EU company from ${label}?`,
      a: `No. Remote roles are typically classified as contractor relationships (1099-equivalent in the US, freelance in EU), so no work visa is required. You handle your own tax registration locally. Some employers offer a "EOR" (employer-of-record) arrangement via Deel or Remote.com that adds local payroll/benefits handling.`,
    },
  ],

  region: (label) => [
    {
      q: `Which countries does the "${label}" filter cover?`,
      a: `The ${label} filter surfaces jobs whose listed location includes any major country in the region. We update the region keyword map regularly — see /jobs/region/${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')} for the live list.`,
    },
    {
      q: `Are jobs in ${label} open to candidates from other regions?`,
      a: `Many are — most "${label}" listings explicitly accept worldwide candidates and just note ${label} as the preferred-overlap region. Use the Country filter on /jobs for stricter geographic eligibility.`,
    },
    {
      q: `What's the typical timezone for ${label} roles?`,
      a: `${label} roles usually expect 3-5 hours of overlap with the region's business hours. The exact window is in each job's body. If a posting is "async" or "fully remote", overlap requirements are minimal.`,
    },
    {
      q: `Are these jobs paid in local currency?`,
      a: `Usually no — most remote roles pay in USD, EUR or GBP regardless of region. Some ${label} employers pay in local currency; the listing specifies when it does. Most international payment platforms (Wise, Deel, Payoneer) handle currency conversion automatically.`,
    },
  ],

  timezone: (label) => [
    {
      q: `Why filter by ${label}?`,
      a: `Some companies require live overlap with a specific timezone for sync meetings, on-call rotations, or customer support. Filtering by ${label} pulls jobs whose listing explicitly mentions that timezone window — useful when your sleep schedule has hard constraints.`,
    },
    {
      q: `Are jobs in this timezone "9-to-5 in ${label}" or just overlap-friendly?`,
      a: `Both. Some listings require strict ${label} business hours (typically 9am-5pm local); others ask for 3-4 hours of overlap and otherwise let you set your own schedule. The job body specifies which.`,
    },
    {
      q: `Can I apply from outside ${label}?`,
      a: `Often yes — many roles allow applicants from any country as long as they can overlap with the listed timezone window. Use the Country and Timezone filters on /jobs together, and check each posting for the countries it hires from.`,
    },
    {
      q: `Are async-friendly jobs included in the ${label} filter?`,
      a: `When the job description mentions ${label} as a preferred or overlap timezone, yes. Fully-async roles with no timezone requirement appear under /jobs/region/worldwide instead.`,
    },
  ],

  industry: (label) => [
    {
      q: `What kinds of roles are in remote ${label} jobs?`,
      a: `${label} companies hire across engineering, design, product, marketing, finance, ops and sales — same shape as any tech company. ${label}-specific roles also show up (compliance, risk, integrations). Use the category filters on /jobs to narrow by function.`,
    },
    {
      q: `Are remote ${label} jobs at startups or established companies?`,
      a: `Both. We surface roles at early-stage startups, growth-stage scale-ups and large public ${label} companies. Pro members see the company name on every listing, so you can check its size and stage before applying.`,
    },
    {
      q: `Do remote ${label} jobs require domain-specific experience?`,
      a: `Senior roles usually do; junior and mid-level roles often value strong fundamentals over ${label}-specific background. Most listings spell out which kind they're looking for.`,
    },
    {
      q: `What companies hire remote in ${label}?`,
      a: `See the live list on the page above (Pro members see each employer's name). We aggregate from Remotive, RemoteOK, Jobicy, Greenhouse, Lever, Ashby and Workable — the active employer set refreshes automatically several times a day.`,
    },
  ],

  city: (label) => [
    {
      q: `Can companies based outside ${label} hire me as a remote worker?`,
      a: `Yes. Most "Worldwide" or "remote-friendly" listings accept ${label}-based candidates as contractors. The country and region overlap rules from the surrounding country still apply.`,
    },
    {
      q: `How do international companies pay ${label}-based remote workers?`,
      a: `Wise, Deel, Remote.com, Payoneer and direct USD/EUR bank transfers to a USD-domiciled account are the standard options. Wise and Deel are widely used by remote workers across Africa.`,
    },
    {
      q: `Are there meetups or coworking spaces for remote workers in ${label}?`,
      a: `Many African cities have coworking spaces, tech meetups and informal Slack/WhatsApp groups for remote workers. Search local tech communities in ${label} for what's running now.`,
    },
    {
      q: `What's the timezone overlap between ${label} and US/EU companies?`,
      a: `Africa-based workers overlap well with European business hours and the early part of the US East Coast day. Async-friendly companies are the easiest match if your schedule is rigid.`,
    },
  ],
};

export function buildSliceFaqs(type: SliceType, label: string): Faq[] {
  if (type === 'country' || type === 'region') return [
    {
      q: `Can I apply from ${label}?`,
      a: `A location match is not proof of eligibility. Read the employer posting for allowed hiring countries and any local requirements before applying from ${label}.`,
    },
    {
      q: `Does remote mean worldwide for ${label} roles?`,
      a: 'No. Remote roles may restrict applicants to specific countries or timezones. The job detail shows the listed location and flags missing hiring-country information.',
    },
    {
      q: 'Where do the listings come from?',
      a: 'Listings come from employer ATS boards and external feeds. Each job detail shows its source category so you can check the original posting.',
    },
    {
      q: 'How can I check if a role is still open?',
      a: 'Open the employer application posting to confirm that the role is still accepting applications. Feed updates can lag changes on employer sites.',
    },
  ];
  return TEMPLATES[type](label);
}
