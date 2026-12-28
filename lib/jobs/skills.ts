// lib/jobs/skills.ts — the skills a job's text asks for, shared by every importer.

// Nobody writes these by accident, so they count in any capitals.
const NAMES = [
  'Python', 'JavaScript', 'TypeScript', 'Java', 'Kotlin', 'Node.js', 'Next.js', 'Django', 'Laravel',
  'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'GraphQL', 'dbt',
  'AWS', 'GCP', 'Azure', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD',
  'PyTorch', 'TensorFlow', 'NLP', 'Tableau', 'Power BI',
  'Figma', 'Salesforce', 'HubSpot', 'QuickBooks', 'Jira', 'Twilio',
];

/** The word as one item of a list: "Python, Go and Rust", "(Excel, Word)". */
const listed = (word: string) =>
  String.raw`(?:[,/(:•]\s*|\b(?:and|or|in|with|using|like)\s+)${word}(?=\s*[,/);]|\.?\s*$|\.\s|\s+(?:and|or)\s)`;

// These are everyday words too: "ready to go", "the rest of the team", "excel
// in a fast-paced role". They count only when written the way the skill is.
const EVERYDAY: Record<string, RegExp> = {
  React:   /\bReact(?:\.?js|JS| Native)?\b(?! (?:to|quickly|swiftly|fast|calmly)\b)/,
  Vue:     /\bVue(?:\.?js|JS)?\b/,
  Angular: /\bAngular(?:JS)?\b/,
  Go:      new RegExp(String.raw`\b[Gg]o[Ll]ang\b|\bGo (?:[Dd]eveloper|[Ee]ngineer|programming|services|microservices)\b|${listed('Go')}`, 'm'),
  Rust:    /\bRust\b/,
  Swift:   /\bSwift(?:UI)?\b/,
  Rails:   /\bRails\b/,
  Spring:  /\bSpring (?:Boot|Framework|MVC|Cloud)\b/,
  REST:    /\bREST(?:ful)?\b/,
  Spark:   new RegExp(String.raw`\b(?:Apache Spark|PySpark|Spark (?:SQL|Streaming))\b|${listed('Spark')}`, 'm'),
  Airflow: /\bAirflow\b/,
  Git:     /\bGit\b/,
  Excel:   new RegExp(String.raw`\b(?:MS|Microsoft|Office|[Aa]dvanced) Excel\b|\bExcel (?:skills|spreadsheets?|models?|formulas|macros|modell?ing)\b|${listed('Excel')}`, 'm'),
  SAP:     /\bSAP\b/,
};

const PATTERNS: Array<[string, RegExp]> = [
  ...NAMES.map((name): [string, RegExp] =>
    [name, new RegExp(`(?<![\\w.])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\w)`, 'i')]),
  ...Object.entries(EVERYDAY),
];
const MOST_SKILLS = 8;

/** The skills a job's title and description ask for, at most eight. */
export function extractSkills(text: string): string[] {
  return PATTERNS.filter(([, pattern]) => pattern.test(text)).map(([name]) => name).slice(0, MOST_SKILLS);
}

/** A stored job's skills without the everyday words its text doesn't use as a
 *  skill. Older imports read "ready to go" as the language Go. */
export function confirmedSkills(
  { title, description, skills }: { title?: string | null; description?: string | null; skills?: string[] | null },
): string[] {
  if (!description) return skills ?? [];
  const text = `${title ?? ''}\n${description}`;
  return (skills ?? []).filter(skill => !Object.hasOwn(EVERYDAY, skill) || EVERYDAY[skill].test(text));
}
