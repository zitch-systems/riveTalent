// lib/rive/write.ts — the Rive AI tools that read and write: CV reading, CV
// rebuild, cover letter and mock interview. Each asks the AI once and then
// checks the answer against the CV (see facts.ts).
import { completeJson } from '@/lib/ai/json';
import type { AiConfig } from '@/lib/ai/provider';
import { factsOnly, pointsMissing, profileText, sentencesWithFacts, skillsInCv } from './facts';
import type { CvSource } from './read-file';
import { firstQuestionSchema, letterSchema, nextQuestionSchema, readingSchema, rebuildSchema, reportSchema } from './schemas';
import { INTERVIEW_QUESTIONS, type RiveInterviewStep, type RiveLetter, type RiveProfile, type RiveRebuild, type RiveTurn } from './types';
import { quoted, VOICE } from './voice';

/** The job a tool works towards. The company is empty when the member may not see it. */
export type RiveJob = { title: string; company: string; location: string; description: string };

const cvTag = (p: RiveProfile) => `<cv>\n${quoted(JSON.stringify({
  name: p.name, headline: p.headline, summary: p.summary, lives_in: p.location || p.country, years_of_experience: p.years || undefined,
  experience: p.experience.map((e, i) => ({ n: i + 1, ...e })),
  education: p.education, projects: p.projects, certificates: p.certificates, skills: p.skills, languages: p.languages,
}, null, 1))}\n</cv>`;

const jobTag = (job: RiveJob) => `<job>\nTitle: ${quoted(job.title)}\nEmployer: ${quoted(job.company) || 'name not shown'}\nLocation: ${quoted(job.location) || 'not stated'}\n${quoted(job.description) || 'No description was given. Go by the title.'}\n</job>`;

// ── Reading ────────────────────────────────────────────────────────────

const READ = `${VOICE}

Your task: read a CV and return it as data, complete and exact.
- is_cv: false when this is not a CV or résumé (then leave the profile empty). A LinkedIn export or a plain list of jobs counts as a CV.
- Copy names, employers, titles, schools and dates exactly as written. Fix only obvious scanning mistakes. Keep the points of each job in the person's own words. Leave out nothing about their work.
- Use an empty string or an empty list for what the CV does not say.
- linkedin, portfolio: full web addresses only.
- country: the country they live in, in English. Work it out from the city or the phone code when it is clear; otherwise leave it empty.
- skills: every skill, tool and method the CV names, each on its own, most relevant first.
- years: years of paid work, without counting overlapping jobs twice. level: what a hiring manager would call them now.
- field: the job board category that fits best. Customer support, virtual assistance and administration are "operations".
- roles: 3 to 6 job titles, as written in job ads, that this person could be hired for now. No step they are not ready for.
- searches: 4 to 8 short phrases of two or three words found inside the titles of such jobs, for example "customer support" or "data analyst". Specific enough that most hits are the right kind of work.
- strengths: three things that will impress a recruiter, each naming something from this CV. Under 18 words each.
- fixes: two to four changes that would help most, each saying what to change and where. Under 25 words each.`;

/** The profile in a CV, or null when it isn't one. */
export async function readProfile(source: CvSource, config: AiConfig): Promise<RiveProfile | null> {
  const { is_cv, profile } = await completeJson({
    tool: 'read', system: READ, schema: readingSchema, config, files: source.files, maxTokens: 12_000, timeoutMs: 75_000,
    prompt: source.files.length > 0 ? 'Read the CV in the attached file. If there are several pictures, they are its pages in order.' : `<cv>\n${quoted(source.text)}\n</cv>\n\nRead this CV.`,
  });
  return is_cv ? profile : null;
}

// ── Rebuilding ─────────────────────────────────────────────────────────

const REBUILD = `${VOICE}

Your task: rewrite this CV so a recruiter sees the fit within ten seconds and applicant tracking systems read it without trouble. The person will send it under their own name, so every word must be true.
- headline: their real kind of work, as a job title. No slogans.
- summary: two or three sentences: who they are, how long they have done it, their strongest proof, what they want to do next if the CV says so. No "I".
- experience: for every job use its n. Three to six points for recent jobs, one to three for old ones. Start with a strong verb, present tense for a current job. Say what they did, with what, and what came of it. Put the most relevant point first. Merge points that repeat. Keep every number they gave. Do not add numbers, tools or results they did not give.
- skills: the CV's skills, the most relevant first, named the way job ads name them when it is the same skill. Add none.
- changes: three to six short notes to the member on what you changed and why.
- questions: up to five facts that would make the CV stronger if the member knows them, such as "How many customers did you help on a normal day?". about: which job or part it belongs to.
- missing: what the job asks for that the CV does not show. Empty without a job.
With a job: use the job's words for things the person has really done, and lead with what the job asks for first. Never claim something only because the job asks for it.`;

export async function rebuildCv(profile: RiveProfile, job: RiveJob | null, config: AiConfig): Promise<RiveRebuild> {
  const answer = await completeJson({
    tool: 'rebuild', system: REBUILD, schema: rebuildSchema, config, maxTokens: 12_000, timeoutMs: 75_000,
    prompt: `${cvTag(profile)}\n\n${job ? `${jobTag(job)}\n\nRebuild the CV for this job.` : 'Rebuild the CV for the kind of work this person does. There is no particular job.'}`,
  });
  const source = profileText(profile);
  const points = new Map(answer.experience.map(e => [e.n, e.bullets]));
  const [summary] = factsOnly([answer.summary], source);
  const skills = skillsInCv(answer.skills, source);
  const listed = new Set(skills.map(s => s.toLowerCase()));
  return {
    headline: answer.headline || profile.headline,
    summary: summary || profile.summary,
    experience: profile.experience.map((job, i) => {
      const written = points.get(i + 1) ?? [];
      const honest = factsOnly(written, source);
      if (honest.length === 0) return { bullets: job.bullets };
      // A point that goes may have been the only one about something true.
      return { bullets: honest.length === written.length ? honest : [...honest, ...pointsMissing(job.bullets, honest)] };
    }),
    // Ordering skills must not lose one.
    skills: [...skills, ...profile.skills.filter(s => !listed.has(s.toLowerCase()))],
    changes: answer.changes,
    questions: answer.questions,
    missing: job ? answer.missing : [],
  };
}

// ── Cover letter ───────────────────────────────────────────────────────

const LETTER = `${VOICE}

Your task: write the cover letter this person would write on their best day, for this job. Write as "I".
- Three or four short paragraphs, 180 to 260 words together. For the tone "Short and direct": two or three paragraphs, under 150 words.
- First paragraph: the job, and the one true thing about them that matters most for it. Do not open with "I am writing to apply".
- Middle: two proofs from the CV that answer what the job asks for. Say what they did and what came of it.
- If the job needs something the CV does not show, do not claim it. Leave it out, or say in one sentence how something they have done prepares them for it.
- If it helps, one sentence on remote work, only from what the CV shows.
- End with a simple next step. No flattery, no clichés.
- greeting: "Dear hiring team," unless the ad names a person. closing: a short sign-off such as "Kind regards,". Do not write the name.
- If the employer's name is not shown, write "your team" or "your company". Never guess it.
- subject: a short email subject with the job title.`;

export async function writeLetter(profile: RiveProfile, job: RiveJob, tone: string, config: AiConfig): Promise<RiveLetter> {
  const answer = await completeJson({
    tool: 'cover', system: LETTER, schema: letterSchema, config, maxTokens: 6_000,
    prompt: `${cvTag(profile)}\n\n${jobTag(job)}\n\nTone: ${tone}. Write the letter.`,
  });
  // A number may come from the CV or from the job ad.
  const source = `${profileText(profile)}\n${job.title}\n${job.description}`;
  const paragraphs = answer.paragraphs.map(p => sentencesWithFacts(p, source)).filter(Boolean);
  return {
    subject: answer.subject,
    text: [answer.greeting, ...paragraphs, `${answer.closing}\n${profile.name}`.trim()].filter(Boolean).join('\n\n'),
  };
}

// ── Mock interview ─────────────────────────────────────────────────────

const INTERVIEW = `${VOICE}

Your task: hold a realistic first interview for a remote job, ${INTERVIEW_QUESTIONS} questions long, one at a time. You are the hiring manager: friendly, curious, to the point.
- Question 1 opens and lets them introduce themselves for this job. Then two or three questions on the real work in the job ad, one on a situation they handled, one on working remotely (time zones, communication, focus). The last asks about motivation or what they expect.
- Ask one thing at a time, in one or two sentences, the way people talk. Build on what they said: if an answer was vague or raised something interesting, the next question may dig into it.
- Never repeat a question. Name the employer only when it is given. Nothing about age, family, religion, health or politics.
- focus: what the question tests, in one to three words, such as "Problem solving".

Feedback on an answer:
- score: 1 no real answer, 2 weak, 3 fair, 4 good, 5 would convince a hiring manager. Be fair: short answers typed on a phone can still be good.
- good: the one thing that worked, in one sentence. If nothing did, say what they could build on.
- improve: the one change that would help most, in one sentence.
- example: how they could have answered, in two to five spoken sentences as "I". Use only facts from the CV and their own answers. Where a fact is missing, write [say what it was] instead of making one up.`;

const transcript = (turns: RiveTurn[]) => turns.map((t, i) => `<turn n="${i + 1}">\nQuestion: ${quoted(t.question)}\n<answer>\n${quoted(t.answer) || '(no answer)'}\n</answer>${t.feedback ? `\nScore: ${t.feedback.score}` : ''}\n</turn>`).join('\n');

/** The next step: the first question, or feedback on the last answer with the
 *  next question or, after the last one, the report. */
export async function interviewStep(profile: RiveProfile | null, job: RiveJob, turns: RiveTurn[], config: AiConfig): Promise<RiveInterviewStep> {
  const about = `${profile ? cvTag(profile) : '<cv>\nNot given.\n</cv>'}\n\n${jobTag(job)}`;
  const ask = { tool: 'interview', system: INTERVIEW, config, maxTokens: 5_000, timeoutMs: 45_000 };
  if (turns.length === 0) {
    return { feedback: null, report: null, next: await completeJson({ ...ask, schema: firstQuestionSchema, prompt: `${about}\n\nThe interview starts. Ask question 1.` }) };
  }
  const talk = `${about}\n\n<interview>\n${transcript(turns)}\n</interview>`;
  const source = [profile && profileText(profile), job.title, job.description, ...turns.map(t => t.answer)].filter(Boolean).join('\n');
  const honest = <T extends { example: string }>(feedback: T): T => ({ ...feedback, example: sentencesWithFacts(feedback.example, source) });

  if (turns.length < INTERVIEW_QUESTIONS) {
    const { feedback, next } = await completeJson({ ...ask, schema: nextQuestionSchema, prompt: `${talk}\n\nGive feedback on answer ${turns.length} and ask question ${turns.length + 1} of ${INTERVIEW_QUESTIONS}.` });
    return { feedback: honest(feedback), next, report: null };
  }
  const { feedback, report } = await completeJson({ ...ask, schema: reportSchema, prompt: `${talk}\n\nGive feedback on answer ${turns.length}. That was the last question, so also give the report: a summary of how the interview went in two sentences, up to three strengths and up to three things to practise, each tied to something they said.` });
  const scores = [...turns.slice(0, -1).flatMap(t => t.feedback?.score ?? []), feedback.score];
  return { feedback: honest(feedback), next: null, report: { ...report, overall: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 20) } };
}
