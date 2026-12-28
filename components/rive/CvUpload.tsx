'use client';
// components/rive/CvUpload.tsx — hands a CV to Rive AI: a file, photos of the
// pages, or pasted text.
import { useId, useRef, useState, type DragEvent } from 'react';
import { ClipboardPaste, FileUp, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/primitives';
import { Field, Textarea } from '@/components/ui/Field';
import { askRive, RiveProblem } from '@/lib/rive/client';
import { readyToSend } from '@/lib/rive/photos';
import { MAX_CV_BYTES, MAX_CV_PHOTOS, MAX_CV_TEXT, MIN_CV_TEXT, type RiveProfile } from '@/lib/rive/types';
import { cn } from '@/lib/utils';
import { Problem, useRiveTask, Working } from './parts';

const TYPES = '.pdf,.docx,.doc,image/jpeg,image/png,image/webp';

export function CvUpload({ onRead, steps = ['Reading your CV'], className }: {
  onRead: (profile: RiveProfile) => void;
  /** What happens after the upload, when the page goes straight on. */
  steps?: string[]; className?: string;
}) {
  const id = useId();
  const picker = useRef<HTMLInputElement>(null);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState('');
  const [over, setOver] = useState(false);
  const { busy, problem, run } = useRiveTask();

  const send = (body: () => Promise<unknown>) => run(async () => {
    const { profile } = await askRive<{ profile: RiveProfile }>('read-cv', await body());
    onRead(profile);
  });
  const sendFiles = (list: FileList | null) => {
    const files = [...(list ?? [])];
    if (files.length === 0) return;
    void send(async () => {
      if (files.length > MAX_CV_PHOTOS) throw new RiveProblem(`Choose one file, or up to ${MAX_CV_PHOTOS} photos.`);
      const ready = await readyToSend(files);
      if (ready.reduce((sum, file) => sum + file.size, 0) > MAX_CV_BYTES) throw new RiveProblem('This file is too big. Use one under 4 MB, or paste the text.');
      const form = new FormData();
      ready.forEach(file => form.append('file', file, file.name));
      return form;
    });
  };
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); if (!busy) sendFiles(e.dataTransfer.files); };

  if (busy) return <Card padding="none" className={className}><Working steps={steps} hint="This takes about 10 seconds. Keep this page open." /></Card>;

  return (
    <div className={className}>
      <Problem problem={problem} className="mb-5" />
      {pasting ? (
        <>
          <Field id={`${id}-text`} label="Paste the text of your CV" hint={text.trim().length < MIN_CV_TEXT ? 'Your work, education and skills. A LinkedIn profile works too.' : `${text.trim().length.toLocaleString('en')} characters`}>
            <Textarea id={`${id}-text`} value={text} maxLength={MAX_CV_TEXT} onChange={e => setText(e.target.value)} aria-describedby={`${id}-text-hint`} className="min-h-[220px]" autoFocus />
          </Field>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button size="lg" disabled={text.trim().length < MIN_CV_TEXT} onClick={() => send(async () => ({ text: text.trim() }))}>Read my CV</Button>
            <Button size="lg" variant="ghost" onClick={() => setPasting(false)}>Use a file instead</Button>
          </div>
        </>
      ) : (
        <div
          onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
          className={cn('rounded-lg border-2 border-dashed px-5 py-7 text-center transition-colors sm:py-10', over ? 'border-primary bg-primary-soft' : 'border-line-strong bg-surface')}
        >
          <input ref={picker} type="file" accept={TYPES} multiple className="sr-only" tabIndex={-1} aria-hidden="true" onChange={e => { sendFiles(e.target.files); e.target.value = ''; }} />
          <Button size="xl" className="w-full sm:w-auto" onClick={() => picker.current?.click()}>
            <FileUp className="h-5 w-5" aria-hidden="true" /> Upload my CV
          </Button>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-3">PDF, Word, or clear photos of the pages. Up to 4 MB.</p>
          <Button variant="ghost" className="mt-1" onClick={() => setPasting(true)}>
            <ClipboardPaste className="h-4 w-4" aria-hidden="true" /> Paste the text instead
          </Button>
        </div>
      )}
      <p className="mt-4 flex gap-2.5 text-[13px] leading-relaxed text-ink-3">
        <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
        We don’t store the file. Our AI provider reads it once, and the result stays in this browser.
      </p>
    </div>
  );
}
