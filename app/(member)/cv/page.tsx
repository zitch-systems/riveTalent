'use client';
// app/(member)/cv/page.tsx — CV Builder
// ATS-friendly résumé editor with a live preview and a readiness estimate.
// It saves in this browser as the member types (lib/member/drafts.ts). The
// server has no copy.
//
// A new member starts from a blank CV with their account name and email
// filled in. A sample CV can be loaded while theirs is still blank; it is not
// saved until they edit it, and a banner labels it as an example and offers
// "Start from blank". The same banner shows for the "Ada Obi" CV that earlier
// versions saved as every member's starting draft (isSampleCv in tool-ui).
//
// Layout: score and editor on the left, a sticky "paper" preview on the
// right (stacked on mobile). The readiness score is a local completeness
// check (scoreCv below), so the copy calls it an estimate and never AI.
// "PDF" and "Word" build the file in the browser (lib/cv). Print styles keep
// only the CV itself, so Ctrl+P still gives a clean page in either theme.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Plus, Trash2, Check, CheckCircle2, Circle, Download, Save, PenLine, Eye, FileText, Eraser } from 'lucide-react';
import { useAuthStore, useUIStore } from '@/lib/store';
import { readCvDraft, saveCvDraft, type CvDraft } from '@/lib/member/drafts';
import { profileToCv } from '@/lib/rive/convert';
import { readRive } from '@/lib/rive/store';
import { commaList, points } from '@/lib/cv/content';
import { downloadCv } from '@/lib/cv/download';
import { RebuildPanel } from '@/components/rive/RebuildPanel';
import { useMemberGate } from '@/lib/member/use-member-gate';
import type { User } from '@/lib/types';
import { MemberLoading } from '@/components/member/MemberLoading';
import { PageHeader, MatchRing, Badge, Card, InlineAlert } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { cn } from '@/lib/utils';
import { ToolPage, ToolPanel, ExampleNotice, scoreTone, isSampleCv, SAMPLE_CV_NAME } from './_components/tool-ui';

type CvData = Required<CvDraft>;
type Rows = 'experience' | 'education' | 'projects';

const EMPTY_ROWS: { [K in Rows]: CvData[K][number] } = {
  experience: { title: '', company: '', start: '', end: '', desc: '' },
  education: { qualification: '', school: '', start: '', end: '' },
  projects: { name: '', detail: '' },
};

/** Where a new member starts: every field empty, one blank row of each. */
const BLANK_CV: CvData = {
  name: '',
  headline: '',
  email: '',
  phone: '',
  location: '',
  linkedin: '',
  portfolio: '',
  summary: '',
  experience: [EMPTY_ROWS.experience],
  education: [EMPTY_ROWS.education],
  skills: '',
  certificates: '',
  projects: [EMPTY_ROWS.projects],
  languages: '',
};

/** Sample content, shown only on request and always labelled as an example. */
const EXAMPLE_CV: CvData = {
  name: SAMPLE_CV_NAME,
  headline: 'Customer Success Manager',
  email: 'ada.obi@example.com',
  phone: '',
  location: 'Lagos, Nigeria (Remote)',
  linkedin: 'linkedin.com/in/your-name',
  portfolio: '',
  summary:
    'Customer success manager with five years supporting software customers across Africa and Europe. Calm under pressure, clear in writing and used to working across time zones.',
  experience: [
    {
      title: 'Customer Success Manager',
      company: 'Example Software Ltd',
      start: 'Jan 2022',
      end: 'Present',
      desc: 'Look after a portfolio of business customers. Run onboarding calls, write help articles and turn customer feedback into clear requests for the product team.',
    },
    {
      title: 'Customer Support Specialist',
      company: 'Sample Payments Co',
      start: 'Mar 2019',
      end: 'Dec 2021',
      desc: 'Answered customer questions by email and chat, kept the help centre up to date and trained new teammates on the support process.',
    },
  ],
  skills: 'Customer onboarding, Zendesk, HubSpot, Written communication, Training, Google Workspace',
  education: [],
  certificates: '',
  projects: [],
  languages: '',
};

const blankCv = (owner: User): CvData => ({
  ...BLANK_CV,
  experience: [{ ...EMPTY_ROWS.experience }],
  education: [{ ...EMPTY_ROWS.education }],
  projects: [{ ...EMPTY_ROWS.projects }],
  name: owner.name,
  email: owner.email,
});

const filled = (rows: object[]) => rows.some((row) => Object.values(row).some((v) => String(v).trim()));

const inBuilder = (cv: CvDraft, owner: User): CvData =>
  ({ ...BLANK_CV, ...cv, name: cv.name || owner.name, email: cv.email || owner.email });

/** True until the member writes something of their own. */
function isBlank({ name: _name, email: _email, ...rest }: CvData): boolean {
  return !Object.values(rest).some((v) => (typeof v === 'string' ? v.trim() : filled(v)));
}

/** Heuristic ATS score from completeness — stands in for a real ATS engine. */
function scoreCv(cv: CvData): number {
  let s = 0;
  if (cv.name.trim()) s += 8;
  if (cv.headline.trim()) s += 10;
  if (cv.email.trim()) s += 6;
  if (cv.location.trim()) s += 6;
  if (cv.linkedin.trim() || cv.portfolio.trim()) s += 8;
  if (cv.summary.trim().length > 40) s += 18;
  const filledExp = cv.experience.filter((e) => e.title.trim() && e.company.trim());
  s += Math.min(filledExp.length, 3) * 8;
  filledExp.forEach((e) => { if (e.desc.trim().length > 30) s += 4; });
  const skillCount = cv.skills.split(',').map((x) => x.trim()).filter(Boolean).length;
  s += Math.min(skillCount, 8) * 2;
  return Math.max(0, Math.min(100, s));
}

function scoreBand(n: number): string {
  if (n >= 85) return 'Excellent';
  if (n >= 70) return 'Good';
  if (n >= 50) return 'Fair';
  return 'Needs work';
}

/** The parts scoreCv counts, listed so the score shows what to fix. Display only. */
function cvChecklist(cv: CvData) {
  const contact = [cv.name, cv.headline, cv.email, cv.location].filter((v) => v.trim()).length
    + (cv.linkedin.trim() || cv.portfolio.trim() ? 1 : 0);
  const described = cv.experience
    .filter((e) => e.title.trim() && e.company.trim() && e.desc.trim().length > 30).length;
  const skillCount = cv.skills.split(',').map((x) => x.trim()).filter(Boolean).length;
  const summary = cv.summary.trim().length;
  return [
    { label: 'Contact details', detail: `${contact} of 5`, done: contact >= 5 },
    { label: 'Professional summary', detail: summary > 40 ? 'Added' : summary ? 'Too short' : 'Missing', done: summary > 40 },
    { label: 'Roles with descriptions', detail: `${Math.min(described, 3)} of 3`, done: described >= 3 },
    { label: 'Skills', detail: `${Math.min(skillCount, 8)} of 8`, done: skillCount >= 8 },
  ];
}

/** Step number shown in each editor section's icon tile. */
function StepNumber({ n }: { n: number }) {
  return <span className="text-[13px] font-extrabold tabular">{n}</span>;
}

// Preview typography. print: variants swap theme tokens for fixed brand
// colours so the printed CV stays dark-on-white even from dark mode.
const RC_SECTION =
  'mb-3 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.14em] text-primary-ink after:h-px after:flex-1 after:bg-line print:text-brand-700 print:after:bg-navy/15';
const RC_BODY = 'text-[14px] leading-relaxed text-ink-2 print:text-navy/80';

function PreviewSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className={RC_SECTION}>{title}</h3>
      {children}
    </section>
  );
}

/** A role, qualification or project in the preview. */
function PreviewEntry({ title, start, end, sub, desc }: { title: string; start?: string; end?: string; sub?: string; desc?: string }) {
  return (
    <div className="break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <span className="text-[15px] font-bold text-ink [overflow-wrap:anywhere] print:text-navy">{title}</span>
        <span className="whitespace-nowrap text-[13px] text-ink-4 tabular print:text-navy/60">
          {[start, end].filter(Boolean).join(' – ')}
        </span>
      </div>
      {sub && <div className="text-[13px] font-medium text-ink-3 print:text-navy/70">{sub}</div>}
      {desc && <PreviewText text={desc} className="mt-1.5" />}
    </div>
  );
}

/** One line reads as a paragraph, more as a list of points. */
function PreviewText({ text, className }: { text: string; className?: string }) {
  const list = points(text);
  if (list.length < 2) return <p className={cn(RC_BODY, className)}>{list[0]}</p>;
  return (
    <ul className={cn('list-disc space-y-0.5 pl-5', RC_BODY, className)}>
      {list.map((point, i) => <li key={i}>{point}</li>)}
    </ul>
  );
}

/** One repeatable row of the editor: a role, qualification or project. */
function RowCard({ title, fallback, onRemove, children }: { title: string; fallback: string; onRemove?: () => void; children: ReactNode }) {
  return (
    <div className="rounded-md border border-line bg-surface-2/60 p-4 sm:p-5">
      <div className="mb-4 flex min-h-9 items-center justify-between gap-3">
        <h3 className="min-w-0 truncate text-sm font-bold text-ink">{title.trim() || fallback}</h3>
        {onRemove && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onRemove}
            className="-mr-2 h-11 shrink-0 text-ink-3 hover:bg-danger-soft hover:text-danger-ink sm:h-9"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Remove<span className="sr-only"> {title.trim() || fallback.toLowerCase()}</span>
          </Button>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function AddRow({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="secondary" onClick={onClick} className="mt-4 w-full sm:w-auto">
      <Plus className="h-4 w-4" aria-hidden="true" /> {children}
    </Button>
  );
}

// Edit / Preview switch: a segmented control of two toggle buttons
// (aria-pressed), since the views are not tab panels.
const tabClass = (on: boolean) => cn(
  'inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-sm px-4 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 sm:h-9 sm:flex-none',
  on ? 'bg-surface text-ink shadow-xs ring-1 ring-line' : 'text-ink-3 hover:text-ink',
);

export default function CvBuilderPage() {
  const { ready } = useMemberGate();
  const user = useAuthStore((s) => s.user);
  if (!ready || !user) return <MemberLoading />;
  return <CvBuilder key={user.id} owner={user} />;
}

function CvBuilder({ owner }: { owner: User }) {
  const { toast } = useUIStore();
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const [cv, setCv] = useState<CvData>(() => {
    const draft = readCvDraft(owner);
    if (draft) return inBuilder(draft, owner);
    // A new builder starts with the CV Rive AI has read, if there is one.
    const { profile } = readRive(owner.id);
    return profile ? inBuilder(profileToCv(profile), owner) : blankCv(owner);
  });

  // Saved a moment after the last change, and at once when they leave.
  const latest = useRef(cv);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [storageFailed, setStorageFailed] = useState(false);
  const saveNow = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    const ok = saveCvDraft(owner.id, latest.current);
    setStorageFailed(!ok);
    return ok;
  }, [owner.id]);
  useEffect(() => {
    const leave = () => { if (timer.current) saveNow(); };
    window.addEventListener('pagehide', leave);
    return () => { window.removeEventListener('pagehide', leave); leave(); };
  }, [saveNow]);

  function change(edit: (c: CvData) => CvData) {
    latest.current = edit(latest.current);
    setCv(latest.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(saveNow, 800);
  }

  const score = useMemo(() => scoreCv(cv), [cv]);
  const skills = useMemo(() => commaList(cv.skills), [cv.skills]);
  const roles = cv.experience.filter((e) => e.title || e.company);
  const studies = cv.education.filter((e) => e.qualification || e.school);
  const projects = cv.projects.filter((p) => p.name || p.detail);
  const certificates = points(cv.certificates);
  const languages = commaList(cv.languages);

  // The example's name carries an "(example)" marker, so the notice stays
  // until the member replaces it, even after a save and reload. A draft that
  // still holds the old built-in "Ada Obi" CV gets the same notice.
  const isExample = isSampleCv(cv);

  const set = <K extends keyof CvData>(k: K, v: CvData[K]) => change((c) => ({ ...c, [k]: v }));
  const setRow = <K extends Rows>(k: K, i: number, patch: Partial<CvData[K][number]>) =>
    change((c) => ({ ...c, [k]: c[k].map((row, idx) => (idx === i ? { ...row, ...patch } : row)) }));
  const addRow = (k: Rows) => change((c) => ({ ...c, [k]: [...c[k], { ...EMPTY_ROWS[k] }] }));
  const removeRow = (k: Rows, i: number) =>
    change((c) => ({ ...c, [k]: c[k].filter((_, idx) => idx !== i) }));
  const startBlank = () => change(() => blankCv(owner));
  const loadExample = () => { latest.current = EXAMPLE_CV; setCv(EXAMPLE_CV); }; // not theirs, so not saved

  function save() {
    if (saveNow()) toast('CV saved in this browser', 'success');
  }

  const [building, setBuilding] = useState<'pdf' | 'docx' | null>(null);
  async function download(format: 'pdf' | 'docx') {
    setBuilding(format);
    try {
      await downloadCv(latest.current, format);
    } catch (err) {
      if ((err as Error).name === 'MissingLetters') {
        toast('The PDF can’t show all the letters in your CV yet. Download the Word file, it has them.', 'error');
        return;
      }
      console.error(err);
      toast('We couldn’t make the file. Check your connection and try again.', 'error');
    } finally {
      setBuilding(null);
    }
  }

  const checklist = cvChecklist(cv);

  const ResumePreview = (
    <article
      aria-label="CV preview"
      className={cn(
        'mx-auto w-full max-w-[680px] rounded-md border border-line bg-surface px-6 py-8 text-ink shadow-raised sm:px-10 sm:py-10',
        'print:m-0 print:max-w-none print:rounded-none print:border-0 print:bg-white print:p-0 print:text-navy print:shadow-none',
      )}
    >
      <header className="border-b border-line pb-5 print:border-navy/15">
        <div className="text-[26px] font-extrabold leading-tight tracking-[-0.025em] text-ink [overflow-wrap:anywhere] print:text-navy sm:text-[28px]">
          {cv.name || <span className="text-ink-4 print:hidden">Your name</span>}
        </div>
        <div className="mt-1 text-[15px] font-semibold text-primary-ink print:text-brand-700">{cv.headline || <span className="text-ink-4 print:hidden">Your headline</span>}</div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-3 print:text-navy/70">
          {cv.email && <span className="min-w-0 [overflow-wrap:anywhere]">{cv.email}</span>}
          {cv.phone && <span className="min-w-0 [overflow-wrap:anywhere]">{cv.phone}</span>}
          {cv.location && <span className="min-w-0 [overflow-wrap:anywhere]">{cv.location}</span>}
          {cv.linkedin && <span className="min-w-0 [overflow-wrap:anywhere]">{cv.linkedin}</span>}
          {cv.portfolio && <span className="min-w-0 [overflow-wrap:anywhere]">{cv.portfolio}</span>}
        </div>
      </header>
      {cv.summary.trim() && (
        <PreviewSection title="Summary">
          <p className={cn('whitespace-pre-line', RC_BODY)}>{cv.summary}</p>
        </PreviewSection>
      )}
      {roles.length > 0 && (
        <PreviewSection title="Experience">
          <div className="space-y-4">
            {roles.map((e, i) => (
              <PreviewEntry key={i} title={e.title || 'Role'} start={e.start} end={e.end} sub={e.company} desc={e.desc} />
            ))}
          </div>
        </PreviewSection>
      )}
      {studies.length > 0 && (
        <PreviewSection title="Education">
          <div className="space-y-3">
            {studies.map((e, i) => (
              <PreviewEntry key={i} title={e.qualification || e.school} start={e.start} end={e.end} sub={e.qualification ? e.school : ''} />
            ))}
          </div>
        </PreviewSection>
      )}
      {projects.length > 0 && (
        <PreviewSection title="Projects">
          <div className="space-y-3">
            {projects.map((p, i) => <PreviewEntry key={i} title={p.name} desc={p.detail} />)}
          </div>
        </PreviewSection>
      )}
      {certificates.length > 0 && (
        <PreviewSection title="Certificates">
          <ul className={cn('list-disc space-y-0.5 pl-5', RC_BODY)}>
            {certificates.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
        </PreviewSection>
      )}
      {skills.length > 0 && (
        <PreviewSection title="Skills">
          <ul className="flex flex-wrap gap-1.5">
            {skills.map((s) => (
              <li
                key={s}
                className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary-soft-ink print:bg-transparent print:text-navy print:ring-1 print:ring-navy/20"
              >
                {s}
              </li>
            ))}
          </ul>
        </PreviewSection>
      )}
      {languages.length > 0 && (
        <PreviewSection title="Languages">
          <p className={RC_BODY}>{languages.join(', ')}</p>
        </PreviewSection>
      )}
    </article>
  );

  const scoreCard = (
    <Card as="section" padding="none" aria-labelledby="cv-score-title" className="print:hidden">
      <div className="flex items-center gap-4 p-5 sm:p-6">
        <MatchRing value={score} size={72} label="ATS readiness estimate" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="cv-score-title" className="text-[15px] font-bold tracking-[-0.01em] text-ink">ATS readiness estimate</h2>
            <Badge tone={scoreTone(score)}>{scoreBand(score)}</Badge>
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-3">
            A quick check of how complete your CV is, worked out in your browser. It is not a result from a real ATS. Fill in the items below to raise it.
          </p>
        </div>
      </div>
      <ul className="grid gap-x-6 gap-y-3 border-t border-line px-5 py-4 sm:grid-cols-2 sm:px-6">
        {checklist.map((item) => (
          <li key={item.label} className="flex items-center gap-2.5 text-[13px]">
            {item.done
              ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              : <Circle className="h-4 w-4 shrink-0 text-ink-5" aria-hidden="true" />}
            <span className="min-w-0 flex-1 font-medium text-ink-2">
              {item.label}
              <span className="sr-only">{item.done ? ' (done)' : ' (to improve)'}</span>
            </span>
            <span className={cn('shrink-0 tabular', item.done ? 'font-semibold text-success-ink' : 'text-ink-3')}>{item.detail}</span>
          </li>
        ))}
      </ul>
    </Card>
  );

  const sourceNotice = isExample ? (
    <ExampleNotice
      title="This is an example CV"
      actions={(
        <Button variant="secondary" size="sm" onClick={startBlank} className="h-11 sm:h-9">
          <Eraser className="h-4 w-4" aria-hidden="true" /> Start from blank
        </Button>
      )}
    >
      Ada Obi is not a real person. Replace the details with your own, starting with the name, before you download.
    </ExampleNotice>
  ) : isBlank(cv) ? (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-3 print:hidden">
      <span>Not sure what to write?</span>
      <Button variant="link" size="sm" onClick={loadExample} className="min-h-11 text-[13px] sm:min-h-0">
        <FileText className="h-4 w-4" aria-hidden="true" /> See an example CV
      </Button>
    </p>
  ) : null;

  const editor = (
    <>
      <ToolPanel icon={<StepNumber n={1} />} title="Contact" description="How employers will reach you.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="cv-name" label="Full name">
            <Input id="cv-name" value={cv.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" />
          </Field>
          <Field id="cv-headline" label="Title / Headline">
            <Input id="cv-headline" value={cv.headline} onChange={(e) => set('headline', e.target.value)} autoComplete="organization-title" />
          </Field>
          <Field id="cv-email" label="Email">
            <Input id="cv-email" value={cv.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" inputMode="email" spellCheck={false} />
          </Field>
          <Field id="cv-phone" label="Phone">
            <Input id="cv-phone" type="tel" value={cv.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" />
          </Field>
          <Field id="cv-location" label="Location">
            <Input id="cv-location" value={cv.location} onChange={(e) => set('location', e.target.value)} />
          </Field>
          <Field id="cv-linkedin" label="LinkedIn">
            <Input id="cv-linkedin" value={cv.linkedin} onChange={(e) => set('linkedin', e.target.value)} inputMode="url" spellCheck={false} />
          </Field>
          <Field id="cv-portfolio" label="GitHub / Portfolio">
            <Input id="cv-portfolio" value={cv.portfolio} onChange={(e) => set('portfolio', e.target.value)} inputMode="url" spellCheck={false} />
          </Field>
        </div>
      </ToolPanel>

      <ToolPanel icon={<StepNumber n={2} />} title="Summary" description="Two or three lines on what you do best.">
        <Field id="cv-summary" label="Professional summary">
          <Textarea id="cv-summary" value={cv.summary} onChange={(e) => set('summary', e.target.value)} className="min-h-[132px]" />
        </Field>
      </ToolPanel>

      <ToolPanel icon={<StepNumber n={3} />} title="Experience" description="Start with your most recent role.">
        <div className="space-y-4">
          {cv.experience.map((e, i) => (
            <RowCard key={i} title={e.title} fallback={`Role ${i + 1}`} onRemove={cv.experience.length > 1 ? () => removeRow('experience', i) : undefined}>
              <Field id={`cv-exp-${i}-title`} label="Job title">
                <Input id={`cv-exp-${i}-title`} value={e.title} onChange={(ev) => setRow('experience', i, { title: ev.target.value })} />
              </Field>
              <Field id={`cv-exp-${i}-company`} label="Company">
                <Input id={`cv-exp-${i}-company`} value={e.company} onChange={(ev) => setRow('experience', i, { company: ev.target.value })} />
              </Field>
              <Field id={`cv-exp-${i}-start`} label="Start date">
                <Input id={`cv-exp-${i}-start`} value={e.start} onChange={(ev) => setRow('experience', i, { start: ev.target.value })} placeholder="e.g. Jan 2021" />
              </Field>
              <Field id={`cv-exp-${i}-end`} label="End date">
                <Input id={`cv-exp-${i}-end`} value={e.end} onChange={(ev) => setRow('experience', i, { end: ev.target.value })} placeholder="e.g. Present" />
              </Field>
              <Field id={`cv-exp-${i}-desc`} label="What you did" hint="One point on each line." className="sm:col-span-2">
                <Textarea id={`cv-exp-${i}-desc`} aria-describedby={`cv-exp-${i}-desc-hint`} value={e.desc} onChange={(ev) => setRow('experience', i, { desc: ev.target.value })} className="min-h-[104px]" />
              </Field>
            </RowCard>
          ))}
        </div>
        <AddRow onClick={() => addRow('experience')}>Add experience</AddRow>
      </ToolPanel>

      <ToolPanel icon={<StepNumber n={4} />} title="Education" description="Start with your most recent.">
        <div className="space-y-4">
          {cv.education.map((e, i) => (
            <RowCard key={i} title={e.qualification} fallback={`Qualification ${i + 1}`} onRemove={cv.education.length > 1 ? () => removeRow('education', i) : undefined}>
              <Field id={`cv-edu-${i}-qualification`} label="Qualification">
                <Input id={`cv-edu-${i}-qualification`} value={e.qualification} onChange={(ev) => setRow('education', i, { qualification: ev.target.value })} />
              </Field>
              <Field id={`cv-edu-${i}-school`} label="School">
                <Input id={`cv-edu-${i}-school`} value={e.school} onChange={(ev) => setRow('education', i, { school: ev.target.value })} />
              </Field>
              <Field id={`cv-edu-${i}-start`} label="Start date">
                <Input id={`cv-edu-${i}-start`} value={e.start} onChange={(ev) => setRow('education', i, { start: ev.target.value })} placeholder="e.g. 2017" />
              </Field>
              <Field id={`cv-edu-${i}-end`} label="End date">
                <Input id={`cv-edu-${i}-end`} value={e.end} onChange={(ev) => setRow('education', i, { end: ev.target.value })} placeholder="e.g. 2021" />
              </Field>
            </RowCard>
          ))}
        </div>
        <AddRow onClick={() => addRow('education')}>Add education</AddRow>
      </ToolPanel>

      <ToolPanel icon={<StepNumber n={5} />} title="Skills" description="Rive AI looks for these in the job ads.">
        <Field id="cv-skills" label="Skills (comma separated)" hint={`${skills.length} skill${skills.length === 1 ? '' : 's'} listed`}>
          <Input id="cv-skills" value={cv.skills} onChange={(e) => set('skills', e.target.value)} aria-describedby="cv-skills-hint" />
        </Field>
      </ToolPanel>

      <ToolPanel icon={<StepNumber n={6} />} title="Certificates, projects and languages" description="Leave out any that don’t apply.">
        <Field id="cv-certificates" label="Certificates" hint="One on each line.">
          <Textarea id="cv-certificates" aria-describedby="cv-certificates-hint" value={cv.certificates} onChange={(e) => set('certificates', e.target.value)} className="min-h-[88px]" />
        </Field>
        <div className="mt-5 space-y-4">
          {cv.projects.map((p, i) => (
            <RowCard key={i} title={p.name} fallback={`Project ${i + 1}`} onRemove={cv.projects.length > 1 ? () => removeRow('projects', i) : undefined}>
              <Field id={`cv-project-${i}-name`} label="Project name" className="sm:col-span-2">
                <Input id={`cv-project-${i}-name`} value={p.name} onChange={(ev) => setRow('projects', i, { name: ev.target.value })} />
              </Field>
              <Field id={`cv-project-${i}-detail`} label="Project detail" className="sm:col-span-2">
                <Textarea id={`cv-project-${i}-detail`} value={p.detail} onChange={(ev) => setRow('projects', i, { detail: ev.target.value })} className="min-h-[88px]" />
              </Field>
            </RowCard>
          ))}
        </div>
        <AddRow onClick={() => addRow('projects')}>Add project</AddRow>
        <Field id="cv-languages" label="Languages (comma separated)" className="mt-5">
          <Input id="cv-languages" value={cv.languages} onChange={(e) => set('languages', e.target.value)} />
        </Field>
      </ToolPanel>
    </>
  );

  // Beside the editor (edit tab, wide screens) the preview stays in view and
  // scrolls on its own, so it takes focus for keyboard scrolling.
  const renderPreviewPane = (besideEditor: boolean) => (
    <section
      aria-labelledby="cv-preview-title"
      tabIndex={besideEditor ? 0 : undefined}
      className={cn(
        'min-w-0 rounded-lg border border-line bg-surface-2 p-3 sm:p-5',
        besideEditor && 'xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto',
        'print:static print:max-h-none print:overflow-visible print:rounded-none print:border-0 print:bg-transparent print:p-0',
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-3 px-1 print:hidden">
        <h2 id="cv-preview-title" className="flex items-center gap-2 text-[13px] font-semibold text-ink-2">
          <Eye className="h-4 w-4 text-ink-4" aria-hidden="true" /> Live preview
        </h2>
        <span className="text-xs text-ink-3">Updates as you type</span>
      </div>
      {ResumePreview}
      {score >= 85 && (
        <p className="mt-4 flex items-center justify-center gap-1.5 text-[13px] font-semibold text-success-ink print:hidden">
          <Check className="h-4 w-4" aria-hidden="true" /> All key sections filled in
        </p>
      )}
    </section>
  );

  return (
    <ToolPage>
      <PageHeader
        className="print:hidden"
        title="CV Builder"
        description="Rebuild the CV you have or write a new one, then download it. It is saved in this browser only, as you type."
        actions={(
          <>
            {([['pdf', 'PDF', 'Download CV as PDF'], ['docx', 'Word', 'Download CV as Word file']] as const).map(([format, label, name]) => (
              <Button
                key={format}
                variant="secondary"
                aria-label={name}
                loading={building === format}
                disabled={building !== null}
                onClick={() => download(format)}
                className="flex-1 px-3 sm:flex-none sm:px-5"
              >
                {building !== format && <Download className="h-4 w-4" aria-hidden="true" />} {label}
              </Button>
            ))}
            <Button onClick={save} className="flex-1 px-3 sm:flex-none sm:px-5">
              <Save className="h-4 w-4" aria-hidden="true" /> Save CV
            </Button>
          </>
        )}
      >
        <div role="group" aria-label="CV view" className="mt-5 flex w-full rounded-md border border-line bg-surface-2 p-1 sm:inline-flex sm:w-auto">
          <button type="button" aria-pressed={tab === 'edit'} className={tabClass(tab === 'edit')} onClick={() => setTab('edit')}>
            <PenLine className="h-4 w-4" aria-hidden="true" /> Edit
          </button>
          <button type="button" aria-pressed={tab === 'preview'} className={tabClass(tab === 'preview')} onClick={() => setTab('preview')}>
            <Eye className="h-4 w-4" aria-hidden="true" /> Preview
          </button>
        </div>
      </PageHeader>

      {storageFailed && (
        <InlineAlert tone="danger" title="Your CV isn’t being saved" className="mb-6 print:hidden">
          This browser’s storage is full or switched off. Download your CV before you leave this page.
        </InlineAlert>
      )}

      {tab === 'edit' ? (
        <div className="grid items-start gap-6 xl:grid-cols-2 xl:gap-8 print:block">
          <div className="min-w-0 space-y-5 print:hidden">
            <RebuildPanel ownerId={owner.id} cv={cv} blank={isBlank(cv)} onChange={(next) => change(() => inBuilder(next, owner))} />
            {sourceNotice}
            {scoreCard}
            {editor}
          </div>
          {renderPreviewPane(true)}
        </div>
      ) : (
        <div className="mx-auto w-full max-w-3xl space-y-5 print:max-w-none print:space-y-0">
          {isExample && sourceNotice}
          {scoreCard}
          {renderPreviewPane(false)}
        </div>
      )}
    </ToolPage>
  );
}
