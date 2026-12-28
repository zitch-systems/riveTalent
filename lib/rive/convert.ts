// lib/rive/convert.ts — between the profile Rive AI reads from a CV and the
// draft the CV Builder edits.
import type { CvDraft } from '@/lib/member/drafts';
import type { RiveProfile, RiveRebuild } from './types';

const split = (text: string | undefined, by: RegExp) => (text ?? '').split(by).map(s => s.replace(/^\s*[•▪●*–-]\s+/, '').trim()).filter(Boolean);
const filled = (row: object) => Object.values(row).some(v => typeof v === 'string' && v.trim());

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
    certificates: split(cv.certificates, /\n/), skills: split(cv.skills, /,/), languages: split(cv.languages, /,/),
    country: known?.country ?? '', years: known?.years ?? 0, level: known?.level ?? 'mid', field: known?.field ?? 'other',
    roles: known?.roles ?? [text(cv.headline)].filter(Boolean), searches: known?.searches ?? [],
    strengths: known?.strengths ?? [], fixes: known?.fixes ?? [],
  };
}

/** The rebuilt words in the draft they were made from. */
export function applyRebuild(cv: CvDraft, rebuild: RiveRebuild): CvDraft {
  let n = 0;
  return {
    ...cv, headline: rebuild.headline, summary: rebuild.summary, skills: rebuild.skills.join(', '),
    // Empty rows were not sent, so they don't count.
    experience: (cv.experience ?? []).map(e => {
      if (!filled(e)) return e;
      const { bullets } = rebuild.experience[n++] ?? {};
      return bullets ? { ...e, desc: bullets.join('\n') } : e;
    }),
  };
}
