'use client';
// components/rive/JobPicker.tsx — which job a tool should work towards: a
// match, a saved job, the one the member came from (?job=), or an ad they paste.
import { useEffect, useState } from 'react';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { useJobsStore } from '@/lib/store';
import type { JobChoice } from '@/lib/rive/client';
import { useRive } from '@/lib/rive/store';
import { MIN_JOB_TEXT } from '@/lib/rive/types';
import type { Job } from '@/lib/types';

const NONE: JobChoice = { from: 'none' };
const EMPTY_AD: JobChoice = { from: 'text', title: '', company: '', description: '' };

/** The job in the address, for links such as /cv?job=<id>. Browser only. */
function fromAddress(): JobChoice {
  const id = new URLSearchParams(window.location.search).get('job') ?? '';
  return /^[0-9a-f-]{36}$/i.test(id) ? { from: 'site', id, title: '' } : NONE;
}
export const useJobChoice = () => useState<JobChoice>(fromAddress);

export function JobPicker({ id, ownerId, value, onChange, none, label = 'Which job is it for?' }: {
  id: string; ownerId: string; value: JobChoice; onChange: (choice: JobChoice) => void;
  /** The first option. A job is needed when it only says to pick one. */
  none: string; label?: string;
}) {
  const [{ matches }] = useRive(ownerId);
  const savedIds = useJobsStore(s => s.savedJobIds);
  const [others, setOthers] = useState<{ id: string; title: string }[]>([]);
  const [asked] = useState(() => (value.from === 'site' && !matches?.some(m => m.id === value.id) ? [value.id] : []));
  const wanted = [...new Set([...asked, ...savedIds])].filter(x => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 10).join(',');

  useEffect(() => {
    if (!wanted) return;
    const stop = new AbortController();
    fetch(`/api/jobs?ids=${wanted}`, { signal: stop.signal })
      .then(r => r.ok ? r.json() : { jobs: [] })
      .then(({ jobs = [] }: { jobs?: Job[] }) => setOthers(jobs.map(job => ({ id: job.id, title: job.title }))))
      .catch(() => {});
    return () => stop.abort();
  }, [wanted]);

  const best = matches ?? [];
  const rest = others.filter(job => !best.some(m => m.id === job.id));
  const known = [...best, ...rest];
  const chosen = value.from === 'site' ? value.id : value.from;
  const pick = (choice: string) => onChange(
    choice === 'none' ? NONE : choice === 'text' ? EMPTY_AD : { from: 'site', id: choice, title: known.find(job => job.id === choice)?.title ?? '' },
  );
  const edit = (change: object) => onChange({ ...value, ...change } as JobChoice);
  const missing = value.from === 'text' ? MIN_JOB_TEXT - value.description.trim().length : 0;

  return (
    <div className="space-y-4">
      <Field id={id} label={label}>
        <Select id={id} value={chosen} onChange={e => pick(e.target.value)}>
          <option value="none">{none}</option>
          <option value="text">Paste a job ad</option>
          {best.length > 0 && <optgroup label="Your matches">{best.map(job => <option key={job.id} value={job.id}>{job.title}</option>)}</optgroup>}
          {(rest.length > 0 || (value.from === 'site' && !known.some(job => job.id === value.id))) && (
            <optgroup label="Saved and viewed">
              {rest.map(job => <option key={job.id} value={job.id}>{job.title}</option>)}
              {value.from === 'site' && !known.some(job => job.id === value.id) && <option value={value.id}>{value.title || 'The job you were looking at'}</option>}
            </optgroup>
          )}
        </Select>
      </Field>
      {value.from === 'text' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={`${id}-title`} label="Job title"><Input id={`${id}-title`} value={value.title} maxLength={140} onChange={e => edit({ title: e.target.value })} /></Field>
            <Field id={`${id}-company`} label="Company" optional><Input id={`${id}-company`} value={value.company} maxLength={140} onChange={e => edit({ company: e.target.value })} /></Field>
          </div>
          <Field id={`${id}-ad`} label="Job description" hint={missing > 0 ? `Paste the ad, at least ${missing} more characters.` : 'The more of the ad you paste, the better it fits.'}>
            <Textarea id={`${id}-ad`} value={value.description} maxLength={8000} onChange={e => edit({ description: e.target.value })} aria-describedby={`${id}-ad-hint`} className="min-h-[150px]" />
          </Field>
        </>
      )}
    </div>
  );
}

/** What to call the chosen job on the page. */
export function useJobLabel(choice: JobChoice, ownerId: string): string {
  const [{ matches }] = useRive(ownerId);
  return choice.from === 'text' ? choice.title.trim() : choice.from === 'site' ? choice.title || matches?.find(m => m.id === choice.id)?.title || '' : '';
}
