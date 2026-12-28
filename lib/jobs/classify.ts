// lib/jobs/classify.ts — level, type and category guesses shared by every importer.
//
// Whole words only: "Doctor" is no CTO, "International" is no internship, and
// "require" has nothing to do with UI.
import type { JobCategory, JobLevel, JobType } from '@/lib/types';

export function guessLevel(title: string): JobLevel {
  const t = title.toLowerCase();
  if (/\b(?:chief|c[efimoprst]o|[aes]?vp|president|director|head of)\b/.test(t)) return 'executive';
  if (/\b(?:lead(?! gen)|principal|architect)\b|\bstaff (?:[\w-]+ ){0,3}(?:engineer|developer|scientist|designer|researcher)\b/.test(t)) return 'lead';
  if (/\b(?:senior|sr)\b/.test(t)) return 'senior';
  if (/\b(?:junior|jr|entry|associate|interns?|internship|graduate|trainee|apprentice)\b/.test(t)) return 'entry';
  return 'mid';
}

/** The job type a source's label names, or else the title: many boards give no type. */
export function guessType(label: string, title = ''): JobType {
  const l = label.toLowerCase(), t = title.toLowerCase(), both = `${l} ${t}`;
  if (/\b(?:interns?|internships?|werkstudent\w*|working student|prakti(?:kum|kant)\w*)\b/.test(both)) return 'internship';
  if (/\bpart.?time\b/.test(both) && !/\bfull.{0,9}part.?time\b/.test(both)) return 'part-time';
  if (/\bfreelancer?\b/.test(both)) return 'freelance';
  // In a title, "contract" can also be the subject: "Contract Review Attorney".
  if (/\b(?:contract|contractor|temp|temporary)\b/.test(l)
    || /\(\s*(?:[^()]*\s)?contract(?:or)?\b|\bmonths? (?:fixed.term )?contract\b|\bfixed.term\b|\btemporary\b|\bcontract(?:or)?\s*$/.test(t)) return 'contract';
  return 'full-time';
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
function categoryFromLabel(label: string): JobCategory {
  const text = label.toLowerCase();
  return CATEGORY_WORDS.find(([, words]) => words.test(text))?.[0] ?? 'other';
}

// Tested in this order, on a job's title: roles first, then the words that
// software teams use too ("billing", "compliance", "operations", "designer").
const TITLE_WORDS: Array<[JobCategory, RegExp]> = [
  ['product', /\b(?:product (?:manager|management|lead|owner|director)|head of product|vp,? (?:of )?product|director,? (?:of )?product|chief product)\b/],
  ['engineering', /\b(?:software|back-?end|front-?end|full.?stack|devops|site reliability) (?:engineer(?:s|ing)?|developers?)\b|(?<!data |sales |analytics )engineering manager\b/],
  ['marketing', /\b(?:marketing|growth (?:hacker|manager|lead|strategist)|seo|sem|content (?:writer|strategist|manager|creator|editor|producer|specialist)|copywriter|brand (?:manager|strategist|director|lead|ambassador)|(?:demand|lead) gen(?:eration)?|social media|community manager|paid media|media (?:buyer|planner|executive)|campaign manager|public relations|pr manager|communications)\b/],
  ['data', /\b(?:data (?:scien\w+|engineer(?:ing)?|analy\w+|governance|ops)|machine learning|ml engineer|ai engineer|nlp|business intelligence|bi (?:analyst|developer|engineer)|analytics engineer|etl|statistician)\b/],
  ['finance', /\b(?:finance|accounting|accountant|fp&a|cfo|(?<!document |inventory |quality |production )controller|payroll|tax|treasury|bookkeeper|auditor)\b/],
  ['sales', /\b(?:(?:pre-?)?sales|account (?:exec(?:utive)?|manager|management|director)|bdr|sdr|business develop(?:ment|er)|revenue|partnerships manager|commercial (?:manager|director|executive)|comercial|vertrieb\w*)\b/],
  ['hr', /\b(?:recruit(?:er|ing|ment)|talent (?:acquisition|partner|sourcer|manager)|(?<![/\d]|[\d.] |per )hr|hrbp|human resources|people (?:ops|operations|partner|business partner))\b/],
  ['legal', /\b(?:legal|counsel|lawyer|solicitor|attorney|paralegal|compliance officer|contracts? (?:manager|specialist|administrator))\b/],
  ['operations', /\b(?:operations manager|ops manager|chief of staff|supply chain|logistics|customer (?:success|support|service|care|experience)|client (?:success|services?|support)|support engineer|implementation)\b/],
  ['design', /\b(?:ux|ui|user experience|(?:product|graphic|visual|brand|motion|interaction|web|game) design(?:er)?|design lead|(?:creative|art) director|illustrator|animator|figma)\b/],
  ['engineering', /\b(?:engineer|engineering|software|developer|programmer|architect|devops|sre|back-?end|front-?end|full.?stack|mobile (?:dev\w*|app\w*)|ios|android|embedded|firmware|infrastructure|ml ?ops|data platform|reliability|qa|technical staff|tech(?:nical)? lead|cyber ?security|(?:systems?|network|database|linux|cloud) administrator)\b/],
  ['data', /\banalytics\b/],
  ['finance', /\b(?:financial(?! services)|accounts (?:payable|receivable)|audit|billing|credit(?! union)|underwrit(?:er|ing)|actuar(?:y|ial)|investments?|claims|risk (?:manager|analyst|officer)|head of risk)\b/],
  ['sales', /\bpartnerships?\b/],
  ['legal', /\b(?:compliance|regulatory affairs)\b/],
  ['design', /\b(?<!(?:mechanical|electrical|structural|process|piping|civil|circuit|center) )(?:designer|design (?:manager|director))\b/],
  ['operations', /\b(?:operations|ops|(?:program|project|programme) (?:manager|management|coordinator|director|lead)|scrum master|support (?:specialist|associate|analyst|agent|representative|lead|manager)|(?:technical|tech|it|product) support|help ?desk|service desk|(?:executive|administrative|virtual|personal) assistant|office manager|facilities|procurement|purchasing|sourcing|buyer)\b/],
];

/** The category a job's title names. */
function categoryFromTitle(title: string): JobCategory {
  const text = title.toLowerCase();
  return TITLE_WORDS.find(([, words]) => words.test(text))?.[0] ?? 'other';
}

/** The category of a job, from its title first and then the label or tags its source gives. */
export function categoryFor(title: string, label: string): JobCategory {
  const named = categoryFromTitle(title);
  return named === 'other' ? categoryFromLabel(label) : named;
}

/** The category of a job, from its title first and then its description. */
export function guessCategory(title: string, desc: string): JobCategory {
  const named = categoryFromTitle(title);
  if (named !== 'other') return named;
  const td = (title + ' ' + desc).toLowerCase();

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
