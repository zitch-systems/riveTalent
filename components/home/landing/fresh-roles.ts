// Which roles lead the landing row, and the picture each one carries.
import type { LandingJob } from '@/components/home/deep-ocean/helpers';
import { EARTH, jobPhoto, type SlicePhoto } from '@/components/jobs/slice-photos';
import { hiringLocationDisclosure } from '@/lib/jobs/location-disclosure';

export interface FreshRole {
  job: LandingJob;
  /** Where it hires, or a plain statement that the listing doesn't say. */
  place: string;
  photo: SlicePhoto;
}

/**
 * Takes the roles in the order they come (featured, then newest) and moves
 * forward the ones that tell a visitor most: worldwide first, then those that
 * name a place. A picture leads one card only, two for worldwide, so the row
 * moves around the world. Everything else only fills empty spots.
 */
export function pickRoles(jobs: LandingJob[], count = 6): FreshRole[] {
  const shown = new Map<string, number>();
  const ranked = jobs.map(job => {
    const { label, uncertain } = hiringLocationDisclosure(job.location, true);
    const photo = jobPhoto(job.category, job.location);
    const worldwide = photo === EARTH;
    const times = shown.get(photo.src) ?? 0;
    const leads = job.featured || (!uncertain && times < (worldwide ? 2 : 1));
    if (leads) shown.set(photo.src, times + 1);
    const rank = job.featured ? 0 : !leads ? 3 : worldwide ? 1 : 2;
    return { rank, role: { job, photo, place: uncertain ? label : job.location } };
  });
  return ranked.sort((a, b) => a.rank - b.rank).slice(0, count).map(({ role }) => role);
}
