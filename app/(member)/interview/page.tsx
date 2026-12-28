'use client';
// app/(member)/interview/page.tsx — Mock Interview: Rive AI asks six questions
// about one job, one after the other, and gives feedback on every answer. The
// conversation is kept in this browser, so a reload or a lost connection
// doesn't end it. A practice without AI stays available
// (_components/QuickPractice.tsx).
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Lightbulb, RotateCcw, Send, ThumbsUp, Volume2, VolumeX } from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import { useMemberGate } from '@/lib/member/use-member-gate';
import type { User } from '@/lib/types';
import { MemberLoading } from '@/components/member/MemberLoading';
import { LogoMark } from '@/components/brand/Logo';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Field, Textarea } from '@/components/ui/Field';
import { Card, MatchRing, PageHeader } from '@/components/ui/primitives';
import { JobPicker, useJobChoice, useJobLabel } from '@/components/rive/JobPicker';
import { CvInUse, Points, Problem, useKeep, useRiveTask, Working } from '@/components/rive/parts';
import { askRive, jobInput } from '@/lib/rive/client';
import { myProfile } from '@/lib/rive/my-cv';
import { readRive, useRive, type RiveInterview } from '@/lib/rive/store';
import { INTERVIEW_QUESTIONS, MAX_ANSWER, type RiveFeedback, type RiveInterviewStep, type RiveTurn } from '@/lib/rive/types';
import { cn } from '@/lib/utils';
import { ToolPage } from '../cv/_components/tool-ui';
import { QuickPractice } from './_components/QuickPractice';

export default function MockInterviewPage() {
  const { ready } = useMemberGate();
  const user = useAuthStore((s) => s.user);
  const [quick, setQuick] = useState(false);
  if (!ready || !user) return <MemberLoading />;
  return quick
    ? <QuickPractice key={user.id} owner={user} onBack={() => setQuick(false)} />
    : <MockInterview key={user.id} owner={user} onQuick={() => setQuick(true)} />;
}

function MockInterview({ owner, onQuick }: { owner: User; onQuick: () => void }) {
  const [{ interview }, remember] = useRive(owner.id);
  const [job, setJob] = useJobChoice();
  const label = useJobLabel(job, owner.id);
  const task = useRiveTask();
  const withoutAi = <Button size="sm" variant="secondary" className="max-sm:h-11" onClick={onQuick}>Practise without AI</Button>;

  const ask = (talk: RiveInterview, turns: RiveTurn[]) => task.run(async () => {
    const step = await askRive<RiveInterviewStep>('mock-interview', { profile: myProfile(owner), job: jobInput(talk.job), turns });
    remember({ interview: { ...talk, draft: '', turns: turns.map((turn, i) => i === turns.length - 1 ? { ...turn, feedback: step.feedback } : turn), next: step.next, report: step.report } });
  });
  const [fresh, setFresh] = useState(false);
  const start = () => { setFresh(true); void ask({ job, label, turns: [], next: null, report: null }, []); };
  // Only while it is still the same question: the answer may have been sent.
  const keepDraft = (question: string, draft: string) => {
    const { interview: now } = readRive(owner.id);
    if (now?.next?.question === question) remember({ interview: { ...now, draft } });
  };

  if (interview?.next || interview?.report) {
    return <Conversation interview={interview} task={task} fresh={fresh} onDraft={keepDraft} onAnswer={turns => ask(interview, turns)} onEnd={() => { task.clear(); remember({ interview: null }); }} withoutAi={withoutAi} />;
  }
  return (
    <ToolPage className="max-w-[760px]">
      <PageHeader title="Mock Interview" description={`Rive AI asks ${INTERVIEW_QUESTIONS} questions about the job, the way a recruiter would. After every answer you see what was good and what to improve.`} />
      {task.busy ? <Card padding="none"><Working steps={['Preparing your interview']} hint="The first question comes in a few seconds." /></Card> : (
        <Card as="section" padding="none" aria-label="The job" className="p-4 sm:p-6">
          <Problem problem={task.problem} onRetry={start} instead={withoutAi} className="mb-5" />
          <JobPicker id="interview-job" ownerId={owner.id} value={job} onChange={setJob} none="Pick a job" label="Which job is the interview for?" />
          <Button size="lg" className="mt-5 w-full sm:w-auto" onClick={start} disabled={!jobInput(job)}>Start the interview</Button>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-3">It takes about 15 minutes. You can stop and go on later in this browser.</p>
          <CvInUse owner={owner} className="mt-1" />
        </Card>
      )}
      <div className="mt-8 border-t border-line pt-5">
        <p className="text-[14px] text-ink-3">Want to warm up first? There is a timed practice with general questions, as often as you like.</p>
        <Button variant="secondary" className="mt-3 w-full sm:w-auto" onClick={onQuick}>Practise without AI</Button>
      </div>
    </ToolPage>
  );
}

function Conversation({ interview: { label, turns, next, report, draft }, task, fresh, onDraft, onAnswer, onEnd, withoutAi }: {
  interview: RiveInterview; task: ReturnType<typeof useRiveTask>;
  /** It has just begun, not come back after a reload. */
  fresh: boolean; onDraft: (question: string, draft: string) => void; onAnswer: (turns: RiveTurn[]) => void; onEnd: () => void; withoutAi: React.ReactNode;
}) {
  const [answer, setAnswer] = useState(draft ?? '');
  const [ending, setEnding] = useState(false);
  useKeep(answer, text => { if (next) onDraft(next.question, text); });
  const now = useRef<HTMLDivElement>(null);
  const first = useRef(!fresh);
  const number = turns.length + 1;

  // A new question or the report starts at the top of the screen.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setAnswer('');
    now.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    now.current?.focus({ preventScroll: true });
  }, [turns.length]);

  const send = () => { if (next && answer.trim()) onAnswer([...turns, { ...next, answer: answer.trim(), feedback: null }]); };
  const last = turns.at(-1);

  return (
    <ToolPage className="max-w-[760px]">
      <PageHeader title={report ? 'Your interview' : 'Mock Interview'} description={label ? `For ${label}` : undefined} />
      {!report && (
        <div className="mb-5">
          <p className="text-sm font-semibold text-ink-2">Question {Math.min(number, INTERVIEW_QUESTIONS)} of {INTERVIEW_QUESTIONS}</p>
          <div className="mt-2 flex gap-1.5" aria-hidden="true">
            {Array.from({ length: INTERVIEW_QUESTIONS }, (_, i) => <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < turns.length ? 'bg-primary' : i === turns.length ? 'bg-primary/40' : 'bg-surface-3')} />)}
          </div>
        </div>
      )}

      <div ref={now} tabIndex={-1} className="scroll-mt-20 space-y-4 outline-none">
        {report ? (
          <Card as="section" padding="none" aria-labelledby="report-title" className="p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <MatchRing value={report.overall} size={76} label="interview score" />
              <h2 id="report-title" className="text-xl font-extrabold leading-tight tracking-[-0.025em] text-ink">{report.overall >= 75 ? 'You are ready for this one' : report.overall >= 50 ? 'A good base to build on' : 'Practise this one again'}</h2>
            </div>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-2">{report.summary}</p>
            {report.strengths.length > 0 && <><h3 className="mt-5 text-md font-bold text-ink">What went well</h3><Points className="mt-2" icon={<ThumbsUp className="text-success" />} items={report.strengths} /></>}
            {report.practise.length > 0 && <><h3 className="mt-5 text-md font-bold text-ink">Practise before the real one</h3><Points className="mt-2" icon={<Lightbulb className="text-warning" />} items={report.practise} /></>}
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Button size="lg" onClick={onEnd}><RotateCcw className="h-4 w-4" aria-hidden="true" /> New interview</Button>
              <Link href="/rive-ai" className={buttonVariants({ size: 'lg', variant: 'secondary' })}>Back to my matches</Link>
            </div>
          </Card>
        ) : (
          <>
            {last?.feedback && <Feedback feedback={last.feedback} />}
            {next && (
              <Card as="section" padding="none" aria-labelledby="question" className="p-4 sm:p-6">
                <div className="flex items-start gap-3">
                  <LogoMark title="" className="mt-1 h-6" />
                  <h2 id="question" className="min-w-0 flex-1 text-lg font-bold leading-snug tracking-[-0.015em] text-ink">{next.question}</h2>
                </div>
                <Listen key={next.question} text={next.question} />
                {task.busy ? <Working steps={[number === INTERVIEW_QUESTIONS ? 'Writing your report' : 'Reading your answer']} className="py-8" /> : (
                  <>
                    <Problem problem={task.problem} onRetry={send} instead={task.problem?.upgrade ? withoutAi : undefined} className="mt-4" />
                    <Field id="answer" label="Your answer" hint="Speak it if you like: tap the microphone on your phone’s keyboard." className="mt-4">
                      <Textarea id="answer" value={answer} maxLength={MAX_ANSWER} onChange={e => setAnswer(e.target.value)} aria-describedby="answer-hint" className="min-h-[170px]" />
                    </Field>
                    <Button size="lg" className="mt-4 w-full sm:w-auto" disabled={!answer.trim()} onClick={send}><Send className="h-4 w-4" aria-hidden="true" /> Send answer</Button>
                  </>
                )}
              </Card>
            )}
          </>
        )}
      </div>

      {(report ? turns : turns.slice(0, -1)).length > 0 && (
        <section aria-labelledby="earlier" className="mt-8">
          <h2 id="earlier" className="text-lg font-bold tracking-[-0.015em] text-ink">{report ? 'Your answers' : 'Earlier questions'}</h2>
          <Card padding="none" className="mt-3 divide-y divide-line overflow-hidden">
            {(report ? turns : turns.slice(0, -1)).map((turn, i) => (
              <details key={i} className="group">
                <summary className="flex min-h-[56px] cursor-pointer items-center gap-3 px-4 py-3 text-[15px] font-semibold leading-snug text-ink hover:bg-surface-2 sm:px-6">
                  <span className="min-w-0 flex-1">{turn.question}</span>
                  {turn.feedback && <Score value={turn.feedback.score} />}
                </summary>
                <div className="space-y-4 px-4 pb-5 sm:px-6">
                  <p className="whitespace-pre-wrap border-l-2 border-line-strong pl-3 text-[14px] leading-relaxed text-ink-3 [overflow-wrap:anywhere]">{turn.answer}</p>
                  {turn.feedback && <Notes feedback={turn.feedback} />}
                </div>
              </details>
            ))}
          </Card>
        </section>
      )}
      {!report && (ending ? (
        <Card as="section" padding="none" aria-label="End this interview" className="mt-6 p-4 sm:px-6 sm:py-5">
          <p className="text-[15px] font-semibold leading-snug text-ink">End it now? Your answers and the feedback will be gone.</p>
          <div className="mt-4 flex gap-2">
            <Button variant="danger" onClick={onEnd}>End it</Button>
            <Button variant="ghost" onClick={() => setEnding(false)}>Go on</Button>
          </div>
        </Card>
      ) : <Button variant="ghost" className="mt-6 w-full text-ink-3 sm:w-auto" onClick={() => turns.length > 0 ? setEnding(true) : onEnd()} disabled={task.busy}>End this interview</Button>)}
    </ToolPage>
  );
}

const WORDS = ['', 'Weak', 'Thin', 'Fair', 'Good', 'Strong'];
function Score({ value }: { value: number }) {
  return <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-bold', value >= 4 ? 'bg-success-soft text-success-ink' : value === 3 ? 'bg-primary-soft text-primary-soft-ink' : 'bg-warning-soft text-warning-ink')}>{WORDS[value]} <span className="sr-only">answer, </span>{value}/5</span>;
}

function Feedback({ feedback }: { feedback: RiveFeedback }) {
  return (
    <Card as="section" variant="inset" padding="none" aria-label="Feedback on your last answer" className="p-4 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-md font-bold tracking-[-0.015em] text-ink">Your last answer</h2>
        <Score value={feedback.score} />
      </div>
      <Notes feedback={feedback} />
    </Card>
  );
}

function Notes({ feedback }: { feedback: RiveFeedback }) {
  return (
    <div>
      <ul className="space-y-2 text-[14px] leading-relaxed text-ink-2">
        <li className="flex gap-2.5"><ThumbsUp className="mt-[3px] h-4 w-4 shrink-0 text-success" aria-hidden="true" /><span><span className="sr-only">Good: </span>{feedback.good}</span></li>
        <li className="flex gap-2.5"><Lightbulb className="mt-[3px] h-4 w-4 shrink-0 text-warning" aria-hidden="true" /><span><span className="sr-only">To improve: </span>{feedback.improve}</span></li>
      </ul>
      {feedback.example && (
        <details className="mt-1">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-[13px] font-semibold text-primary-ink underline-offset-4 hover:underline">See a better answer</summary>
          <p className="border-l-2 border-primary/40 pl-3 text-[14px] leading-relaxed text-ink-2">{feedback.example}</p>
        </details>
      )}
    </div>
  );
}

/** Reads the question aloud with the phone's own voice. Nothing is recorded. */
function Listen({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const toggle = () => {
    window.speechSynthesis.cancel();
    if (speaking) { setSpeaking(false); return; }
    const voice = new SpeechSynthesisUtterance(text);
    voice.lang = 'en';
    voice.onend = voice.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(voice);
  };
  return (
    <Button variant="ghost" size="sm" className="-ml-2 mt-1 max-sm:h-11" onClick={toggle}>
      {speaking ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />} {speaking ? 'Stop' : 'Listen to the question'}
    </Button>
  );
}
