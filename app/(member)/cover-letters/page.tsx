'use client';
// app/(member)/cover-letters/page.tsx — Cover Letter Generator
// Composes a tailored letter from role/company/tone/key-points. The
// generator is local + deterministic (a clean seam to swap for an AI call:
// POST the same inputs to an LLM endpoint and drop the result into `paras`).
// Because it runs locally, the UI calls the result a first draft built from
// your inputs, never AI-generated. The form starts empty; a sample can be
// loaded on request and is labelled as an example until cleared or edited
// into a saved draft. The sign-off uses the member's account name and email.
// Print styles keep only the letter body, so "Download PDF" (window.print)
// produces a clean page.
import { useMemo, useState } from 'react';
import { Check, Copy, Download, Eraser, FileSignature, FileText, PenLine, RefreshCw, Save, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useAuthStore, useUIStore } from '@/lib/store';
import { MAX_LETTERS, readLetters, saveLetters, type SavedLetter } from '@/lib/member/drafts';
import { useMemberGate } from '@/lib/member/use-member-gate';
import type { User } from '@/lib/types';
import { MemberLoading } from '@/components/member/MemberLoading';
import { PageHeader, EmptyState } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { DocumentArt } from '@/components/brand/Illustrations';
import { cn, formatRelativeDate } from '@/lib/utils';
import { ToolPage, ToolPanel, GroupTitle, ExampleNotice } from '../cv/_components/tool-ui';

type Tone = 'Professional' | 'Enthusiastic' | 'Concise' | 'Conversational';
const TONES: Tone[] = ['Professional', 'Enthusiastic', 'Concise', 'Conversational'];

/** One-line description of each tone, shown on its option. */
const TONE_HINTS: Record<Tone, string> = {
  Professional: 'Polished and formal',
  Enthusiastic: 'Warm and energetic',
  Concise: 'Short and direct',
  Conversational: 'Friendly and relaxed',
};

interface LetterInputs {
  role: string;
  company: string;
  manager: string;
  tone: Tone;
  points: string;
}

const DEFAULTS: LetterInputs = {
  role: '',
  company: '',
  manager: '',
  tone: 'Professional',
  points: '',
};

/** Sample inputs, loaded only on request and labelled as an example. */
const EXAMPLE: LetterInputs = {
  role: 'Customer Success Manager',
  company: 'Example Software Ltd',
  manager: '',
  tone: 'Professional',
  points: 'five years supporting software customers\nonboarding new business customers\nclear written communication\nworking across time zones',
};

/** Splits the key points and drops trailing punctuation, so joining them never yields "..". */
function bulletsFromPoints(points: string): string[] {
  return points
    .split(/[,\n;]+/)
    .map((p) => p.trim().replace(/[\s.,;:!?]+$/, ''))
    .filter(Boolean);
}

function generate(input: LetterInputs, name: string, email: string): string[] {
  const i = { ...input, role: input.role.trim(), company: input.company.trim(), manager: input.manager.trim() };
  const greeting = i.manager
    ? `Dear ${i.manager},`
    : i.company ? `Dear ${i.company} Hiring Team,` : 'Dear Hiring Team,';
  const pts = bulletsFromPoints(i.points);
  const ptsSentence = pts.length
    ? pts.slice(0, 4).join('; ') + '.'
    : 'a track record of reliable, high-quality work.';

  const intros: Record<Tone, string> = {
    Professional: `I'm writing to apply for the ${i.role || 'role'} position at ${i.company || 'your company'}. I believe my background makes me a strong fit for your team.`,
    Enthusiastic: `I was thrilled to come across the ${i.role || 'role'} opening at ${i.company || 'your company'} — it's exactly the kind of role I've been working toward, and I'd love to contribute!`,
    Concise: `I'm applying for the ${i.role || 'role'} role at ${i.company || 'your company'}. Here's why I'm a strong fit.`,
    Conversational: `I'd love to throw my hat in the ring for the ${i.role || 'role'} role at ${i.company || 'your company'} — it looks like a great match for what I do best.`,
  };

  const body: Record<Tone, string> = {
    Professional: `Across my career I've focused on ${ptsSentence} I work effectively in remote, asynchronous teams and pride myself on clear written communication and dependable delivery.`,
    Enthusiastic: `What I bring: ${ptsSentence} I thrive in fast-moving remote teams and genuinely love the craft — I'd jump in ready to make an impact from week one.`,
    Concise: `Relevant strengths: ${ptsSentence} Fully remote-ready, strong written communicator, ships on time.`,
    Conversational: `A bit about me: ${ptsSentence} I've been remote for years, so async collaboration and over-communicating the right things come naturally.`,
  };

  const close: Record<Tone, string> = {
    Professional: `I'd welcome the opportunity to discuss how I can contribute to ${i.company || 'your team'}. My CV and portfolio are attached.`,
    Enthusiastic: `I'd be delighted to chat about how I can help ${i.company || 'your team'} win. Thank you so much for considering my application!`,
    Concise: `Happy to share more. CV and portfolio attached.`,
    Conversational: `Would love to talk it through whenever works for you. CV and portfolio are attached — thanks for reading!`,
  };

  return [
    greeting,
    intros[i.tone],
    body[i.tone],
    close[i.tone],
    `${i.tone === 'Professional' ? 'Warm regards' : i.tone === 'Concise' ? 'Best' : 'Best regards'},\n${name || '[Your name]'}${email ? `\n${email}` : ''}`,
  ];
}

export default function CoverLetterPage() {
  const { ready } = useMemberGate();
  const user = useAuthStore((s) => s.user);
  if (!ready || !user) return <MemberLoading />;
  return <CoverLetters key={user.id} owner={user} />;
}

function CoverLetters({ owner }: { owner: User }) {
  const { toast } = useUIStore();
  const [inputs, setInputs] = useState<LetterInputs>(DEFAULTS);
  const [paras, setParas] = useState<string[]>([]);
  const [letters, setLetters] = useState(() => readLetters(owner));
  const [isExample, setIsExample] = useState(false);
  const [roleError, setRoleError] = useState('');

  // The sign-off comes from the member's account; no stand-in name.
  const { name, email } = owner;

  const letterText = useMemo(() => paras.join('\n\n'), [paras]);

  const set = <K extends keyof LetterInputs>(k: K, v: LetterInputs[K]) => {
    if (k === 'role' && roleError) setRoleError('');
    setInputs((s) => ({ ...s, [k]: v }));
  };

  const hasLetter = paras.length > 0;

  function regenerate() {
    if (!inputs.role.trim()) {
      setRoleError('Add the job title so the letter names the role.');
      document.getElementById('cl-role')?.focus();
      return;
    }
    setParas(generate(inputs, name, email));
    // Still labelled as an example until the sample details are replaced.
    setIsExample(inputs.role === EXAMPLE.role && inputs.company === EXAMPLE.company && inputs.points === EXAMPLE.points);
    toast(hasLetter ? 'Letter regenerated' : 'Letter written', 'success');
  }

  function loadExample() {
    setInputs(EXAMPLE);
    setRoleError('');
    setParas(generate(EXAMPLE, name, email));
    setIsExample(true);
  }

  function clearExample() {
    setInputs(DEFAULTS);
    setParas([]);
    setIsExample(false);
  }

  function needLetter(): boolean {
    if (hasLetter) return true;
    toast('Write your letter first: add the role, then select Write letter.', 'error');
    return false;
  }

  function printLetter() {
    if (needLetter()) window.print();
  }

  async function copyText() {
    if (!needLetter()) return;
    try {
      await navigator.clipboard.writeText(letterText);
      toast('Copied to clipboard', 'success');
    } catch {
      toast('Copy failed — select and copy manually', 'error');
    }
  }

  function store(next: SavedLetter[], done: string) {
    if (!saveLetters(owner.id, next)) {
      toast('This browser’s storage is full or switched off. Copy the letter instead.', 'error', 6000);
      return;
    }
    setLetters(next.slice(0, MAX_LETTERS));
    toast(done, 'success');
  }

  function saveLetter() {
    if (!needLetter()) return;
    store([{ ...inputs, text: letterText, savedAt: new Date().toISOString() }, ...letters], 'Letter saved in this browser');
  }

  function openLetter(letter: SavedLetter) {
    const { role, company, manager, tone, points, text } = letter;
    setInputs({ role, company, manager, points, tone: TONES.find((t) => t === tone) ?? 'Professional' });
    setParas(text.split('\n\n'));
    setIsExample(false);
    setRoleError('');
    const heading = document.getElementById('cl-letter-title');
    heading?.scrollIntoView({ block: 'center' });
    heading?.focus({ preventScroll: true });
  }

  return (
    <ToolPage>
      <PageHeader
        className="print:hidden"
        title="Cover Letters"
        description="Add the role, choose a tone and list what to highlight. You get a first draft built from your inputs, ready to personalise."
        actions={(
          <Button variant="secondary" onClick={printLetter}>
            <Download className="h-4 w-4" aria-hidden="true" /> Download PDF
          </Button>
        )}
      />

      {isExample ? (
        <ExampleNotice
          className="mb-6"
          title="This letter uses example details"
          actions={(
            <Button variant="secondary" size="sm" onClick={clearExample} className="h-11 sm:h-9">
              <Eraser className="h-4 w-4" aria-hidden="true" /> Clear example
            </Button>
          )}
        >
          The role, company and key points are samples. Replace them with your own, then select Regenerate letter.
        </ExampleNotice>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)] xl:gap-8 print:block">
        <ToolPanel
          icon={<SlidersHorizontal />}
          title="Letter details"
          description="Fill these in, then write the letter. Change anything and regenerate."
          className="print:hidden"
        >
          <div className="space-y-7">
            <div className="space-y-4">
              <GroupTitle>Role details</GroupTitle>
              <Field id="cl-role" label="Job title" error={roleError || undefined}>
                <Input
                  id="cl-role"
                  value={inputs.role}
                  onChange={(e) => set('role', e.target.value)}
                  placeholder="e.g. Customer Success Manager"
                  aria-invalid={roleError ? true : undefined}
                  aria-describedby={roleError ? 'cl-role-error' : undefined}
                />
              </Field>
              <Field id="cl-company" label="Company name" optional>
                <Input id="cl-company" value={inputs.company} onChange={(e) => set('company', e.target.value)} placeholder="e.g. the company you are applying to" />
              </Field>
              <Field id="cl-manager" label="Hiring manager" optional>
                <Input id="cl-manager" placeholder="e.g. Sarah Chen" value={inputs.manager} onChange={(e) => set('manager', e.target.value)} />
              </Field>
            </div>

            <fieldset>
              <GroupTitle as="legend">Tone</GroupTitle>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {TONES.map((t) => {
                  const on = inputs.tone === t;
                  return (
                    <label key={t} className="relative block cursor-pointer">
                      <input
                        type="radio"
                        name="cl-tone"
                        value={t}
                        checked={on}
                        onChange={() => set('tone', t)}
                        className="peer sr-only"
                      />
                      <span
                        className={cn(
                          'flex min-h-[60px] flex-col justify-center rounded-md border py-2.5 pl-3.5 pr-8 transition-[background-color,border-color,box-shadow] duration-150',
                          'peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface',
                          on ? 'border-primary bg-primary-soft shadow-xs' : 'border-line-strong bg-surface hover:border-ink-5 hover:bg-surface-2',
                        )}
                      >
                        <span className={cn('text-sm font-semibold', on ? 'text-primary-soft-ink' : 'text-ink')}>{t}</span>
                        <span className={cn('mt-0.5 text-xs leading-snug', on ? 'text-primary-soft-ink' : 'text-ink-3')}>{TONE_HINTS[t]}</span>
                      </span>
                      {on && <Check className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-primary-ink" aria-hidden="true" />}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <Field
              id="cl-points"
              label="Key points to highlight"
              hint="Separate points with commas or new lines. The letter uses the first four."
            >
              <Textarea
                id="cl-points"
                value={inputs.points}
                onChange={(e) => set('points', e.target.value)}
                placeholder="e.g. five years in customer support, trained new teammates, comfortable working across time zones"
                aria-describedby="cl-points-hint"
                className="min-h-[132px]"
              />
            </Field>

            <div>
              <Button block onClick={regenerate}>
                {hasLetter
                  ? <><RefreshCw className="h-4 w-4" aria-hidden="true" /> Regenerate letter</>
                  : <><PenLine className="h-4 w-4" aria-hidden="true" /> Write letter</>}
              </Button>
              {!isExample && (
                <p className="mt-3 flex flex-wrap items-center justify-center gap-x-2 text-[13px] text-ink-3">
                  <span>Not sure what to write?</span>
                  <Button variant="link" size="sm" onClick={loadExample} className="min-h-11 text-[13px] sm:min-h-0">
                    <FileText className="h-4 w-4" aria-hidden="true" /> See an example
                  </Button>
                </p>
              )}
            </div>
          </div>
        </ToolPanel>

        <section
          aria-labelledby="cl-letter-title"
          className="min-w-0 rounded-lg border border-line bg-surface-2 p-3 sm:p-5 xl:sticky xl:top-20 print:static print:rounded-none print:border-0 print:bg-transparent print:p-0"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 print:hidden">
            <h2 id="cl-letter-title" tabIndex={-1} className="flex items-center gap-2 text-[13px] font-semibold text-ink-2">
              <FileSignature className="h-4 w-4 text-ink-4" aria-hidden="true" /> Your letter
            </h2>
            <span className="text-xs text-ink-3">A first draft built from your inputs</span>
          </div>

          <article className="mx-auto w-full max-w-[720px] rounded-md border border-line bg-surface text-ink shadow-raised print:m-0 print:max-w-none print:rounded-none print:border-0 print:bg-white print:text-navy print:shadow-none">
            <dl className="flex flex-wrap gap-x-6 gap-y-2 border-b border-line px-6 py-4 text-[13px] sm:px-10 print:hidden">
              <div className="flex min-w-0 gap-1.5">
                <dt className="text-ink-3">To:</dt>
                <dd className="font-semibold text-ink">
                  {inputs.manager.trim() || (inputs.company.trim() ? `${inputs.company.trim()} hiring team` : 'Hiring team')}
                </dd>
              </div>
              <div className="flex min-w-0 gap-1.5">
                <dt className="text-ink-3">Role:</dt>
                <dd className="font-semibold text-ink">{inputs.role || '—'}</dd>
              </div>
              <div className="flex min-w-0 gap-1.5">
                <dt className="text-ink-3">Tone:</dt>
                <dd className="font-semibold text-ink">{inputs.tone}</dd>
              </div>
            </dl>

            <div className="whitespace-pre-wrap px-6 py-8 text-[15px] leading-[1.75] text-ink [overflow-wrap:anywhere] sm:px-10 sm:py-10 print:p-0 print:text-navy">
              {paras.length > 0 ? (
                paras.map((p, i) => (
                  <p key={i} className="mb-4 last:mb-0">
                    {p.split('\n').map((line, j) => (
                      <span key={j}>{line}{j < p.split('\n').length - 1 ? <br /> : null}</span>
                    ))}
                  </p>
                ))
              ) : (
                <EmptyState
                  compact
                  className="whitespace-normal print:hidden"
                  art={<DocumentArt className="h-24" />}
                  title="Your letter will appear here"
                  description="Add the job title and what to highlight, then select Write letter."
                />
              )}
            </div>

            {hasLetter && (
              <div className="flex flex-wrap items-center gap-2 border-t border-line px-6 py-4 sm:px-10 print:hidden [&>*]:flex-1 sm:[&>*]:flex-none">
                <Button variant="secondary" onClick={copyText}>
                  <Copy className="h-4 w-4" aria-hidden="true" /> Copy text
                </Button>
                <Button variant="ghost" onClick={regenerate}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" /> Regenerate
                </Button>
                <Button variant="secondary" onClick={saveLetter} className="sm:ml-auto">
                  <Save className="h-4 w-4" aria-hidden="true" /> Save letter
                </Button>
              </div>
            )}
          </article>
        </section>
      </div>

      {letters.length > 0 && (
        <ToolPanel
          icon={<Save />}
          title="Saved letters"
          description={`Kept in this browser only, up to your ${MAX_LETTERS} newest.`}
          className="mt-6 xl:mt-8 print:hidden"
          bodyClassName="p-0 sm:p-0"
        >
          <ul className="divide-y divide-line">
            {letters.map((letter) => {
              const title = [letter.role, letter.company].filter(Boolean).join(', ');
              return (
                <li key={letter.savedAt} className="flex items-center gap-2 py-1.5 pl-5 pr-2 sm:pl-6">
                  <button type="button" onClick={() => openLetter(letter)} className="group min-h-11 min-w-0 flex-1 rounded-sm py-1.5 text-left">
                    <span className="block truncate text-sm font-semibold text-ink group-hover:text-primary-ink">{title}</span>
                    <span className="block text-[13px] text-ink-3">Saved {formatRelativeDate(letter.savedAt)}</span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => store(letters.filter((l) => l !== letter), 'Letter deleted')}
                    aria-label={`Delete the letter for ${title}`}
                    className="text-ink-3 hover:bg-danger-soft hover:text-danger-ink"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </ToolPanel>
      )}
    </ToolPage>
  );
}
