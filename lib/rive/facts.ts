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
    p.name, p.headline, p.summary, p.location, `${p.years} years`,
    ...p.experience.flatMap(e => [e.title, e.company, e.location, e.start, e.end, ...e.bullets]),
    ...p.education.flatMap(e => [e.qualification, e.school, e.start, e.end]),
    ...p.projects.flatMap(x => [x.name, x.detail]),
    ...p.certificates, p.skills.join(', '), ...p.languages,
  ].filter(Boolean).join('\n');
}

const numbers = (text: string) => new Set((text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map(n => n.replace(/,/g, '').replace(/^0+(?=\d)/, '')));

function saysMore(text: string, source: string): boolean {
  const known = numbers(source);
  if ([...numbers(text)].some(n => !known.has(n))) return true;
  const tools = source.toLowerCase();
  return extractSkills(text).some(tool => !tools.includes(tool.toLowerCase()));
}

/** The points that claim nothing the source doesn't. */
export const factsOnly = (points: string[], source: string) => points.filter(point => !saysMore(point, source));

/** The text without the sentences that give a number the source doesn't have. */
export function sentencesWithFacts(text: string, source: string): string {
  const known = numbers(source);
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
