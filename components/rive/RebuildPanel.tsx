'use client';
// components/rive/RebuildPanel.tsx — the AI part of the CV Builder: rewrite the
// CV, show what changed next to the old words, and let the member decide.
import { useState } from 'react';
import { ArrowDownUp, CircleDashed, CircleHelp, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/primitives';
import { LogoMark } from '@/components/brand/Logo';
import { isSampleCv, type CvDraft } from '@/lib/member/drafts';
import { askRive, jobInput } from '@/lib/rive/client';
import { applyRebuild, cvToProfile, profileToCv } from '@/lib/rive/convert';
import { useRive } from '@/lib/rive/store';
import type { RiveProfile, RiveRebuild } from '@/lib/rive/types';
import { CvUpload } from './CvUpload';
import { JobPicker, useJobChoice, useJobLabel } from './JobPicker';
import { Points, Problem, useRiveTask, Working } from './parts';

export function RebuildPanel({ ownerId, cv, blank, onChange }: {
  ownerId: string; cv: CvDraft; blank: boolean;
  /** Puts another version in the builder. */
  onChange: (cv: CvDraft) => void;
}) {
  const [{ profile, rebuild }, remember] = useRive(ownerId);
  const [job, setJob] = useJobChoice();
  const [uploading, setUploading] = useState(false);
  const label = useJobLabel(job, ownerId);
  const { busy, problem, run } = useRiveTask();
  const nothing = blank || isSampleCv(cv);

  const read = (found: RiveProfile) => {
    setUploading(false);
    remember({ profile: found, matches: null, matchedAt: null, rebuild: null });
    onChange(profileToCv(found));
  };
  const start = () => run(async () => {
    const answer = await askRive<{ rebuild: RiveRebuild }>('rebuild-cv', { profile: cvToProfile(cv, profile), job: jobInput(job) });
    remember({ rebuild: { label, before: cv, result: answer.rebuild, used: false } });
  });

  const use = () => {
    if (!rebuild) return;
    // Changes made in the builder since then stay, unless the jobs are others.
    const jobs = (draft: CvDraft) => (draft.experience ?? []).map(e => `${e.title}|${e.company}`).join('\n');
    const before = jobs(cv) === jobs(rebuild.before) ? cv : rebuild.before;
    onChange(applyRebuild(before, rebuild.result));
    remember({ rebuild: { ...rebuild, before, used: true } });
  };

  return (
    <Card as="section" padding="none" aria-labelledby="rebuild-title" className="overflow-hidden border-primary/30 print:hidden">
      <div className="flex items-start gap-3 px-4 pt-5 sm:px-6">
        <LogoMark title="" className="mt-0.5 h-6" />
        <div className="min-w-0">
          <h2 id="rebuild-title" className="text-lg font-bold leading-tight tracking-[-0.015em] text-ink">
            {rebuild && !rebuild.used ? `Your new CV${rebuild.label ? ` for ${rebuild.label}` : ''}` : 'Rebuild it with Rive AI'}
          </h2>
          <p className="mt-1 text-[14px] leading-relaxed text-ink-3">
            {rebuild && !rebuild.used ? 'Read it through. Nothing changes until you use it.'
              : nothing ? 'Upload the CV you have. Rive AI fills in the builder, then makes the wording stronger.'
              : 'Clearer sentences, the strongest points first, and the words the job uses. Your facts stay as they are.'}
          </p>
        </div>
      </div>
      <div className="p-4 sm:p-6">
        {busy ? <Working steps={['Rewriting your CV']} hint="This takes about 10 seconds." className="py-6" />
          : rebuild && !rebuild.used ? (
            <Review rebuild={rebuild} onUse={use} onDrop={() => remember({ rebuild: null })} />
          ) : nothing || uploading ? (
            <>
              <CvUpload onRead={read} />
              {uploading && <Button variant="ghost" className="mt-2 w-full sm:w-auto" onClick={() => setUploading(false)}>Keep the CV I have</Button>}
            </>
          ) : (
            <>
              <Problem problem={problem} onRetry={start} className="mb-5" />
              {rebuild?.used && (
                <div className="mb-5 rounded-md bg-success-soft px-4 py-3 text-sm text-success-ink" role="status">
                  <p className="font-semibold">Your new CV is in the builder. Check it, then download it.</p>
                  <Button variant="secondary" size="sm" className="mt-2.5 max-sm:h-11" onClick={() => { onChange(rebuild.before); remember({ rebuild: null }); }}>
                    <Undo2 className="h-4 w-4" aria-hidden="true" /> Go back to the old one
                  </Button>
                </div>
              )}
              <JobPicker id="rebuild-job" ownerId={ownerId} value={job} onChange={setJob} none="No job in particular" />
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <Button size="lg" onClick={start} disabled={job.from === 'text' && !jobInput(job)}>Rebuild my CV</Button>
                <Button size="lg" variant="ghost" onClick={() => setUploading(true)}>Upload another CV</Button>
              </div>
            </>
          )}
      </div>
    </Card>
  );
}

function Review({ rebuild: { before, result }, onUse, onDrop }: { rebuild: { before: CvDraft; result: RiveRebuild }; onUse: () => void; onDrop: () => void }) {
  const after = applyRebuild(before, result);
  const parts = [
    { title: 'Headline', old: before.headline, now: after.headline },
    { title: 'Summary', old: before.summary, now: after.summary },
    ...(after.experience ?? []).map((e, i) => ({ title: [e.title, e.company].filter(Boolean).join(', '), old: before.experience?.[i]?.desc, now: e.desc })),
    { title: 'Skills', old: before.skills, now: after.skills },
  ].filter(part => part.now && part.now !== part.old);
  return (
    <div>
      {result.changes.length > 0 && (
        <>
          <h3 className="text-md font-bold tracking-[-0.015em] text-ink">What changed</h3>
          <Points className="mt-2" icon={<ArrowDownUp className="text-primary-ink" />} items={result.changes} />
        </>
      )}
      <div className="mt-6 divide-y divide-line border-y border-line">
        {parts.map(({ title, old, now }, i) => (
          <div key={i} className="py-4">
            <h4 className="text-sm font-bold text-ink">{title}</h4>
            <Words text={now!} className="mt-1.5 text-ink" />
            {old && (
              <details className="group mt-1">
                <summary className="inline-flex min-h-11 cursor-pointer items-center text-[13px] font-semibold text-primary-ink underline-offset-4 hover:underline">Compare with the old words</summary>
                <Words text={old} className="border-l-2 border-line-strong pl-3 text-ink-3" />
              </details>
            )}
          </div>
        ))}
      </div>
      {result.questions.length > 0 && (
        <div className="mt-6">
          <h3 className="text-md font-bold tracking-[-0.015em] text-ink">Answer these to make it stronger</h3>
          <p className="mt-1 text-[13px] text-ink-3">Add the true answers yourself in the builder.</p>
          <Points className="mt-2" icon={<CircleHelp className="text-primary-ink" />} items={result.questions.map(q => <><b className="font-semibold text-ink">{q.about}.</b> {q.ask}</>)} />
        </div>
      )}
      {result.missing.length > 0 && (
        <div className="mt-6">
          <h3 className="text-md font-bold tracking-[-0.015em] text-ink">What the job asks for and your CV doesn’t show</h3>
          <Points className="mt-2" icon={<CircleDashed className="text-warning" />} items={result.missing} />
        </div>
      )}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Button size="lg" onClick={onUse}>Use this version</Button>
        <Button size="lg" variant="ghost" onClick={onDrop}>Keep my old one</Button>
      </div>
    </div>
  );
}

/** Points on lines of their own, one line as plain text. */
function Words({ text, className }: { text: string; className?: string }) {
  const lines = text.split('\n').filter(Boolean);
  const style = `text-[14px] leading-relaxed [overflow-wrap:anywhere] ${className ?? ''}`;
  return lines.length < 2 ? <p className={style}>{text}</p> : <ul className={`list-disc space-y-1 pl-4 ${style}`}>{lines.map((line, i) => <li key={i}>{line}</li>)}</ul>;
}
