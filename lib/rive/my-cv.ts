// lib/rive/my-cv.ts — which CV the Rive AI tools work from.
import { isSampleCv, readCvDraft, type CvDraft, type DraftOwner } from '@/lib/member/drafts';
import { cvToProfile } from './convert';
import { readRive, type RiveMemory } from './store';
import type { RiveProfile } from './types';

/** The newer of the two CVs a member can have here: the one in the CV Builder
 *  once there is something in it, or one they uploaded after that. */
export function bestProfile(draft: CvDraft | null, read: RiveProfile | null, uploadIsNewer = false): RiveProfile | null {
  return hasCv(draft) && !(read && uploadIsNewer) ? cvToProfile(draft, read) : read;
}

/** Whether the CV Builder holds a CV of the member's own. */
function hasCv(draft: CvDraft | null): draft is CvDraft {
  if (!draft || isSampleCv(draft)) return false;
  const { experience, education, projects } = cvToProfile(draft, null);
  return experience.length + education.length + projects.length > 0;
}

export function myProfile(owner: DraftOwner): RiveProfile | null {
  const { profile, uploadIsNewer } = readRive(owner.id);
  return bestProfile(readCvDraft(owner), profile, uploadIsNewer);
}

/** Which of the two that is, to tell the member. */
export function cvInUse(owner: DraftOwner): 'builder' | 'upload' | null {
  const { profile, uploadIsNewer } = readRive(owner.id);
  if (hasCv(readCvDraft(owner)) && !(profile && uploadIsNewer)) return 'builder';
  return profile && 'upload';
}

/** The builder's CV by itself, without what is known from an uploaded one. */
export const builderProfile = (cv: CvDraft, country: string): RiveProfile => ({ ...cvToProfile(cv, null), country });

/** What to remember when a CV was uploaded outside the builder. Matches stay
 *  until there are new ones, because a member may have none left today. */
export function afterUpload(draft: CvDraft | null, { matches }: RiveMemory, found: RiveProfile) {
  return { profile: found, uploadIsNewer: hasCv(draft), matchesAreOld: matches !== null };
}

/** What to remember when the builder goes back to an earlier CV. If that shares
 *  no employer with the uploaded one, nothing known from the upload is true of it. */
export function backToCv(cv: CvDraft, { profile, matches }: RiveMemory): Partial<RiveMemory> {
  const employers = new Set(profile?.experience.map(e => e.company.trim().toLowerCase()));
  return cv.experience?.some(e => e.company.trim() && employers.has(e.company.trim().toLowerCase())) ? {}
    : { profile: builderProfile(cv, profile?.country ?? ''), matchesAreOld: matches !== null };
}
