// lib/rive/facts.ts — keeps the AI to what the member's CV says.
//
// The prompts forbid inventing, and this checks. Employers, titles and dates
// are copied by code and never written by the AI. In the text it does write,
// a number or a well-known tool that is nowhere in the source gives an
// invented result away, so that point is left out.
import { extractSkills } from '@/lib/jobs/skills';
import type { RiveProfile } from './types';

/** Everything the CV says, as one text. */
export function profileText(p: RiveProfile): string {
  return [
    p.name, p.headline, p.summary, p.location, p.years > 0 && `${p.years} years`,
    ...p.experience.flatMap(e => [e.title, e.company, e.location, e.start, e.end, ...e.bullets]),
    ...p.education.flatMap(e => [e.qualification, e.school, e.start, e.end]),
    ...p.projects.flatMap(x => [x.name, x.detail]),
    ...p.certificates, p.skills.join(', '), ...p.languages,
  ].filter(Boolean).join('\n');
}

const digits = (n: string) => n.replace(/,/g, '').replace(/^0+(?=\d)/, '');
const numbers = (text: string) => new Set((text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map(digits));

const UNITS = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const NUMBER_WORD = new RegExp(`\\b(?:(${TENS.join('|')})(?:[ -](${UNITS.slice(0, 9).join('|')}))?|(${UNITS.join('|')}))\\b`, 'gi');

/** Every number a source gives, also the ones it writes as "five" or "45k". */
function numbersIn(source: string): Set<string> {
  const known = numbers(source);
  for (const [, ten, one, unit] of source.matchAll(NUMBER_WORD)) {
    known.add(String(ten ? (TENS.indexOf(ten.toLowerCase()) + 2) * 10 + (one ? UNITS.indexOf(one.toLowerCase()) + 1 : 0) : UNITS.indexOf(unit.toLowerCase()) + 1));
  }
  for (const [, n, times] of source.matchAll(/(\d[\d,]*(?:\.\d+)?) ?(k|m|thousand|million)\b/gi)) {
    known.add(String(Math.round(Number(digits(n)) * (/^[mM]/.test(times) ? 1_000_000 : 1_000))));
  }
  return known;
}

/** Other names people give the tools `extractSkills` knows. */
const NICKNAMES: [RegExp, string][] = [
  [/\bpostgres\b/gi, 'PostgreSQL'], [/\bk8s\b/gi, 'Kubernetes'], [/\bjs\b/gi, 'JavaScript'], [/\bts\b/gi, 'TypeScript'],
  [/\bnode ?js\b|\bnode\b/gi, 'Node.js'], [/\bnext ?js\b/gi, 'Next.js'], [/\bmongo\b/gi, 'MongoDB'], [/\bpowerbi\b/gi, 'Power BI'],
  [/\bgoogle cloud\b/gi, 'GCP'], [/\bamazon web services\b/gi, 'AWS'], [/\bquick books\b/gi, 'QuickBooks'], [/\bhub spot\b/gi, 'HubSpot'],
];

function saysMore(text: string, source: string): boolean {
  const known = numbersIn(source);
  if ([...numbers(text)].some(n => !known.has(n))) return true;
  const tools = `${source} ${NICKNAMES.filter(([pattern]) => source.search(pattern) >= 0).map(([, tool]) => tool).join(' ')}`.toLowerCase();
  return extractSkills(text).some(tool => !tools.includes(tool.toLowerCase()));
}

/** The points that claim nothing the source doesn't. */
export const factsOnly = (points: string[], source: string) => points.filter(point => !saysMore(point, source));

const contentWords = (text: string) => (text.toLowerCase().match(/[\p{L}\p{M}\p{N}]{4,}/gu) ?? []).map(w => w.slice(0, 5));

/** The person's own points that these don't cover. */
export function pointsMissing(own: string[], points: string[]): string[] {
  const said = new Set(contentWords(points.join(' ')));
  return own.filter(point => {
    const words = contentWords(point);
    return words.filter(w => said.has(w)).length < words.length / 2;
  });
}

/** The text without the sentences that give a number the source doesn't have. */
export function sentencesWithFacts(text: string, source: string): string {
  const known = numbersIn(source);
  return (text.match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?]*\s*/g) ?? [])
    .filter(sentence => [...numbers(sentence)].every(n => known.has(n)))
    .join('').trim();
}

const plain = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}+#]+/gu, ' ').trim()} `;

/** The skills the CV names somewhere. */
export function skillsInCv(skills: string[], source: string): string[] {
  const text = plain(source);
  return skills.filter(skill => text.includes(plain(skill)));
}
