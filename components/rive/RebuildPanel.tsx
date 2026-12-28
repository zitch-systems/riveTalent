'use client';
// components/rive/RebuildPanel.tsx — the AI part of the CV Builder: rewrite the
// CV, show what changed next to the old words, and let the member decide.
import { useRef, useState } from 'react';
import { ArrowDownUp, ArrowLeftRight, CircleDashed, CircleHelp, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/primitives';
import { LogoMark } from '@/components/brand/Logo';
import { isSampleCv, type CvDraft } from '@/lib/member/drafts';
import { askRive, jobInput } from '@/lib/rive/client';
import { applyRebuild, cvToProfile, profileToCv } from '@/lib/rive/convert';
import { builderProfile } from '@/lib/rive/my-cv';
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
  const [{ profile, rebuild, uploadIsNewer, replaced, matches }, remember] = useRive(ownerId);
  const [job, setJob] = useJobChoice();
  const [uploading, setUploading] = useState(false);
  const label = useJobLabel(job, ownerId);
  const { busy, problem, run } = useRiveTask();
  const nothing = blank || isSampleCv(cv);
  const reviewing = Boolean(rebuild && !rebuild.used);
  const choosing = uploadIsNewer && profile !== null && !nothing && !reviewing;

  // The button somebody pressed is gone afterwards, so the title takes over.
  const title = useRef<HTMLHeadingElement>(null);
  const toTitle = () => requestAnimationFrame(() => title.current?.focus());

  /** Another CV in the builder. The one it replaces can always come back. */
  const swap = (next: CvDraft, news: Parameters<typeof remember>[0]) => {
    onChange(next);
    remember({ replaced: nothing ? null : cv, uploadIsNewer: false, rebuild: null, ...news });
    toTitle();
  };
  const take = (found: RiveProfile) => {
    setUploading(false);
    swap(profileToCv(found), { profile: found, matchesAreOld: matches !== null });
  };
  /** Back to a CV that wasn't uploaded, so what is known from the upload goes. */
  const mine = (own: CvDraft) => ({ profile: builderProfile(own, profile?.country ?? ''), matchesAreOld: matches !== null });

  const start = () => run(async () => {
    const answer = await askRive<{ rebuild: RiveRebuild }>('rebuild-cv', { profile: cvToProfile(cv, profile), job: jobInput(job) });
    remember({ rebuild: { label, before: cv, result: answer.rebuild, used: false } });
    toTitle();
  });
  const use = () => {
    if (!rebuild) return;
    onChange(applyRebuild(cv, rebuild.result, rebuild.before));
    remember({ rebuild: { ...rebuild, before: cv, used: true }, replaced: null });
    toTitle();
  };

  return (
    <Card as="section" padding="none" aria-labelledby="rebuild-title" className="overflow-hidden border-primary/30 print:hidden">
      <div className="flex items-start gap-3 px-4 pt-5 sm:px-6">
        <LogoMark title="" className="mt-0.5 h-6" />
        <div className="min-w-0">
          <h2 ref={title} tabIndex={-1} id="rebuild-title" className="scroll-mt-24 text-lg font-bold leading-tight tracking-[-0.015em] text-ink outline-none">
            {reviewing ? `Your new CV${rebuild!.label ? ` for ${rebuild!.label}` : ''}` : choosing ? 'You uploaded a newer CV' : 'Rebuild it with Rive AI'}
          </h2>
          <p className="mt-1 text-[14px] leading-relaxed text-ink-3">
            {reviewing ? 'Read it through. Nothing changes until you use it.'
              : choosing ? 'The CV Builder still holds the one from before. Which one do you want to work with?'
              : nothing ? 'Upload the CV you have. Rive AI fills in the builder, then makes the wording stronger.'
              : 'Clearer sentences, the strongest points first, and the words the job uses. Your facts stay as they are.'}
          </p>
        </div>
      </div>
      <div className="p-4 sm:p-6">
        {busy ? <Working steps={['Rewriting your CV']} hint="This takes about 10 seconds." className="py-6" />
          : rebuild && reviewing ? (
            <Review cv={cv} rebuild={rebuild} onUse={use} onDrop={() => { remember({ rebuild: null }); toTitle(); }} />
          ) : choosing ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button size="lg" onClick={() => take(profile!)}>Use the new one</Button>
              <Button size="lg" variant="ghost" onClick={() => { remember({ ...mine(cv), uploadIsNewer: false }); toTitle(); }}>Keep the one in the builder</Button>
            </div>
          ) : nothing || uploading ? (
            <>
              {nothing && profile && <Button size="lg" variant="secondary" className="mb-4 w-full sm:w-auto" onClick={() => take(profile)}>Use the CV I already uploaded</Button>}
              <CvUpload onRead={take} />
              {uploading && <Button variant="ghost" className="mt-2 w-full sm:w-auto" onClick={() => setUploading(false)}>Keep the CV I have</Button>}
            </>
          ) : (
            <>
              <Problem problem={problem} onRetry={start} className="mb-5" />
              {rebuild?.used && (
                <div className="mb-5 rounded-md bg-success-soft px-4 py-3 text-sm text-success-ink" role="status">
                  <p className="font-semibold">Your new CV is in the builder. Check it, then download it.</p>
                  <Button variant="secondary" size="sm" className="mt-2.5 max-sm:h-11" onClick={() => swap(rebuild.before, {})}>
                    <Undo2 className="h-4 w-4" aria-hidden="true" /> Go back to the old one
                  </Button>
                </div>
              )}
              {replaced && !rebuild && (
                <div className="mb-5 rounded-md bg-surface-2 px-4 py-3 text-sm text-ink-2" role="status">
                  <p className="font-semibold">The CV in the builder has changed. The one from before is still here.</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" className="max-sm:h-11" onClick={() => swap(replaced, mine(replaced))}><ArrowLeftRight className="h-4 w-4" aria-hidden="true" /> Swap back</Button>
                    <Button variant="ghost" size="sm" className="max-sm:h-11" onClick={() => { remember({ replaced: null }); toTitle(); }}>I don’t need it</Button>
                  </div>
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

function Review({ cv, rebuild: { before, result }, onUse, onDrop }: { cv: CvDraft; rebuild: { before: CvDraft; result: RiveRebuild }; onUse: () => void; onDrop: () => void }) {
  // What was written in the builder in the meantime is in there too.
  const after = applyRebuild(cv, result, before);
  const parts = [
    { title: 'Headline', old: cv.headline, now: after.headline },
    { title: 'Summary', old: cv.summary, now: after.summary },
    ...(after.experience ?? []).map((e, i) => ({ title: [e.title, e.company].filter(Boolean).join(', '), old: cv.experience?.[i]?.desc, now: e.desc })),
    { title: 'Skills', old: cv.skills, now: after.skills },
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
