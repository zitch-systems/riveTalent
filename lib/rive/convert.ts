// lib/rive/convert.ts — between the profile Rive AI reads from a CV and the
// draft the CV Builder edits.
import type { CvDraft } from '@/lib/member/drafts';
import type { RiveProfile, RiveRebuild } from './types';

const split = (text: string | undefined, by: RegExp) => (text ?? '').split(by).map(s => s.replace(/^\s*[•▪●*–-]\s+/, '').trim()).filter(Boolean);
const filled = (row: object) => Object.values(row).some(v => typeof v === 'string' && v.trim());

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');

/** "March 2022", "03/2022", "2022-03" or "2022" as a number of months. */
function monthOf(date: string, end: boolean): number | null {
  const now = new Date();
  if (end && (!date || /present|now|current|today|date/i.test(date))) return now.getFullYear() * 12 + now.getMonth();
  const year = /(?:19|20)\d\d/.exec(date);
  if (!year) return null;
  const named = MONTHS.findIndex(m => new RegExp(`\\b${m}`, 'i').test(date));
  const number = Number(/\b(0?[1-9]|1[0-2])\b/.exec(date.replace(year[0], ' '))?.[1] ?? 1) - 1;
  return Number(year[0]) * 12 + (named >= 0 ? named : number);
}

/** Whole years of work in these jobs. Months in two jobs count once. */
export function yearsWorked(jobs: { start: string; end: string }[]): number {
  const worked = new Set<number>();
  for (const { start, end } of jobs) {
    const [from, to] = [monthOf(start, false), monthOf(end, true)];
    if (from === null || to === null) continue;
    for (let month = from; month < Math.min(to, from + 720); month += 1) worked.add(month);
  }
  return Math.floor(worked.size / 12);
}

export function profileToCv(p: RiveProfile): CvDraft {
  return {
    name: p.name, headline: p.headline, email: p.email, phone: p.phone, location: p.location,
    linkedin: p.linkedin, portfolio: p.portfolio, summary: p.summary,
    experience: p.experience.map(e => ({ title: e.title, company: e.company, start: e.start, end: e.end, desc: e.bullets.join('\n') })),
    education: p.education, projects: p.projects,
    certificates: p.certificates.join('\n'), skills: p.skills.join(', '), languages: p.languages.join(', '),
  };
}

/** The draft as a profile. What a draft doesn't hold (country, roles, level)
 *  comes from the CV Rive AI read before, if there is one. */
export function cvToProfile(cv: CvDraft, known: RiveProfile | null): RiveProfile {
  const text = (value: string | undefined) => value?.trim() ?? '';
  return {
    name: text(cv.name), headline: text(cv.headline), email: text(cv.email), phone: text(cv.phone), location: text(cv.location),
    linkedin: text(cv.linkedin), portfolio: text(cv.portfolio), summary: text(cv.summary),
    experience: (cv.experience ?? []).filter(filled).map((e, i) => ({
      title: text(e.title), company: text(e.company), start: text(e.start), end: text(e.end),
      location: known?.experience[i]?.company === text(e.company) ? known.experience[i].location : '',
      bullets: split(e.desc, /\n/),
    })),
    education: (cv.education ?? []).filter(filled), projects: (cv.projects ?? []).filter(filled),
    certificates: split(cv.certificates, /\n/), skills: split(cv.skills, /[,;\n]/), languages: split(cv.languages, /[,;\n]/),
    country: known?.country ?? '', years: known?.years || yearsWorked(cv.experience ?? []), level: known?.level ?? 'mid', field: known?.field ?? 'other',
    roles: known?.roles ?? [...new Set([cv.headline, ...(cv.experience ?? []).map(e => e.title)].map(text).filter(Boolean))].slice(0, 6), searches: known?.searches ?? [],
    strengths: known?.strengths ?? [], fixes: known?.fixes ?? [],
  };
}

type Job = NonNullable<CvDraft['experience']>[number];
const sameJob = (a: Job, b: Job) => a.title.trim() === b.title.trim() && a.company.trim() === b.company.trim() && a.start.trim() === b.start.trim();

/** The rebuilt words in the draft. `before` is the draft the rebuild was made
 *  from: what the member has written since then stays. */
export function applyRebuild(cv: CvDraft, rebuild: RiveRebuild, before: CvDraft = cv): CvDraft {
  // Empty rows were not sent, so they have no rebuilt points.
  const rebuilt = (before.experience ?? []).filter(filled).map((job, i) => ({ job, bullets: rebuild.experience[i]?.bullets }));
  const added = (now: string | undefined, then: string | undefined, by: RegExp) => {
    const known = new Set(split(then, by));
    return split(now, by).filter(item => !known.has(item));
  };
  return {
    ...cv,
    headline: cv.headline === before.headline ? rebuild.headline : cv.headline,
    summary: cv.summary === before.summary ? rebuild.summary : cv.summary,
    skills: [...rebuild.skills, ...added(cv.skills, before.skills, /[,;\n]/)].join(', '),
    experience: (cv.experience ?? []).map(e => {
      const at = rebuilt.findIndex(r => sameJob(r.job, e));
      const [found] = at < 0 ? [] : rebuilt.splice(at, 1);
      return found?.bullets ? { ...e, desc: [...found.bullets, ...added(e.desc, found.job.desc, /\n/)].join('\n') } : e;
    }),
  };
}
