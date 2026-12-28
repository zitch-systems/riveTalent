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

// Country and region pages: jobs whose location names the place, then worldwide
// ones (placeListing in lib/jobs/landing.ts).
function placeFaqs(label: string): Faq[] {
  const worldwide = label === 'Worldwide';
  return [
    {
      q: worldwide ? 'Can I apply from any country?' : `Can I apply from ${label}?`,
      a: 'A location match is not proof of eligibility. Read the employer posting for allowed hiring countries and any local requirements before applying.',
    },
    {
      q: worldwide ? 'Does remote always mean worldwide?' : `Does remote mean worldwide for ${label} roles?`,
      a: 'No. Remote roles may restrict applicants to specific countries or timezones. The job detail shows the listed location and flags missing hiring-country information.',
    },
    {
      q: 'Which jobs are on this page?',
      a: worldwide
        ? 'Remote jobs whose listed location says worldwide or work from anywhere. They come from company hiring boards and job feeds.'
        : `Remote jobs whose listed location names ${label} or a place in it, then jobs listed as worldwide. They come from company hiring boards and job feeds.`,
    },
    {
      q: 'How can I check if a role is still open?',
      a: 'Open the employer application posting to confirm that the role is still accepting applications. Feed updates can lag changes on employer sites.',
    },
  ];
}

const TEMPLATES: Record<SliceType, (label: string) => Faq[]> = {
  category: (label) => [
    {
      q: `Can I work remotely in ${label} from Africa?`,
      a: `It depends on the employer. Some hire from anywhere, others only from certain countries or time zones, so check each posting. The Country and Region filters on /jobs find listings whose location names your place.`,
    },
    {
      q: `How much do remote ${label} jobs pay?`,
      a: `Salary varies widely with seniority, employer and location rules. For roles that disclose a range on the source posting, you'll see it on the job card. Use the salary filter on /jobs to narrow to a band.`,
    },
    {
      q: `What companies are hiring remote ${label} right now?`,
      a: `The list above shows recent ${label} roles, collected from companies' own hiring boards and from job feeds. Pro members see each employer's name and can browse /companies for the employer directory.`,
    },
    {
      q: `How do I apply for remote ${label} jobs through RiveTalent AI?`,
      a: `Browsing is free, and a free account includes ${FREE_TRIAL_APPLICATIONS} applications in your first ${FREE_TRIAL_DAYS} days. The Day Pass (${PLAN_PRICE.dayPass}) gives you 24 hours of apply-link access with up to ${DAY_PASS_APPLICATIONS} applications, useful for a focused sprint. Pro Monthly (${PLAN_PRICE.pro}) adds unlimited applications, company names and job alerts. Rive AI tools and the AI CV review work on every account: each once a day free, 20 a day on a Day Pass or Pro.`,
    },
  ],

  skill: (label) => [
    {
      q: `Which companies hire remote ${label} engineers?`,
      a: `This page picks jobs by words in the title and, for many skills, in the description. They come from companies' own hiring boards, re-read in turns every 15 minutes, and from job feeds, read once a day. Pro members see each employer's name.`,
    },
    {
      q: `What's the typical salary for a remote ${label} role?`,
      a: `It depends on seniority, the employer and whether the role is paid on a global or a regional band. When the source posting discloses a range, you'll see it on the job card; use the salary filter on /jobs to narrow to a band.`,
    },
    {
      q: `Can I get a ${label} job without a CS degree?`,
      a: `It depends on the employer. Some ask for a degree and others accept experience instead, so read the requirements. A portfolio, a focused CV and referrals can help. The AI CV review (on every account: 1 review a day free, 20 a day on a Day Pass or Pro) points out gaps and ATS keywords your CV is missing.`,
    },
    {
      q: `What level of experience do remote ${label} jobs require?`,
      a: `It differs from posting to posting. Use the Level filter on /jobs to match your seniority, and check the experience each posting asks for.`,
    },
  ],

  country: placeFaqs,

  region: placeFaqs,

  timezone: (label) => [
    {
      q: `Which jobs are on the ${label} page?`,
      a: `Remote jobs whose listed location names ${label}, or a country or city that keeps its hours, then jobs listed as worldwide. The location is not a promise about working hours, so check the posting.`,
    },
    {
      q: `Do these roles require ${label} business hours?`,
      a: `It depends on the employer. Some ask you to work set hours and others only need a few hours of overlap. The posting is the place to check.`,
    },
    {
      q: `Can I apply from outside ${label}?`,
      a: `It depends on the employer. Some hire from any country if your hours fit, and others only from named countries. Check each posting for the countries it hires from.`,
    },
    {
      q: `Are async-friendly jobs included in the ${label} list?`,
      a: `The list is chosen by location, not by how a team works. An async role appears if its location names a matching place or says it hires worldwide.`,
    },
  ],

  industry: (label) => [
    {
      q: `What kinds of roles are in remote ${label} jobs?`,
      a: `This page picks jobs by words in the title and, for some industries, in the description, so it can mix different functions. Use the category filters on /jobs to narrow by function.`,
    },
    {
      q: `Are remote ${label} jobs at startups or established companies?`,
      a: `It varies from job to job. Pro members see the employer's name, so you can check its size and stage before applying.`,
    },
    {
      q: `Do remote ${label} jobs require domain-specific experience?`,
      a: `Senior roles usually do; junior and mid-level roles often value strong fundamentals over ${label}-specific background. Most listings spell out which kind they're looking for.`,
    },
    {
      q: `What companies hire remote in ${label}?`,
      a: `Pro members see each employer's name. Listings come from companies' own hiring boards, re-read in turns every 15 minutes, and from job feeds, read once a day.`,
    },
  ],

  city: (label) => [
    {
      q: `Can companies based outside ${label} hire me as a remote worker?`,
      a: `Some can. This page lists remote jobs whose location names ${label}, then the country, then jobs listed as worldwide. A location match is not proof that you are eligible, so check each posting.`,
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
  return TEMPLATES[type](label);
}
