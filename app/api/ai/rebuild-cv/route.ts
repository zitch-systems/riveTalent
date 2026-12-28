// Rewrites a CV, for a job or for the member's kind of work.
import { jsonBody, loadJob, RiveError, riveRoute } from '@/lib/rive/request';
import { jobInputSchema, profileSchema } from '@/lib/rive/schemas';
import type { RiveProfile } from '@/lib/rive/types';
import { rebuildCv, type RiveJob } from '@/lib/rive/write';

export const maxDuration = 180;

export const POST = riveRoute<{ profile: RiveProfile; job: RiveJob | null }>('rebuild', {
  async read(req, context) {
    const body = await jsonBody(req);
    const { data: profile } = profileSchema.safeParse(body.profile);
    if (!profile || (profile.experience.length === 0 && profile.projects.length === 0 && profile.education.length === 0)) {
      throw new RiveError('Add your work, education or projects first, or upload your CV.');
    }
    if (body.job == null) return { profile, job: null };
    const { data: job } = jobInputSchema.safeParse(body.job);
    if (!job) throw new RiveError('Add the job title first.');
    return { profile, job: await loadJob(job, context) };
  },
  run: async ({ profile, job }, { config }) => ({ rebuild: await rebuildCv(profile, job, config) }),
});
