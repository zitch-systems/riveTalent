// lib/member/job-match.ts — Job Match: which of the skills a job description
// names are in the member's CV. A keyword estimate, worked out in the browser.
//
// Keywords are matched as whole tokens (keyword-match.ts), so a JD that names
// JavaScript is not read as asking for Java. Words that are also everyday words
// count only when written the way the skill is: the importers' rules
// (lib/jobs/skills.ts) decide, with a few more below.
import { mentionsKeyword } from './keyword-match';
import { confirmedSkills } from '@/lib/jobs/skills';

// Grouped so "related but not identical" skills can be shown as close matches.
// "Remote" is where the work happens, not a skill, so it is not here.
const SKILL_GROUPS: Record<string, string[]> = {
  'frontend': ['React', 'Vue', 'Angular', 'Svelte', 'Next.js', 'Remix'],
  'programming language': ['JavaScript', 'TypeScript', 'Kotlin', 'Swift', 'Rust'],
  'styling': ['CSS', 'Tailwind', 'Sass', 'Styled Components'],
  'backend': ['Node.js', 'Express', 'Python', 'Django', 'Go', 'Ruby', 'Rails', 'Java', 'Spring', 'PHP', 'Laravel'],
  'API': ['GraphQL', 'REST', 'gRPC', 'tRPC'],
  'cloud': ['AWS', 'GCP', 'Azure', 'Vercel', 'Netlify', 'Cloudflare'],
  'DevOps': ['Docker', 'Kubernetes', 'CI/CD', 'Terraform'],
  'data': ['SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Spark', 'Airflow', 'dbt', 'Tableau', 'Power BI'],
  'testing': ['Jest', 'Cypress', 'Playwright', 'Vitest'],
  'engineering': ['Accessibility', 'Performance', 'Design Systems', 'Component Library', 'SSR', 'Web Components', 'Git', 'Jira'],
  'customer support': [
    'Customer Support', 'Customer Success', 'Technical Support', 'Help Desk', 'Live Chat', 'Email Support',
    'Phone Support', 'Ticketing', 'Troubleshooting', 'Zendesk', 'Intercom', 'Freshdesk', 'Help Scout', 'CSAT', 'SLA',
  ],
  'sales': [
    'Lead Generation', 'Prospecting', 'Cold Calling', 'Outbound Sales', 'Inside Sales', 'B2B Sales',
    'Account Management', 'Business Development', 'Pipeline Management', 'Negotiation', 'Upselling', 'CRM',
    'Salesforce', 'Pipedrive',
  ],
  'marketing': [
    'Digital Marketing', 'Social Media', 'Content Marketing', 'Email Marketing', 'Content Calendar',
    'Community Management', 'Campaign Management', 'Influencer Marketing', 'Marketing Automation', 'Paid Social',
    'SEO', 'PPC', 'Google Ads', 'Meta Ads', 'Google Analytics', 'Mailchimp', 'HubSpot', 'Klaviyo', 'Hootsuite',
    'Brand Strategy',
  ],
  'finance and bookkeeping': [
    'Bookkeeping', 'Accounting', 'Accounts Payable', 'Accounts Receivable', 'Reconciliation', 'Payroll', 'Invoicing',
    'General Ledger', 'Financial Reporting', 'Financial Analysis', 'Month-End Close', 'Budgeting', 'Forecasting',
    'Expense Management', 'Tax Preparation', 'Tax Returns', 'VAT', 'IFRS', 'GAAP', 'QuickBooks', 'Xero', 'NetSuite',
  ],
  'design': [
    'Figma', 'Photoshop', 'Illustrator', 'InDesign', 'Adobe Creative Suite', 'Canva', 'After Effects',
    'Premiere Pro', 'Video Editing', 'Motion Graphics', 'Graphic Design', 'Product Design', 'UI Design',
    'UX Design', 'UI/UX', 'User Research', 'Wireframing', 'Prototyping', 'Typography', 'Branding',
  ],
  'operations and administration': [
    'Calendar Management', 'Inbox Management', 'Travel Arrangements', 'Appointment Scheduling',
    'Administrative Support', 'Office Administration', 'Virtual Assistant', 'Meeting Minutes', 'Project Management',
    'Project Coordination', 'Operations Management', 'Process Improvement', 'Procurement', 'Vendor Management',
    'Inventory Management', 'Logistics', 'Supply Chain', 'Excel', 'Google Sheets', 'Google Workspace',
    'Microsoft Office', 'Asana', 'Trello', 'Notion', 'SAP',
  ],
  'human resources': [
    'Human Resources', 'Recruiting', 'Talent Acquisition', 'Candidate Sourcing', 'Employee Onboarding',
    'Employee Relations', 'Performance Management', 'Benefits Administration', 'People Operations',
    'Employment Law', 'HRIS', 'BambooHR', 'Applicant Tracking',
  ],
  'data entry and writing': [
    'Data Entry', 'Typing', 'Transcription', 'Proofreading', 'Copywriting', 'Copy Editing', 'Content Writing',
    'Technical Writing', 'Report Writing', 'Grant Writing', 'Translation', 'Microsoft Word', 'WordPress',
  ],
  'ways of working': [
    'Communication', 'Async', 'Leadership', 'Mentoring', 'Collaboration', 'Agile', 'Time Management',
    'Attention to Detail',
  ],
};

// Other ways a job or a member writes the same skill. The label in lower case
// is a spelling too.
const SPELLINGS: Record<string, string[]> = {
  'React': ['react.js', 'reactjs'],
  'Vue': ['vue.js', 'vuejs'],
  'Angular': ['angularjs'],
  'Next.js': ['nextjs'],
  'Node.js': ['nodejs', 'node'],
  'Express': ['express.js', 'expressjs'],
  'Go': ['golang'],
  'JavaScript': ['js'],
  'TypeScript': ['ts'],
  'Styled Components': ['styled-components'],
  'PostgreSQL': ['postgres'],
  'Kubernetes': ['k8s'],
  'Accessibility': ['a11y'],
  'Async': ['asynchronous'],
  'Performance': ['performance optimisation', 'performance optimization'],
  'Design Systems': ['design system'],
  'Customer Support': ['customer service', 'customer care'],
  'Help Desk': ['helpdesk'],
  'Ticketing': ['support tickets'],
  'SEO': ['search engine optimisation', 'search engine optimization'],
  'Social Media': ['social media management', 'social media marketing'],
  'Cold Calling': ['cold calls'],
  'CRM': ['customer relationship management'],
  'Bookkeeping': ['bookkeeper'],
  'Reconciliation': ['bank reconciliation'],
  'Month-End Close': ['month end close', 'month-end closing', 'month end closing'],
  'Excel': ['microsoft excel', 'ms excel', 'advanced excel'],
  'Wireframing': ['wireframe'],
  'UI/UX': ['ux/ui'],
  'Meeting Minutes': ['minute taking', 'minute-taking'],
  'Calendar Management': ['diary management'],
  'Human Resources': ['hr'],
  'Recruiting': ['recruitment'],
  'Copy Editing': ['copyediting'],
};

// lib/jobs/skills.ts has a rule for each of these.
const IMPORTER_RULES = new Set([
  'React', 'Vue', 'Angular', 'Go', 'Swift', 'Rust', 'Rails', 'Spring', 'REST', 'Spark', 'Airflow', 'Git', 'Excel', 'SAP',
]);

// Everyday words the importers have no rule for. These are tested against the
// job text as written, and replace the plain spellings.
const RULES: Record<string, RegExp> = {
  Express: /\b[Ee]xpress(?:\.js|\.JS|js|JS)\b|(?:[,/(:•]\s*|\b(?:and|or|with|using)\s+)Express(?=\s*[,/);]|\.(?:\s|$)|\s+(?:and|or)\s|\s*$)/m,
  'Node.js': /\b[Nn]ode\.?[Jj][Ss]\b|\bNODE\.?JS\b|\bNode\b(?=\s*[,/);]|\s+(?:and|or)\s|\.(?:\s|$)|\s*$)/m,
  TypeScript: /\b(?:TypeScript|Typescript|typescript|TS)\b(?!\/SCI)/,
  Performance: /\b(?:web|front[- ]?end|site|page|app(?:lication)?) performance\b|\bperformance (?:optimi[sz]ation|tuning|testing|budgets?)\b/i,
  // "Our recruitment process" is in most ads, whatever the job.
  Recruiting: /\brecruit(?:ing|ment)\b(?! (?:process|team|stages?|fees?|agenc|fraud|scams?|privacy|polic))/i,
  'Human Resources': /\bhuman resources\b|\bHR (?:[Mm]anager|[Aa]ssistant|[Oo]fficer|[Gg]eneralist|[Cc]oordinator|[Pp]olicies|[Oo]perations|[Ee]xperience)\b/i,
  Accounting: /\baccounting\b(?! for\b)/i,
  Canva: /\bcanva\b/i, // not "canvas"
  Notion: /\bNotion\b/, // not "the notion that"
  'UX Design': /(?<![\w/])ux design\b/i, // "UI/UX design" is counted once, as UI/UX
};

// "Proficient in Excel" has no comma after it for the importers' rule to see.
const EXCEL_PHRASE = /\b(?:[Pp]roficien(?:t|cy) (?:in|with)|[Kk]nowledge of|[Ee]xperienced? (?:in|with)) Excel\b(?! at\b)/;

const NOT_SKILLS = new Set(['remote', 'remote work', 'remote working', 'working remotely']);

const SKILL_BY_SPELLING = new Map<string, string>();
const GROUP_OF = new Map<string, string>();
for (const [group, skills] of Object.entries(SKILL_GROUPS)) {
  for (const skill of skills) {
    GROUP_OF.set(skill, group);
    for (const spelling of [skill.toLowerCase(), ...(SPELLINGS[skill] ?? [])]) SKILL_BY_SPELLING.set(spelling, skill);
  }
}

/** The skills in a CV's comma-separated list, as the member wrote them. */
export function parseSkills(list: string | undefined): string[] {
  const skills = new Map<string, string>(); // once each, whatever the capitals
  for (const part of (list ?? '').split(/[,;\n•|]/)) {
    const skill = part.trim().replace(/\.+$/, '');
    const key = skill.toLowerCase();
    if (/[\p{L}\p{N}]/u.test(skill) && !NOT_SKILLS.has(key) && !skills.has(key)) skills.set(key, skill);
  }
  return [...skills.values()];
}

/** The listed skill a member's wording stands for, or their own wording. A
 *  level in brackets, "Excel (advanced)", is not part of the name. */
function skillName(written: string): string {
  const name = written.replace(/\s+/g, ' ').replace(/(?<=\S)\s*\([^)]*\)$/, '');
  return SKILL_BY_SPELLING.get(written.toLowerCase()) ?? SKILL_BY_SPELLING.get(name.toLowerCase()) ?? name;
}

/** Whether the job text names a skill. `lower` is `jd` in lower case. */
function names(jd: string, lower: string, skill: string): boolean {
  const spellings = SPELLINGS[skill] ?? [];
  if (RULES[skill]) return RULES[skill].test(jd);
  if (IMPORTER_RULES.has(skill)) {
    return confirmedSkills({ description: jd, skills: [skill] }).length > 0
      || spellings.some((spelling) => mentionsKeyword(lower, spelling))
      || (skill === 'Excel' && EXCEL_PHRASE.test(jd));
  }
  // A member's own skill that is one letter ("R", "C") counts only in a list.
  if (skill.length === 1) {
    return new RegExp(`[,(:/]\\s*${skill}(?=\\s*[,/);.]|\\s+(?:and|or)\\s)`, 'i').test(jd);
  }
  return [skill.toLowerCase(), ...spellings].some((spelling) => mentionsKeyword(lower, spelling));
}

/** With fewer skills than this in the job text, a percentage means nothing. */
export const MIN_SKILLS = 3;

export interface MatchResult {
  /** False when no CV skills are saved: there is nothing to score against. */
  hasSkills: boolean;
  /** Null when there are no CV skills, or too few skills in the job text. */
  score: number | null;
  /** Skills recognised in the job text. */
  total: number;
  matched: string[];
  gaps: string[];
  partial: string[];
  tips: string[];
}

/** Compares a job description with the member's skills (see parseSkills). */
export function analyseMatch(jd: string, skills: string[]): MatchResult {
  const text = jd.replace(/[^\S\n]+/g, ' ');
  const lower = text.toLowerCase();

  const mine = new Set(skills.map(skillName));
  const myGroups = new Set([...mine].map((skill) => GROUP_OF.get(skill)));
  // The listed skills, then the member's own that the list does not have.
  const candidates = new Set([...GROUP_OF.keys(), ...mine]);
  const found = [...candidates].filter((skill) => names(text, lower, skill));
  const total = found.length;

  if (!skills.length) {
    return {
      hasSkills: false, score: null, total, matched: [], partial: [], gaps: found,
      tips: ['Add your skills in the CV Builder and save, then analyse again to get a match score.'],
    };
  }

  const matched: string[] = [];
  const gaps: string[] = [];
  const partial: string[] = [];
  for (const skill of found) {
    if (mine.has(skill)) matched.push(skill);
    else if (GROUP_OF.has(skill) && myGroups.has(GROUP_OF.get(skill))) partial.push(skill);
    else gaps.push(skill);
  }

  const score = total < MIN_SKILLS ? null : Math.round((100 * (matched.length + 0.5 * partial.length)) / total);

  const tips: string[] = [];
  if (gaps.length) tips.push(`Add ${gaps.slice(0, 2).join(' and ')} to your CV if you have ${gaps.length > 1 ? 'them' : 'it'} — the job asks for ${gaps.length > 1 ? 'them' : 'it'} and ${gaps.length > 1 ? 'they are' : 'it is'} missing from your skills.`);
  if (partial.length) tips.push(`You’re close on ${partial[0]} — name your specific ${GROUP_OF.get(partial[0])} experience explicitly.`);
  if (matched.length) tips.push(`Lead your summary with ${matched.slice(0, 2).join(' and ')} — ${matched.length > 1 ? 'they’re' : 'it’s'} a top signal for this role.`);
  tips.push('Mirror the JD’s exact wording where you honestly can. Many ATS filters look for the literal keywords, not synonyms.');

  return { hasSkills: true, score, total, matched, gaps, partial, tips };
}
