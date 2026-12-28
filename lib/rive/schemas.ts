// lib/rive/schemas.ts — zod checks for what members send and what the AI
// answers. Text that is too long is shortened, not refused: a long answer from
// the AI is still a good answer.
import { z } from 'zod';
import { LETTER_TONES, MAX_ANSWER } from './types';

/** The whole words that fit, with an ellipsis if there were more. */
const fit = (text: string, max: number) => text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
const line = (max: number) => z.string().transform(s => fit(s.replace(/\s+/g, ' ').trim(), max));
const list = <T extends z.ZodType>(item: T, max: number) => z.array(item).transform(items => items.slice(0, max));
/** Lines of text, without the empty ones. */
const lines = (length: number, max: number) => z.array(line(length)).transform(items => items.filter(Boolean).slice(0, max));
const whole = (min: number, max: number) => z.number().transform(n => Math.min(max, Math.max(min, Math.round(n))));

export const FIELDS = ['engineering', 'design', 'marketing', 'finance', 'sales', 'data', 'hr', 'product', 'legal', 'operations', 'other'] as const;

export const profileSchema = z.object({
  name: line(120), headline: line(160), email: line(160), phone: line(60), location: line(120), country: line(60),
  linkedin: line(200), portfolio: line(200), summary: line(1_500),
  experience: list(z.object({
    title: line(140), company: line(140), location: line(120), start: line(30), end: line(30), bullets: lines(1_500, 40),
  }), 15),
  education: list(z.object({ qualification: line(200), school: line(160), start: line(30), end: line(30) }), 8),
  projects: list(z.object({ name: line(140), detail: line(500) }), 8),
  certificates: lines(200, 20), skills: lines(100, 80), languages: lines(60, 10),
  years: whole(0, 60),
  level: z.enum(['entry', 'mid', 'senior', 'lead', 'executive']),
  field: z.enum(FIELDS),
  roles: lines(80, 6), searches: lines(40, 8),
  strengths: lines(200, 3), fixes: lines(240, 4),
});

/** What the AI answers when it reads a file: the profile, or that it is no CV. */
export const readingSchema = z.object({ is_cv: z.boolean(), profile: profileSchema });

export const jobInputSchema = z.union([
  z.object({ id: z.uuid() }),
  z.object({ title: line(140).pipe(z.string().min(2)), company: line(140), description: z.string().transform(s => s.trim().slice(0, 8_000)) }),
]);

export const rankingSchema = z.object({
  jobs: z.array(z.object({
    n: z.number(),
    skills: whole(0, 40), experience: whole(0, 30), field: whole(0, 20), location: whole(0, 10),
    why: lines(170, 2), gaps: lines(140, 2),
  })),
});

export const rebuildSchema = z.object({
  headline: line(160), summary: line(1_200),
  experience: z.array(z.object({ n: z.number(), bullets: lines(400, 7) })),
  skills: lines(60, 40),
  changes: lines(260, 6),
  questions: list(z.object({ about: line(140), ask: line(240) }), 5),
  missing: lines(200, 6),
});

export const letterSchema = z.object({
  subject: line(160), greeting: line(120), paragraphs: lines(1_400, 5), closing: line(80),
});
export const toneSchema = z.enum(LETTER_TONES);

const question = { question: line(600).pipe(z.string().min(8)), focus: line(60) };
const feedback = z.object({ score: whole(1, 5), good: line(400), improve: line(400), example: line(1_200) });
export const firstQuestionSchema = z.object(question);
export const nextQuestionSchema = z.object({ feedback, next: z.object(question) });
export const reportSchema = z.object({ feedback, report: z.object({ summary: line(500), strengths: lines(220, 3), practise: lines(240, 3) }) });

export const turnsSchema = z.array(z.object({
  question: line(600), focus: line(60),
  answer: z.string().transform(s => s.trim().slice(0, MAX_ANSWER)),
  feedback: feedback.nullable(),
})).max(6);
