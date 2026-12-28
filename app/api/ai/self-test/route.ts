// TEMPORARY, for the preview only. Proves that the real AI answers, with a made-up
// CV that says so. Everywhere else this address does not exist. Removed before release.
import { NextResponse, type NextRequest } from 'next/server';
import { loadActiveAiConfig } from '@/lib/ai/provider';
import { sharedRateLimit } from '@/lib/rate-limit-shared';
import { matchJobs } from '@/lib/rive/match';
import { readCvFiles } from '@/lib/rive/read-file';
import { interviewStep, readProfile, rebuildCv, writeLetter } from '@/lib/rive/write';
import { sampleProfile } from '@/lib/test/rive';
import { PHOTO } from './photo';
import type { RiveProfile } from '@/lib/rive/types';

export const maxDuration = 180;
const MODELS = ['claude-sonnet-4-6', 'claude-sonnet-5-6', 'claude-haiku-5-5'];
const PDF = 'JVBERi0xLjMKJZOMi54gUmVwb3J0TGFiIEdlbmVyYXRlZCBQREYgZG9jdW1lbnQgKG9wZW5zb3VyY2UpCjEgMCBvYmoKPDwKL0YxIDIgMCBSIC9GMiAzIDAgUgo+PgplbmRvYmoKMiAwIG9iago8PAovQmFzZUZvbnQgL0hlbHZldGljYSAvRW5jb2RpbmcgL1dpbkFuc2lFbmNvZGluZyAvTmFtZSAvRjEgL1N1YnR5cGUgL1R5cGUxIC9UeXBlIC9Gb250Cj4+CmVuZG9iagozIDAgb2JqCjw8Ci9CYXNlRm9udCAvSGVsdmV0aWNhLUJvbGQgL0VuY29kaW5nIC9XaW5BbnNpRW5jb2RpbmcgL05hbWUgL0YyIC9TdWJ0eXBlIC9UeXBlMSAvVHlwZSAvRm9udAo+PgplbmRvYmoKNCAwIG9iago8PAovQ29udGVudHMgOCAwIFIgL01lZGlhQm94IFsgMCAwIDU5NS4yNzU2IDg0MS44ODk4IF0gL1BhcmVudCA3IDAgUiAvUmVzb3VyY2VzIDw8Ci9Gb250IDEgMCBSIC9Qcm9jU2V0IFsgL1BERiAvVGV4dCAvSW1hZ2VCIC9JbWFnZUMgL0ltYWdlSSBdCj4+IC9Sb3RhdGUgMCAvVHJhbnMgPDwKCj4+IAogIC9UeXBlIC9QYWdlCj4+CmVuZG9iago1IDAgb2JqCjw8Ci9QYWdlTW9kZSAvVXNlTm9uZSAvUGFnZXMgNyAwIFIgL1R5cGUgL0NhdGFsb2cKPj4KZW5kb2JqCjYgMCBvYmoKPDwKL0F1dGhvciAoYW5vbnltb3VzKSAvQ3JlYXRpb25EYXRlIChEOjIwMjYxMjI4MTkzMjIwKzAwJzAwJykgL0NyZWF0b3IgKGFub255bW91cykgL0tleXdvcmRzICgpIC9Nb2REYXRlIChEOjIwMjYxMjI4MTkzMjIwKzAwJzAwJykgL1Byb2R1Y2VyIChSZXBvcnRMYWIgUERGIExpYnJhcnkgLSBcKG9wZW5zb3VyY2VcKSkgCiAgL1N1YmplY3QgKHVuc3BlY2lmaWVkKSAvVGl0bGUgKHVudGl0bGVkKSAvVHJhcHBlZCAvRmFsc2UKPj4KZW5kb2JqCjcgMCBvYmoKPDwKL0NvdW50IDEgL0tpZHMgWyA0IDAgUiBdIC9UeXBlIC9QYWdlcwo+PgplbmRvYmoKOCAwIG9iago8PAovRmlsdGVyIFsgL0FTQ0lJODVEZWNvZGUgL0ZsYXRlRGVjb2RlIF0gL0xlbmd0aCA5ODUKPj4Kc3RyZWFtCkdhdCUiOWlLZSMmQUBaY3AnQGRvW1VZZUcuZyxyJ2lGQFptRDI0JFlZQEE7T25qais9Ukp1dWEvWjJFa1RVSlI4KSgiIkdxcWcpOCFxPkZmb1A8OmAqK2VYKCxfLiJqWEZxX01NXWVLVFJWY3A4ckktdFlmYVdaOVluKD86SVZpSVM5QlIwZF47QmlXQWtjSlMnWy82QUtKXkowK2ZoOypWNTpdWmZuJks7QTA6ZGVAIjAwaCEwYDlWVyMyPStJPTBXcGFrMCdjQmQ0UXIwT001aTwhSTZFPE4mYjNCKSYtQmUyWmZpY0ljJDAla2RZaidrZCJENSksaTJWb0gyUVREITswXmg6IlhsbCI8bSdsVD1ZR2NzbnJuIWpaYzRQKU1uLWR1NWBNV1w0M1ZuYTQ2WiFzXzg5RC0qPiciQkBiLDszKENtJGFDTiwnWlNTMXVLJjNiWWRGbEl0O3U3W21wJjNCczNpLjVALXQ0cWtCMlc1dFJmZzBzdE9TRywtPjhbcG4wIWg0LWsvbTVocUtWTyVydDhzMi9aQSMsZyheUSU7a0hqVWJCUiozTCVoQl5TbShKTnAqS1JPY1QvbVItZWM8WlEjPG5DV29lWkJPUzAqblVrPFRsOmg1VEZeYGYsdDdIUFNAOF47KjBYOllbTW5qbUtcVU5vbipLYytdZWxCKF8iXzRkLS5XQFdKZEJTMUNLcyRaU1NdOz0lVyR0JFhWRmpESSFrXmI4ITFNZWdvN1EuL25IVmFWPGI6JFErSDEyLyduTWRQNGRNJi5ZdTU8K2VfRVReTEppJ2dnSSRkQl1WN0ZHVFxrbC41VCgsWmBHLy0mJG5bT3AvIzJQMiltP3IsYkNXZWhoMz8kV1xySUllbEFdXF1IM1hTYCQ1JFFGIS5BQkh1NikwcUJIcDBHOVxJJGktSUVXaFE+ZWg2ckp1SSlQPSg8TyJPPS4hRFg/Y2lxYVxlP1VvMT1IN00vcE9MbzVATWZaNlJSUyU7K01nT2lcWj9rWkwsdU4/YVdPUFBXRlJmTGo7OWE4RSNsUjxmRiIjZmhiRlpmbC4pVVxAVWYhaWc3LjhQT1FLSF5MP0pFUCJoMCpbPV9WY0Y0XTRDdThVUGgoXEFDWTo2U29dYUsnMj1HZmtnJ2AoWUlGOkJCNzhwNlx1MDktXihvVkFhY2BhND8vVUg4VGMsdU5lTj0rUlspZWtORVJibilQV0NsP05aYFItaCJRV0FUJzc0LGBJSS5hbUFOZm9fLmMyRmxkJGc+WGhWclhMWUpycGIoKjNfLVRRXVhsJlc5SWdRfj5lbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA5CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDA2MSAwMDAwMCBuIAowMDAwMDAwMTAyIDAwMDAwIG4gCjAwMDAwMDAyMDkgMDAwMDAgbiAKMDAwMDAwMDMyMSAwMDAwMCBuIAowMDAwMDAwNTI0IDAwMDAwIG4gCjAwMDAwMDA1OTIgMDAwMDAgbiAKMDAwMDAwMDg1MyAwMDAwMCBuIAowMDAwMDAwOTEyIDAwMDAwIG4gCnRyYWlsZXIKPDwKL0lEIApbPDZiMDA1ZWMzZDk5NGRmM2EyOWQ0YjQxNDc3Y2ZhN2JiPjw2YjAwNWVjM2Q5OTRkZjNhMjlkNGI0MTQ3N2NmYTdiYj5dCiUgUmVwb3J0TGFiIGdlbmVyYXRlZCBQREYgZG9jdW1lbnQgLS0gZGlnZXN0IChvcGVuc291cmNlKQoKL0luZm8gNiAwIFIKL1Jvb3QgNSAwIFIKL1NpemUgOQo+PgpzdGFydHhyZWYKMTk4NwolJUVPRgo=';
const JOB = { title: 'Senior Customer Support Specialist', company: '', location: 'Worldwide', description: 'You answer customers of our billing software by chat and email, about 50 conversations a day, and write help articles. Requirements: 3+ years in support, excellent written English, experience with Intercom or Zendesk, able to overlap 4 hours with US Eastern time. Bonus: basic SQL.' };
const profile: RiveProfile = sampleProfile({
  name: 'Chidera Example', headline: 'Customer Support Representative', summary: 'I am a hardworking individual with 4 years experience in customer service looking for a remote role.', years: 6, field: 'operations',
  experience: [
    { title: 'Customer Service Representative', company: 'Example Telecom', location: 'Lagos', start: 'March 2022', end: 'Present', bullets: ['Responsible for answering customers on live chat and email with Zendesk, about 45 tickets per day', 'Help customers with billing and refund issues', 'Trained 3 new staff', 'Wrote answers for the help page'] },
    { title: 'Front Desk Officer', company: 'Example Hotels', location: 'Ibadan', start: 'Jan 2020', end: 'Feb 2022', bullets: ['Attended to guests and handled phone calls', 'Used Microsoft Excel to keep booking records', 'Solved complaints from guests'] },
  ],
  skills: ['Zendesk', 'Live chat', 'Email support', 'Microsoft Excel', 'Google Docs', 'Communication', 'Problem solving'],
  roles: ['Customer Support Specialist', 'Customer Service Representative', 'Technical Support Representative'], searches: ['customer support', 'customer service', 'support specialist', 'customer experience', 'support representative'],
});

export async function GET(req: NextRequest) {
  if (process.env.VERCEL_ENV !== 'preview') return new NextResponse(null, { status: 404 });
  const limit = await sharedRateLimit('ai:self-test', 80, 24 * 60 * 60 * 1000);
  if (!limit.success) return NextResponse.json({ error: 'limit' }, { status: 429 });
  const active = await loadActiveAiConfig();
  if (!active) return NextResponse.json({ error: 'no provider' });
  const query = req.nextUrl.searchParams;
  const model = MODELS.find(m => m === query.get('model')) ?? active.model;
  const config = { ...active, model };
  const started = Date.now();
  const answer = { question: 'Tell me about yourself and why this job interests you?', focus: 'Opening', answer: 'I have worked in support for a telecom company. I answer many chats every day and I like helping people.', feedback: null };
  const steps: Record<string, () => Promise<unknown>> = {
    read: async () => readProfile(await readCvFiles([new File([Buffer.from(PDF, 'base64')], 'cv.pdf')], true), config),
    photo: async () => readProfile(await readCvFiles([new File([Buffer.from(PHOTO, 'base64')], 'cv.jpg')], true), config),
    match: () => matchJobs(profile, { userId: '00000000-0000-4000-8000-000000000000', seePaid: false, seeCompany: false, config }),
    rebuild: () => rebuildCv(profile, JOB, config),
    cover: () => writeLetter(profile, JOB, 'Warm', config),
    interview: () => interviewStep(profile, JOB, [answer], config),
    report: () => interviewStep(profile, JOB, [...Array.from({ length: 5 }, () => ({ ...answer, feedback: { score: 3, good: 'a', improve: 'b', example: 'c' } })), answer], config),
  };
  const step = query.get('step') ?? '';
  if (!Object.hasOwn(steps, step)) return NextResponse.json({ steps: Object.keys(steps), model });
  try {
    return NextResponse.json({ step, model, result: await steps[step](), ms: Date.now() - started });
  } catch (err: any) {
    return NextResponse.json({ step, model, error: String(err?.message ?? err).slice(0, 200), ms: Date.now() - started });
  }
}
