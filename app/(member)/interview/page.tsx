'use client';
// app/(member)/interview/page.tsx — AI Interview (mock session)
// A guided mock interview. The member first sets up the session (role,
// optional company, interview type, time limit); the countdown only starts
// when they press Start. Then: question panel on the left, answer and scored
// feedback on the right.
//
// Questions are general practice for the chosen interview type, filled in
// with the member's own role and company. They are never presented as
// tailored to a company's real process. Scoring is a local heuristic
// (clarity / depth / structure / specifics) so the session runs without AI
// quota; swap scoreAnswer() for an LLM grader to make it richer. "AI
// Interview" stays as the product name, but the copy never calls the scoring
// AI: it says what is measured.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Info, ArrowRight, BarChart3, CheckCircle2, MessageSquareText, RotateCcw, Play, Settings2, Timer } from 'lucide-react';
import { useUIStore } from '@/lib/store';
import { useMemberGate } from '@/lib/member/use-member-gate';
import { MemberLoading } from '@/components/member/MemberLoading';
import { PageHeader, Badge, Card, EmptyState, MatchRing } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { InterviewArt } from '@/components/brand/Illustrations';
import { cn } from '@/lib/utils';
import { ToolPage, ToolEyebrow, ToolPanel, GroupTitle, Meter, isSampleCv } from '../cv/_components/tool-ui';

interface Question { num: number; category: string; text: string; hint: string; }

type InterviewType = 'mixed' | 'behavioural' | 'role' | 'remote';

const TYPE_LABELS: Record<InterviewType, string> = {
  mixed: 'Mixed',
  behavioural: 'Behavioural',
  role: 'Role and skills',
  remote: 'Remote work',
};

const TIME_OPTIONS = [10, 15, 20, 30] as const;

interface Setup { role: string; company: string; type: InterviewType; minutes: number; }

const EMPTY_SETUP: Setup = { role: '', company: '', type: 'mixed', minutes: 15 };

type QTemplate = Omit<Question, 'num'>;

/**
 * General question bank, worded with the member's own role title and, for
 * the motivation question only, the company they typed (both optional).
 */
function questionBank(roleName: string, company: string): Record<Exclude<InterviewType, 'mixed'>, QTemplate[]> {
  const asRole = roleName ? `as a ${roleName}` : 'in your field';
  const theRole = roleName ? `this ${roleName} role` : 'this role';
  const why: QTemplate = company
    ? { category: 'Motivation', text: `Why do you want to work at ${company}, and why ${theRole}?`, hint: `Think about: what you know about ${company}, how the role fits your goals, and what you would bring.` }
    : { category: 'Motivation', text: `Why are you interested in ${theRole}?`, hint: 'Think about: what draws you to the work, how it fits your goals, and what you would bring.' };
  return {
    behavioural: [
      { category: 'Introduction', text: `Tell me about yourself and what led you to ${theRole}.`, hint: 'Think about: a short arc of your background, one or two highlights, and why this move now.' },
      why,
      { category: 'Problem solving', text: 'Tell me about a difficult problem you solved at work. What did you do?', hint: 'Think about: the situation, your task, the actions you took, and the result (STAR).' },
      { category: 'Collaboration', text: 'Describe a time you disagreed with a colleague. How did you handle it?', hint: 'Think about: the disagreement, how you made your case, how you listened, and how it was resolved.' },
      { category: 'Growth', text: 'Tell me about a mistake you made and what you learned from it.', hint: 'Think about: owning the mistake, what you changed afterwards, and the result.' },
      { category: 'Prioritising', text: 'How do you decide what to work on when everything feels urgent?', hint: 'Think about: how you weigh impact and deadlines, who you check with, and an example.' },
    ],
    role: [
      { category: 'Experience', text: `Walk me through a project you are proud of ${asRole}. What was your part?`, hint: 'Think about: the goal, the decisions you made, the tools you used, and the measurable result.' },
      { category: 'Skills', text: `Which skills and tools do you rely on most ${asRole}, and why?`, hint: 'Think about: two or three core skills, a concrete example for each, and how you keep them sharp.' },
      { category: 'Quality', text: 'How do you check the quality of your own work before you hand it over?', hint: 'Think about: your checklist, how you test or review, and how you take feedback.' },
      { category: 'Problem solving', text: 'Describe how you approach a task you have never done before.', hint: 'Think about: research, breaking the task down, asking for help, and checking your progress.' },
      { category: 'Learning', text: 'How do you keep your skills current?', hint: 'Think about: specific courses, communities, side projects or reading, and something you learned recently.' },
      { category: 'Impact', text: 'Tell me about a time you improved a process or result at work.', hint: 'Think about: what was wrong before, what you changed, and how you measured the difference.' },
    ],
    remote: [
      { category: 'Remote work', text: 'How do you stay aligned with a team spread across time zones?', hint: 'Think about: async updates, written documentation, overlap hours, and decision records.' },
      { category: 'Communication', text: 'How do you make sure your written updates are clear and useful?', hint: 'Think about: structure, context, next steps, and an example of an update that worked well.' },
      { category: 'Self-management', text: 'How do you organise your day when nobody is checking on you?', hint: 'Think about: planning, focus time, how you track tasks, and how you report progress.' },
      { category: 'Setup', text: 'Tell me about your remote work setup and how you handle power or internet problems.', hint: 'Think about: your equipment, backup plans, and how you keep the team informed.' },
      { category: 'Collaboration', text: 'Describe a time a remote project went off track. What did you do?', hint: 'Think about: how you noticed, who you spoke to, and how you got it back on course.' },
      { category: 'Culture', text: 'How do you build working relationships with people you have never met in person?', hint: 'Think about: regular check-ins, being responsive, sharing context, and small personal touches.' },
    ],
  };
}

function buildQuestions(setup: Setup): Question[] {
  const bank = questionBank(setup.role.trim(), setup.company.trim());
  const picked: QTemplate[] = setup.type === 'mixed'
    ? [bank.behavioural[0], bank.behavioural[1], bank.role[0], bank.role[1], bank.remote[0], bank.behavioural[2]]
    : bank[setup.type];
  return picked.map((q, i) => ({ ...q, num: i + 1 }));
}

interface AnsweredQ { num: number; text: string; score: number; }
interface Scores { clarity: number; depth: number; structure: number; specifics: number; overall: number; critique: string; }

const clamp = (n: number, lo = 0, hi = 99) => Math.max(lo, Math.min(hi, Math.round(n)));

const STOP_WORDS = new Set(['and', 'the', 'for', 'with', 'senior', 'junior', 'lead', 'head', 'remote', 'mid', 'level']);

function scoreAnswer(ans: string, role: string): Scores {
  const text = ans.trim();
  const words = text.split(/\s+/).filter(Boolean).length;
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim()).length;
  const structureWords = (text.match(/\b(first|second|third|then|next|finally|because|therefore|for example|for instance|tradeoff|trade-off|however|approach|step|result|as a result)\b/gi) || []).length;
  // Concrete detail: numbers, outcomes and action verbs, plus words from the
  // member's own role title (so a designer is not scored on coding terms).
  const evidence = (text.match(/\b(\d+%?|result\w*|impact|measur\w*|data|customer\w*|users?|team|deadline|project|process|tools?|improv\w*|reduc\w*|increas\w*|launch\w*|deliver\w*|led|built|designed|tested|planned|organis\w*|organiz\w*)\b/gi) || []).length;
  const roleTerms = role.toLowerCase().split(/[^a-z0-9+#]+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  const lower = text.toLowerCase();
  const roleHits = roleTerms.filter((w) => lower.includes(w)).length;
  const specificsCount = evidence + roleHits * 2;

  const clarity = clamp(45 + (Math.min(words, 180) / 180) * 45 + sentences * 1.5);
  const depth = clamp(35 + (Math.min(words, 220) / 220) * 40 + specificsCount * 3);
  const structure = clamp(45 + structureWords * 9 + Math.min(sentences, 6) * 3);
  const specifics = clamp(40 + specificsCount * 7);
  const overall = clamp((clarity + depth + structure + specifics) / 4);

  const dims: [string, number][] = [['clarity', clarity], ['depth', depth], ['structure', structure], ['specific detail', specifics]];
  const lowest = dims.reduce((a, b) => (b[1] < a[1] ? b : a));
  const critique = overall >= 85
    ? 'Strong, well-structured answer with concrete detail. Keep this depth across the session.'
    : `Solid start. To push higher, work on ${lowest[0]}: add a concrete example and the result it led to.`;

  return { clarity, depth, structure, specifics, overall, critique };
}

function fmt(sec: number) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/** Headline from a saved CV Builder draft, used to suggest the role. A sample CV suggests nothing. */
function savedCvHeadline(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = localStorage.getItem('rj44-cv-draft');
    if (!raw) return '';
    const cv = JSON.parse(raw) as { name?: unknown; email?: unknown; headline?: unknown };
    return isSampleCv(cv) ? '' : String(cv.headline ?? '').trim().slice(0, 80);
  } catch {
    return '';
  }
}

type Phase = 'setup' | 'running';

export default function AiInterviewPage() {
  const { ready } = useMemberGate();
  const { toast } = useUIStore();
  const [phase, setPhase] = useState<Phase>('setup');
  // The role starts as the headline of a saved CV Builder draft, if any; the
  // member can change or clear it before starting. (The page shows a loader
  // until the member is confirmed, so this never affects server markup.)
  const [setup, setSetup] = useState<Setup>(() => ({ ...EMPTY_SETUP, role: savedCvHeadline() }));
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [answered, setAnswered] = useState<AnsweredQ[]>([]);
  const [scores, setScores] = useState<Scores | null>(null);
  const [seconds, setSeconds] = useState(EMPTY_SETUP.minutes * 60);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const questionHeadingRef = useRef<HTMLHeadingElement>(null);
  const setupHeadingRef = useRef<HTMLHeadingElement>(null);
  // Set by End session and Change setup, so focus returns to the setup panel
  // then, and never on first load.
  const returnToSetup = useRef(false);

  const done = phase === 'running' && index >= questions.length;

  // The countdown runs only while a session is in progress.
  useEffect(() => {
    if (phase !== 'running' || done) return;
    timerRef.current = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase, done]);

  // Start, the last Submit and End session each remove the button that was
  // used. Move focus to the new question (or the results heading once the
  // session is done), or back to the setup panel, so keyboard and
  // screen-reader users keep their place. After a Submit that leads to
  // another question, focus moves without scrolling: on stacked layouts the
  // score for the answer just given stays in view (the status message
  // already announces it and the new question number).
  const questionCount = questions.length;
  useEffect(() => {
    if (phase === 'running') {
      const nextAfterSubmit = index > 0 && index < questionCount;
      questionHeadingRef.current?.focus(nextAfterSubmit ? { preventScroll: true } : undefined);
    } else if (returnToSetup.current) {
      returnToSetup.current = false;
      setupHeadingRef.current?.focus();
    }
  }, [phase, index, questionCount]);

  if (!ready) return <MemberLoading />;

  const current = questions[index];
  const runningScore = answered.length
    ? Math.round(answered.reduce((a, q) => a + q.score, 0) / answered.length)
    : (scores?.overall ?? 0);
  const timeUp = phase === 'running' && seconds === 0;

  const setField = <K extends keyof Setup>(k: K, v: Setup[K]) => setSetup((s) => ({ ...s, [k]: v }));

  function start() {
    setQuestions(buildQuestions(setup));
    setIndex(0); setAnswer(''); setAnswered([]); setScores(null);
    setSeconds(setup.minutes * 60);
    setPhase('running');
  }

  function submit() {
    if (!current || answer.trim().length < 20) {
      toast('Write a fuller answer (20+ characters) before submitting.', 'error');
      return;
    }
    const s = scoreAnswer(answer, setup.role);
    setScores(s);
    setAnswered((prev) => [{ num: current.num, text: current.text, score: s.overall }, ...prev]);
    setAnswer('');
    setIndex((i) => i + 1);
  }

  function endSession() {
    returnToSetup.current = true;
    setPhase('setup');
    setIndex(0); setAnswer(''); setAnswered([]); setScores(null); setSeconds(setup.minutes * 60);
    toast('Session ended. Adjust the setup or start again.', 'info');
  }

  // Display only: a live word count under the answer box.
  const wordCount = answer.trim().split(/\s+/).filter(Boolean).length;
  // The timer turns to the warning tone for the last minute, including time up.
  const lastMinute = !done && seconds <= 60;

  const header = (
    <PageHeader
      eyebrow={<ToolEyebrow />}
      title="AI Interview"
      description="Practise a timed mock interview for your own role and get instant feedback on the clarity, depth, structure and detail of every answer."
      actions={phase === 'running' ? (
        <>
          <div role="timer" className="inline-flex h-11 items-center gap-2.5 rounded-md border border-line bg-surface px-3.5 shadow-xs">
            <Timer
              className={cn('h-4 w-4', done ? 'text-ink-4' : lastMinute ? 'text-warning-ink' : 'text-ink-3')}
              aria-hidden="true"
            />
            <span className="sr-only">Time left:</span>
            <span className={cn('font-mono text-[15px] font-bold tabular', lastMinute ? 'text-warning-ink' : 'text-ink')}>{fmt(seconds)}</span>
          </div>
          <span className="px-1 text-[13px] font-medium text-ink-3">
            {done ? 'Session complete' : `Question ${current?.num ?? 1} of ${questions.length}`}
          </span>
          <Button variant="secondary" onClick={endSession}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> End session
          </Button>
        </>
      ) : undefined}
    />
  );

  if (phase === 'setup') {
    return (
      <ToolPage>
        {header}
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,480px)_minmax(0,1fr)] xl:gap-8">
          <ToolPanel
            icon={<Settings2 />}
            headingRef={setupHeadingRef}
            title="Set up your session"
            description="Questions use the role and company you enter here. The timer starts when you press Start."
          >
            <form
              className="space-y-4"
              onSubmit={(e) => { e.preventDefault(); start(); }}
            >
              <Field id="iv-role" label="Role you are interviewing for" optional hint="Leave blank for general questions.">
                <Input
                  id="iv-role"
                  value={setup.role}
                  onChange={(e) => setField('role', e.target.value)}
                  placeholder="e.g. Customer Support Specialist"
                  maxLength={80}
                  aria-describedby="iv-role-hint"
                />
              </Field>
              <Field id="iv-company" label="Company" optional hint="Only used to word the motivation question.">
                <Input
                  id="iv-company"
                  value={setup.company}
                  onChange={(e) => setField('company', e.target.value)}
                  placeholder="e.g. the company you applied to"
                  maxLength={80}
                  aria-describedby="iv-company-hint"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="iv-type" label="Interview type">
                  <Select id="iv-type" value={setup.type} onChange={(e) => setField('type', e.target.value as InterviewType)}>
                    {(Object.keys(TYPE_LABELS) as InterviewType[]).map((t) => (
                      <option key={t} value={t}>{TYPE_LABELS[t]}</option>
                    ))}
                  </Select>
                </Field>
                <Field id="iv-time" label="Time limit">
                  <Select id="iv-time" value={setup.minutes} onChange={(e) => setField('minutes', Number(e.target.value))}>
                    {TIME_OPTIONS.map((m) => (
                      <option key={m} value={m}>{m} minutes</option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="pt-1">
                <Button type="submit" block>
                  <Play className="h-4 w-4" aria-hidden="true" /> Start interview
                </Button>
              </div>
            </form>
          </ToolPanel>

          <ToolPanel icon={<Timer />} title="How it works">
            <EmptyState
              compact
              art={<InterviewArt className="h-24" />}
              title="Six questions, one at a time"
              description="Answer each question in writing. You get an instant score for clarity, depth, structure and specific detail after every answer."
            />
            <p className="mt-2 flex gap-2.5 border-t border-line pt-4 text-[13px] leading-relaxed text-ink-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
              <span>
                Questions are general practice for the interview type you pick, not a company’s real questions.
                For a question pack written for your role, try{' '}
                <Link href="/interview-prep" className="font-semibold text-primary-ink underline-offset-4 hover:underline">Interview Prep</Link>.
              </span>
            </p>
          </ToolPanel>
        </div>
      </ToolPage>
    );
  }

  return (
    <ToolPage>
      {header}
      <p className="sr-only" role="status">
        {scores
          ? `Answer scored ${scores.overall} out of 100. ${done ? 'Session complete.' : `Question ${index + 1} of ${questions.length}.`}`
          : ''}
      </p>

      {/* xl: question + answered list on the left, answer + feedback on the
          right. Smaller screens stack question, answer, feedback, history. */}
      <div className="grid items-start gap-6 xl:grid-cols-2 xl:grid-rows-[auto_1fr] xl:gap-8">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary">{setup.role.trim() || 'General practice'}</Badge>
            {setup.company.trim() && <Badge>{setup.company.trim()}</Badge>}
            <Badge>{TYPE_LABELS[setup.type]}</Badge>
          </div>
          <div className="flex gap-1.5" aria-hidden="true">
            {questions.map((q, i) => (
              <span
                key={q.num}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-colors duration-300',
                  i < index ? 'bg-success' : i === index ? 'bg-primary' : 'bg-surface-3',
                )}
              />
            ))}
          </div>

          {done ? (
            <Card padding="lg">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-success-ink">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> All done
              </div>
              <h2 ref={questionHeadingRef} tabIndex={-1} className="mt-3 scroll-mt-24 text-[20px] font-bold leading-snug tracking-[-0.015em] text-ink sm:text-[22px]">
                Session complete. Your average score was {runningScore}.
              </h2>
              <div className="mt-5 flex gap-3 rounded-md bg-primary-soft px-4 py-3 text-sm leading-relaxed text-primary-soft-ink">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Review your scored answers below, or start a fresh round.</span>
              </div>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <Button onClick={start}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Practise again
                </Button>
                <Button variant="secondary" onClick={endSession}>
                  <Settings2 className="h-4 w-4" aria-hidden="true" /> Change setup
                </Button>
              </div>
              <p className="mt-4 text-[13px] text-ink-3">
                Want questions written for your role?{' '}
                <Link href="/interview-prep" className="font-semibold text-primary-ink underline-offset-4 hover:underline">Try Interview Prep</Link>
              </p>
            </Card>
          ) : (
            <Card padding="lg">
              <div className="text-xs font-bold uppercase tracking-[0.12em] text-primary-ink">
                Question {current.num} · {current.category}
              </div>
              <h2 ref={questionHeadingRef} tabIndex={-1} className="mt-3 scroll-mt-24 text-[20px] font-bold leading-snug tracking-[-0.015em] text-ink sm:text-[22px]">{current.text}</h2>
              <div className="mt-5 flex gap-3 rounded-md bg-primary-soft px-4 py-3 text-sm leading-relaxed text-primary-soft-ink">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{current.hint}</span>
              </div>
              {timeUp && (
                <p role="status" className="mt-4 text-[13px] font-medium text-warning-ink">
                  Time is up. You can keep answering, or end the session.
                </p>
              )}
            </Card>
          )}
        </div>

        <div className="min-w-0 space-y-6 xl:row-span-2">
          <ToolPanel
            icon={<MessageSquareText />}
            title="Your answer"
            headingId="iv-answer-title"
            actions={<span className="text-[13px] text-ink-4 tabular">{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>}
          >
            <Textarea
              id="iv-answer"
              aria-labelledby="iv-answer-title"
              aria-describedby="iv-answer-help"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder={done ? 'Session complete' : 'Type your answer here…'}
              disabled={done}
              className="min-h-[180px]"
            />
            <p id="iv-answer-help" className="mt-2 text-[13px] text-ink-4">
              {done
                ? 'This session is complete. Select Practise again to answer a new round.'
                : 'Write at least 20 characters. Aim for a concrete example and its result.'}
            </p>
            {!done && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button onClick={submit} className="flex-1 sm:ml-auto sm:flex-none">
                  Submit answer <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            )}
          </ToolPanel>

          <ToolPanel icon={<BarChart3 />} title="Instant feedback" description="A local estimate, worked out in your browser.">
            {scores ? (
              <>
                <div className="flex items-center gap-4">
                  <MatchRing value={runningScore} size={80} label="average score estimate" />
                  <div className="min-w-0">
                    <div className="text-lg font-bold tracking-[-0.015em] text-ink">Average score</div>
                    <p className="mt-0.5 text-[13px] text-ink-3">{answered.length} answered</p>
                  </div>
                </div>

                <GroupTitle className="mt-6">Last answer</GroupTitle>
                <ul className="mt-3 space-y-3">
                  {([['Clarity', scores.clarity], ['Depth', scores.depth], ['Structure', scores.structure], ['Detail', scores.specifics]] as [string, number][]).map(([lab, n]) => (
                    <li key={lab} className="flex items-center gap-3 text-[13px]">
                      <span className="w-20 shrink-0 font-medium text-ink-2">{lab}</span>
                      <Meter value={n} className="flex-1" />
                      <span className="w-7 shrink-0 text-right font-bold text-ink tabular">{n}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 rounded-md bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink-2">{scores.critique}</p>
                <p className="mt-4 flex gap-2 text-xs leading-relaxed text-ink-4">
                  <Info className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Scores are a rough guide based on your answer’s length, structure and concrete detail. They are not a judgement by a person or an AI model.</span>
                </p>
              </>
            ) : (
              <EmptyState
                compact
                art={<InterviewArt className="h-24" />}
                title="No feedback yet"
                description="Submit your first answer to see a breakdown across clarity, depth, structure and specific detail."
              />
            )}
          </ToolPanel>
        </div>

        {answered.length > 0 && (
          <section aria-labelledby="iv-history-title" className="min-w-0">
            <h2 id="iv-history-title" className="mb-3 text-[15px] font-bold tracking-[-0.01em] text-ink">Answered questions</h2>
            <ul className="space-y-3">
              {answered.map((q) => (
                <li key={q.num} className="rounded-lg border border-line bg-surface p-4 sm:p-5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-success-ink">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Q{q.num} · Answered
                  </div>
                  <p className="mt-1.5 text-sm font-semibold leading-snug text-ink">{q.text}</p>
                  <div className="mt-3 flex items-center gap-3 text-[13px] text-ink-3">
                    <span>Score</span>
                    <Meter value={q.score} size="sm" className="flex-1" />
                    <span className="w-7 text-right font-bold text-ink tabular">{q.score}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </ToolPage>
  );
}
