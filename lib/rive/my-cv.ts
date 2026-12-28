// lib/rive/my-cv.ts — which CV the Rive AI tools work from.
import { isSampleCv, readCvDraft, type CvDraft, type DraftOwner } from '@/lib/member/drafts';
import { cvToProfile } from './convert';
import { readRive } from './store';
import type { RiveProfile } from './types';

/** The CV Builder's version once there is something in it, because the member
 *  works on that one. Until then the CV they uploaded. */
export function bestProfile(draft: CvDraft | null, read: RiveProfile | null): RiveProfile | null {
  if (!draft || isSampleCv(draft)) return read;
  const mine = cvToProfile(draft, read);
  return mine.experience.length + mine.education.length + mine.projects.length > 0 ? mine : read;
}

export const myProfile = (owner: DraftOwner) => bestProfile(readCvDraft(owner), readRive(owner.id).profile);
