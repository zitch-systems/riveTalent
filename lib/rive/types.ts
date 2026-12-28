// lib/rive/types.ts — what the Rive AI tools pass between browser and server.
// Types and plain values only, so the pages can use it.

export type RiveExperience = { title: string; company: string; location: string; start: string; end: string; bullets: string[] };
export type RiveEducation = { qualification: string; school: string; start: string; end: string };
export type RiveProject = { name: string; detail: string };
export type RiveLevel = 'entry' | 'mid' | 'senior' | 'lead' | 'executive';

/** A CV as Rive AI read it. */
export type RiveProfile = {
  name: string; headline: string; email: string; phone: string; location: string; country: string;
  linkedin: string; portfolio: string; summary: string;
  experience: RiveExperience[]; education: RiveEducation[]; projects: RiveProject[];
  certificates: string[]; skills: string[]; languages: string[];
  years: number; level: RiveLevel; field: string;
  /** Job titles this person could hold now. */
  roles: string[];
  /** Short phrases found in the titles of such jobs. */
  searches: string[];
  strengths: string[]; fixes: string[];
};

export type RiveMatch = {
  id: string; title: string; company: string; companyHidden: boolean; logo: string;
  location: string; locationStated: boolean; type: string; level: string; category: string;
  salaryMin: number | null; salaryMax: number | null; currency: string; posted: string;
  score: number; why: string[]; gaps: string[];
};

export type RiveRebuild = {
  headline: string; summary: string;
  /** In the order of the CV; the employer, title and dates are never changed. */
  experience: { bullets: string[] }[];
  skills: string[];
  changes: string[];
  questions: { about: string; ask: string }[];
  /** What the job asks for that the CV does not show. */
  missing: string[];
};

export type RiveLetter = { subject: string; text: string };

export type RiveFeedback = { score: number; good: string; improve: string; example: string };
export type RiveReport = { overall: number; summary: string; strengths: string[]; practise: string[] };
export type RiveTurn = { question: string; focus: string; answer: string; feedback: RiveFeedback | null };
export type RiveInterviewStep = { feedback: RiveFeedback | null; next: { question: string; focus: string } | null; report: RiveReport | null };

/** Which job a tool works towards: one on the platform, or one the member typed in. */
export type RiveJobInput = { id: string } | { title: string; company: string; description: string };

export const INTERVIEW_QUESTIONS = 6;
export const LETTER_TONES = ['Professional', 'Warm', 'Confident', 'Short and direct'] as const;

/** Uses in 24 hours. Reading a CV may need a second try with a better file. */
export const RIVE_LIMITS = {
  read: { free: 3, paid: 20 },
  match: { free: 1, paid: 20 },
  rebuild: { free: 1, paid: 20 },
  cover: { free: 1, paid: 20 },
  interview: { free: 1, paid: 20 },
} as const;
export type RiveTool = keyof typeof RIVE_LIMITS;

/** Vercel refuses a request over 4.5 MB before our code sees it. */
export const MAX_CV_BYTES = 4 * 1024 * 1024;
export const MAX_CV_PHOTOS = 4;
export const MIN_CV_TEXT = 120;
export const MAX_CV_TEXT = 30_000;
export const MIN_JOB_TEXT = 60;
export const MAX_ANSWER = 3_000;
