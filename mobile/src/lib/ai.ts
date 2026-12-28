// src/lib/ai.ts — AI features. Each calls a Supabase edge function
// (supabase/functions/*), which authenticates the user via the JWT that
// functions.invoke attaches automatically.
import { supabase } from './supabase';

// functions-js gives every non-2xx the same message; the function's own text is
// in the response body, carried on `context`.
async function aiError(error: unknown): Promise<Error> {
  const context = (error as { context?: { status?: unknown; json?: () => Promise<unknown> } } | null)?.context;
  if (typeof context?.json === 'function') {
    try {
      const body = (await context.json()) as { error?: unknown } | null;
      if (typeof body?.error === 'string' && body.error) return new Error(body.error);
    } catch {
      /* the body isn't JSON */
    }
  }
  // A status means the service did answer, so don't blame the connection.
  return new Error(
    typeof context?.status === 'number'
      ? 'The AI service could not finish your request. Please try again.'
      : 'Could not reach the AI service. Check your connection.',
  );
}

export interface CvReview {
  overall_score: number;
  headline_summary: string;
  strengths: string[];
  gaps: string[];
  rewrite_tips: { section: string; tip: string }[];
  ats_keywords_missing: string[];
}

export async function reviewCv(cv: string, role: string): Promise<CvReview> {
  const { data, error } = await supabase.functions.invoke('ai-cv-review', { body: { cv, role } });
  if (error) throw await aiError(error);
  if (data?.error) throw new Error(data.error);
  return data.review as CvReview;
}

export interface InterviewQuestion {
  q: string;
  tip: string;
}
export interface InterviewPrep {
  behavioural: InterviewQuestion[];
  technical: InterviewQuestion[];
  remote: InterviewQuestion[];
  red_flags: string[];
}

export async function prepInterview(role: string, level: string): Promise<InterviewPrep> {
  const { data, error } = await supabase.functions.invoke('ai-interview-prep', { body: { role, level } });
  if (error) throw await aiError(error);
  if (data?.error) throw new Error(data.error);
  return data.prep as InterviewPrep;
}

export async function writeCoverLetter(role: string, cv: string, company?: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('ai-cover-letter', { body: { role, cv, company } });
  if (error) throw await aiError(error);
  if (data?.error) throw new Error(data.error);
  return String(data.letter ?? '');
}

