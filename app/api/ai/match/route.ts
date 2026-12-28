// Finds the open jobs that fit a CV.
import { matchJobs } from '@/lib/rive/match';
import { jsonBody, RiveError, riveRoute } from '@/lib/rive/request';
import { profileSchema } from '@/lib/rive/schemas';
import type { RiveProfile } from '@/lib/rive/types';

export const maxDuration = 180;

export const POST = riveRoute<RiveProfile>('match', {
  async read(req) {
    const { data } = profileSchema.safeParse((await jsonBody(req)).profile);
    if (!data || data.roles.length + data.searches.length === 0) throw new RiveError('Upload your CV first.');
    return data;
  },
  run: async (profile, context) => ({ matches: await matchJobs(profile, context) }),
});
