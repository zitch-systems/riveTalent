// One step of a mock interview. The browser keeps the conversation and sends
// it along, so nothing about it is stored here.
import { jsonBody, loadJob, RiveError, riveRoute } from '@/lib/rive/request';
import { jobInputSchema, profileSchema, turnsSchema } from '@/lib/rive/schemas';
import { INTERVIEW_QUESTIONS, type RiveProfile, type RiveTurn } from '@/lib/rive/types';
import { interviewStep, type RiveJob } from '@/lib/rive/write';

export const maxDuration = 180;

export const POST = riveRoute<{ profile: RiveProfile | null; job: RiveJob; turns: RiveTurn[] }>('interview', {
  async read(req, context) {
    const body = await jsonBody(req);
    const { data: job } = jobInputSchema.safeParse(body.job);
    if (!job) throw new RiveError('Add the job title first.');
    const { data: turns } = turnsSchema.safeParse(body.turns ?? []);
    const last = turns?.at(-1);
    if (!turns || turns.slice(0, -1).some(t => !t.feedback) || (last && !last.answer)) throw new RiveError('Write your answer first.');
    const { data: profile } = profileSchema.safeParse(body.profile);
    return { profile: profile ?? null, job: await loadJob(job, context, turns.length > 0), turns };
  },
  isLaterStep: ({ turns }) => turns.length > 0,
  // A few more than the questions, for an answer sent twice on a bad connection.
  stepsPerUse: INTERVIEW_QUESTIONS + 2,
  run: ({ profile, job, turns }, { config }) => interviewStep(profile, job, turns, config),
});
