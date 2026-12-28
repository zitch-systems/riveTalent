'use client';
// app/(member)/cover-letters/page.tsx — Cover Letters: Rive AI writes a letter
// for one job from the member's own CV, and the member edits it. A template
// version without AI stays available (_components/QuickLetter.tsx).
import { useId, useState } from 'react';
import { Check, Copy, PenLine, Save, Trash2 } from 'lucide-react';
import { useAuthStore, useUIStore } from '@/lib/store';
import { MAX_LETTERS, readCvDraft, readLetters, saveLetters, type SavedLetter } from '@/lib/member/drafts';
import { useMemberGate } from '@/lib/member/use-member-gate';
import type { User } from '@/lib/types';
import { MemberLoading } from '@/components/member/MemberLoading';
import { Button } from '@/components/ui/Button';
import { Field, Textarea } from '@/components/ui/Field';
import { Card, PageHeader } from '@/components/ui/primitives';
import { CvUpload } from '@/components/rive/CvUpload';
import { JobPicker, useJobChoice, useJobLabel } from '@/components/rive/JobPicker';
import { CvInUse, Problem, useKeep, useRiveTask, Working } from '@/components/rive/parts';
import { askRive, jobInput } from '@/lib/rive/client';
import { afterUpload, myProfile } from '@/lib/rive/my-cv';
import { useRive } from '@/lib/rive/store';
import { LETTER_TONES, type RiveLetter } from '@/lib/rive/types';
import { cn, formatRelativeDate } from '@/lib/utils';
import { ToolPage, ToolPanel } from '../cv/_components/tool-ui';
import { QuickLetter } from './_components/QuickLetter';

export default function CoverLetterPage() {
  const { ready } = useMemberGate();
  const user = useAuthStore((s) => s.user);
  const [quick, setQuick] = useState(false);
  if (!ready || !user) return <MemberLoading />;
  return quick
    ? <QuickLetter key={user.id} owner={user} onBack={() => setQuick(false)} />
    : <CoverLetters key={user.id} owner={user} onQuick={() => setQuick(true)} />;
}

function CoverLetters({ owner, onQuick }: { owner: User; onQuick: () => void }) {
  const id = useId();
  const { toast } = useUIStore();
  const [memory, remember] = useRive(owner.id);
  const profile = myProfile(owner);
  const [job, setJob] = useJobChoice();
  const label = useJobLabel(job, owner.id);
  const [tone, setTone] = useState<(typeof LETTER_TONES)[number]>('Professional');
  const [letter, setLetter] = useState(memory.letter);
  useKeep(letter, next => remember({ letter: next }));
  const [letters, setLetters] = useState<SavedLetter[]>(() => readLetters(owner));
  const [copied, setCopied] = useState(false);
  const { busy, problem, run } = useRiveTask();

  const entry = ({ role, company, text }: NonNullable<typeof letter>): SavedLetter =>
    ({ role, company, manager: '', tone, points: '', text, savedAt: new Date().toISOString() });
  const write = () => run(async () => {
    const answer = await askRive<{ letter: RiveLetter }>('cover-letter', { profile, job: jobInput(job), tone });
    // The letter it replaces goes to the saved ones. A free member gets one a day.
    if (letter && letters.every(l => l.text !== letter.text)) {
      const next = [entry(letter), ...letters];
      if (saveLetters(owner.id, next)) setLetters(next.slice(0, MAX_LETTERS));
    }
    setLetter({ role: label || answer.letter.subject, company: job.from === 'text' ? job.company.trim() : '', text: answer.letter.text });
  });
  async function copy() {
    try {
      await navigator.clipboard.writeText(letter!.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2_000);
    } catch { toast('Your browser did not allow copying. Select the text and copy it.', 'error'); }
  }
  function store(next: SavedLetter[], done: string) {
    if (!saveLetters(owner.id, next)) { toast('This browser’s storage is full or switched off, so nothing was saved.', 'error'); return; }
    setLetters(next.slice(0, MAX_LETTERS));
    toast(done, 'success');
  }

  return (
    <ToolPage className="max-w-[860px]">
      <PageHeader title="Cover Letters" description="A short letter for the job you want, written by Rive AI from your own CV. You edit it before you send it." />

      {!profile ? (
        <section aria-label="Upload your CV">
          <h2 className="mb-3 text-lg font-bold tracking-[-0.015em] text-ink">First, the CV to write from</h2>
          <CvUpload onRead={found => remember(afterUpload(readCvDraft(owner), memory, found))} />
        </section>
      ) : busy ? <Card padding="none"><Working steps={['Writing your letter']} hint="This takes a few seconds." /></Card> : (
        <Card as="section" padding="none" aria-label="The job" className="p-4 sm:p-6">
          <Problem problem={problem} onRetry={write} className="mb-5" instead={<Button size="sm" variant="secondary" className="max-sm:h-11" onClick={onQuick}>Write one without AI</Button>} />
          <JobPicker id="letter-job" ownerId={owner.id} value={job} onChange={setJob} none="Pick a job" />
          <fieldset className="mt-5">
            <legend className="text-sm font-semibold text-ink-2">How should it sound?</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {LETTER_TONES.map(name => (
                <label key={name} className={cn('flex min-h-11 cursor-pointer items-center justify-center rounded-md border px-2 text-center text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-primary',
                  tone === name ? 'border-primary bg-primary-soft text-primary-soft-ink' : 'border-line-strong bg-surface text-ink-2 hover:bg-surface-2')}>
                  <input type="radio" name={`${id}-tone`} value={name} checked={tone === name} onChange={() => setTone(name)} className="sr-only" />{name}
                </label>
              ))}
            </div>
          </fieldset>
          <Button size="lg" className="mt-5 w-full sm:w-auto" onClick={write} disabled={!jobInput(job)}>
            <PenLine className="h-4 w-4" aria-hidden="true" /> {letter ? 'Write a new letter' : 'Write my letter'}
          </Button>
          <CvInUse owner={owner} className="mt-3" />
        </Card>
      )}

      {letter && !busy && (
        <Card as="section" padding="none" aria-labelledby="letter-title" className="mt-5 p-4 sm:p-6">
          <h2 id="letter-title" className="text-lg font-bold leading-tight tracking-[-0.015em] text-ink">Your letter{letter.role && ` for ${letter.role}`}</h2>
          <p className="sr-only" role="status">Your letter is ready.</p>
          <Field id="letter-text" label={<span className="sr-only">Letter text</span>} hint="Read it and change what doesn’t sound like you.">
            <Textarea id="letter-text" value={letter.text} onChange={e => setLetter({ ...letter, text: e.target.value })} aria-describedby="letter-text-hint" className="min-h-[460px] leading-relaxed sm:min-h-[400px]" />
          </Field>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:flex">
            <Button onClick={copy}>{copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />} {copied ? 'Copied' : 'Copy letter'}</Button>
            <Button variant="secondary" onClick={() => store([entry(letter), ...letters], 'Letter saved in this browser')}>
              <Save className="h-4 w-4" aria-hidden="true" /> Save
            </Button>
          </div>
        </Card>
      )}

      {letters.length > 0 && (
        <ToolPanel title="Saved letters" description={`In this browser only, your ${MAX_LETTERS} newest.`} className="mt-5" bodyClassName="p-0 sm:p-0">
          <ul className="divide-y divide-line">
            {letters.map(saved => {
              const name = [saved.role, saved.company].filter(Boolean).join(', ') || 'Letter';
              return (
                <li key={saved.savedAt} className="flex items-center gap-2 py-1.5 pl-4 pr-2 sm:pl-6">
                  <button type="button" onClick={() => { setLetter(saved); window.scrollTo({ top: 0 }); }} className="group min-h-11 min-w-0 flex-1 rounded-sm py-1.5 text-left">
                    <span className="block truncate text-sm font-semibold text-ink group-hover:text-primary-ink">{name}</span>
                    <span className="block text-[13px] text-ink-3">Saved {formatRelativeDate(saved.savedAt)}</span>
                  </button>
                  <Button variant="ghost" size="icon" onClick={() => store(letters.filter(l => l !== saved), 'Letter deleted')} aria-label={`Delete the letter for ${name}`} className="text-ink-3 hover:bg-danger-soft hover:text-danger-ink">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </ToolPanel>
      )}

      <div className="mt-8 border-t border-line pt-5">
        <p className="text-[14px] text-ink-3">Used today’s letter already? There is a template you can fill in as often as you like.</p>
        <Button variant="secondary" className="mt-3 w-full sm:w-auto" onClick={onQuick}>Write one without AI</Button>
      </div>
    </ToolPage>
  );
}
