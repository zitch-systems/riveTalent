// lib/jobs/classify.ts — level and category guesses shared by every importer.
//
// Whole words only: "Doctor" is no CTO, "International" is no internship, and
// "require" has nothing to do with UI.
import type { JobCategory, JobLevel } from '@/lib/types';

export function guessLevel(title: string): JobLevel {
  const t = title.toLowerCase();
  if (/\b(?:chief|c[efimoprst]o|[aes]?vp|president|director|head of)\b/.test(t)) return 'executive';
  if (/\b(?:lead(?! gen)|principal|architect)\b|\bstaff (?:[\w-]+ ){0,3}(?:engineer|developer|scientist|designer|researcher)\b/.test(t)) return 'lead';
  if (/\b(?:senior|sr)\b/.test(t)) return 'senior';
  if (/\b(?:junior|jr|entry|associate|interns?|internship|graduate|trainee|apprentice)\b/.test(t)) return 'entry';
  return 'mid';
}

// Tested in this order, on the category or tags a source gives with a job.
const CATEGORY_WORDS: Array<[JobCategory, RegExp]> = [
  ['product', /\bproduct (?:manager|lead|owner)\b/],
  ['data', /\b(?:data (?:science|scientist|engineer|analyst|analysis)|machine learning|ml engineer|analytics)\b/],
  ['marketing', /\b(?:marketing|seo|content|growth|brand|social media|copywrit(?:er|ing))\b/],
  ['finance', /\b(?:finance|financial|account(?:ing|ant)|payroll|controller)\b/],
  ['sales', /\b(?:sales|account executive|bdr|sdr|business dev(?:elopment)?)\b/],
  ['hr', /\b(?:recruiter|recruiting|talent|hr|people ops|human resources)\b/],
  ['legal', /\b(?:legal|counsel|compliance|attorney)\b/],
  ['design', /\b(?:design(?:er)?|ux|ui|figma|graphics?)\b/],
  ['operations', /\b(?:operations|ops|customer (?:success|support|service))\b/],
  ['engineering', /\b(?:engineer(?:ing)?|developer|development|software|devops|back-?end|front-?end|full-? ?stack|cloud|infrastructure|security)\b/],
];

/** The category a source's own label or tags name. */
export function categoryFromLabel(label: string): JobCategory {
  const text = label.toLowerCase();
  return CATEGORY_WORDS.find(([, words]) => words.test(text))?.[0] ?? 'other';
}

/** The category of a job, from its title first and then its description. */
export function guessCategory(title: string, desc: string): JobCategory {
  // Check the job TITLE first — it's the strongest signal.
  // Broad keywords like "platform" or "cloud" only count when the title itself
  // points to an engineering role (e.g. "Platform Engineer", "Cloud Architect").
  const t = title.toLowerCase();
  const td = (title + ' ' + desc).toLowerCase();

  // Non-engineering signals — check these BEFORE engineering so e.g.
  // "Marketing Automation Platform Manager" doesn't become 'engineering'.
  if (/\b(product manager|product lead|product owner|head of product|vp product|director of product|chief product)\b/.test(t)) return 'product';
  if (/\b(marketing|growth hacker|seo|sem|content writer|copywriter|brand manager|demand gen|social media|community manager|email marketing|paid media|pr manager|communications)\b/.test(t)) return 'marketing';
  if (/\b(data scientist|data engineer|data analyst|machine learning|ml engineer|ai engineer|nlp|bi analyst|analytics engineer|etl|data ops)\b/.test(t)) return 'data';
  if (/\b(finance|accounting|accountant|fp&a|cfo|controller|payroll|tax|treasury|bookkeeper|auditor)\b/.test(t)) return 'finance';
  if (/\b(sales|account executive|account manager|bdr|sdr|business development|revenue|partnerships manager)\b/.test(t)) return 'sales';
  if (/\b(recruiter|talent acquisition|hr manager|people ops|human resources|hr business partner|people partner)\b/.test(t)) return 'hr';
  if (/\b(legal counsel|attorney|paralegal|compliance officer|general counsel|privacy counsel)\b/.test(t)) return 'legal';
  if (/\b(operations manager|ops manager|chief of staff|supply chain|logistics|customer success|customer support|support engineer|implementation)\b/.test(t)) return 'operations';
  if (/\b(ux|ui|product designer|graphic designer|visual designer|brand designer|motion designer|design lead|illustrator|figma|interaction designer)\b/.test(t)) return 'design';

  // Engineering — check title for clear engineering indicators
  if (/\b(engineer|developer|programmer|architect|devops|sre|backend|frontend|fullstack|full.?stack|mobile|ios|android|embedded|firmware|infrastructure|cloud architect|platform engineer|security engineer|ml ops|mlops|data platform|reliability)\b/.test(t)) return 'engineering';

  // Fallback: check description but only for very specific engineering terms
  if (/\b(software engineer|frontend developer|backend developer|full.?stack developer|devops engineer|sre |cloud engineer|platform engineer|mobile developer|react developer|python developer|java developer|golang developer)\b/.test(td)) return 'engineering';
  if (/\b(product manager|product owner)\b/.test(td)) return 'product';
  if (/\b(marketing manager|content marketing|seo specialist|growth marketing)\b/.test(td)) return 'marketing';
  if (/\b(data scientist|machine learning engineer|data analyst)\b/.test(td)) return 'data';
  if (/\b(sales manager|account executive|business development)\b/.test(td)) return 'sales';
  if (/\b(hr manager|talent acquisition|people operations)\b/.test(td)) return 'hr';
  if (/\b(legal counsel|compliance manager)\b/.test(td)) return 'legal';
  if (/\b(ux designer|ui designer|product designer)\b/.test(td)) return 'design';
  if (/\b(finance manager|financial analyst|accounting manager)\b/.test(td)) return 'finance';

  return 'other';
}
