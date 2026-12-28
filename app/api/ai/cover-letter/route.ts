// Writes a cover letter from the member's CV and a job.
import { jsonBody, loadJob, RiveError, riveRoute } from '@/lib/rive/request';
import { jobInputSchema, profileSchema, toneSchema } from '@/lib/rive/schemas';
import type { RiveProfile } from '@/lib/rive/types';
import { writeLetter, type RiveJob } from '@/lib/rive/write';

export const maxDuration = 180;

export const POST = riveRoute<{ profile: RiveProfile; job: RiveJob; tone: string }>('cover', {
  async read(req, context) {
    const body = await jsonBody(req);
    const { data: profile } = profileSchema.safeParse(body.profile);
    if (!profile) throw new RiveError('Upload your CV first.');
    const { data: job } = jobInputSchema.safeParse(body.job);
    if (!job) throw new RiveError('Add the job title first.');
    return { profile, job: await loadJob(job, context), tone: toneSchema.catch('Professional').parse(body.tone) };
  },
  run: async ({ profile, job, tone }, { config }) => ({ letter: await writeLetter(profile, job, tone, config) }),
});
