'use client';
// components/rive/CvMatches.tsx — the heart of Rive AI: upload a CV and the
// matching jobs follow by themselves. Used by /rive-ai and /match.
import { useState } from 'react';
import Link from 'next/link';
import { FileText, MapPin, RotateCcw, Sparkle, Wrench } from 'lucide-react';
import { Card, EmptyState } from '@/components/ui/primitives';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { SearchArt } from '@/components/brand/Illustrations';
import { askRive } from '@/lib/rive/client';
import { useRive } from '@/lib/rive/store';
import type { RiveMatch, RiveProfile } from '@/lib/rive/types';
import { formatRelativeDate } from '@/lib/utils';
import { CvUpload } from './CvUpload';
import { MatchList } from './MatchList';
import { Points, Problem, useRiveTask, Working } from './parts';

const STEPS = ['Reading your CV', 'Comparing it with open jobs'];
const COUNTRIES = 'Nigeria,Ghana,Kenya,South Africa,Egypt,Ethiopia,Tanzania,Uganda,Rwanda,Cameroon,Senegal,Ivory Coast,Zambia,Zimbabwe,Botswana,Namibia,Malawi,Mozambique,Morocco,Tunisia,Algeria,Benin,Togo,Sierra Leone,Liberia,Gambia,Mauritius,United Kingdom,Ireland,Germany,Netherlands,France,Spain,Portugal,Poland,United States,Canada,India,Pakistan,Philippines,Brazil,Australia,United Arab Emirates'.split(',');

export function CvMatches({ ownerId, short }: {
  ownerId: string;
  /** Shows the best five and links to the rest. */
  short?: boolean;
}) {
  const [memory, remember] = useRive(ownerId);
  const [editing, setEditing] = useState<'cv' | 'country' | null>(null);
  const { busy, problem, run } = useRiveTask();
  const { profile, matches, matchedAt } = memory;

  const match = (from: RiveProfile) => run(async () => {
    const answer = await askRive<{ matches: RiveMatch[] }>('match', { profile: from });
    remember({ matches: answer.matches, matchedAt: new Date().toISOString() });
  });
  const read = (found: RiveProfile) => {
    setEditing(null);
    remember({ profile: found, matches: null, matchedAt: null });
    if (found.country) void match(found);
  };
  const moveTo = (country: string) => {
    const moved = { ...profile!, country };
    setEditing(null);
    remember({ profile: moved });
    void match(moved);
  };

  if (!profile || editing === 'cv') {
    return (
      <section aria-label="Upload your CV">
        <CvUpload onRead={read} steps={STEPS} />
        {editing && <Button variant="ghost" className="mt-2 w-full sm:w-auto" onClick={() => setEditing(null)}>Keep the CV I have</Button>}
      </section>
    );
  }
  if (busy) return <Card padding="none"><Working steps={STEPS} at={1} hint="Rive AI reads each job next to your CV. This takes about 20 seconds." /></Card>;

  const found = matches?.length === 0 ? 'No good match today' : `${matches?.length} job${matches?.length === 1 ? '' : 's'} that fit your CV`;
  const shown = short ? matches?.slice(0, 5) : matches;
  return (
    <div className="space-y-5">
      <Card as="section" padding="none" aria-label="Your CV" className="p-4 sm:px-6 sm:py-5">
        <p className="sr-only" role="status">{shown ? found : ''}</p>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-[1_1_10rem]">
            <h2 className="text-md font-bold leading-snug tracking-[-0.015em] text-ink [overflow-wrap:anywhere]">{profile.name || 'Your CV'}</h2>
            <p className="mt-0.5 text-sm text-ink-3">
              {profile.headline}{profile.years > 0 && `${profile.headline ? ', ' : ''}${profile.years} year${profile.years === 1 ? '' : 's'} of experience`}
            </p>
          </div>
          <Button variant="secondary" size="sm" className="shrink-0 max-sm:h-11" onClick={() => setEditing('cv')}><FileText className="h-4 w-4" aria-hidden="true" /> Change CV</Button>
        </div>
        {profile.country && editing !== 'country' ? (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-2">
            <MapPin className="h-4 w-4 text-ink-4" aria-hidden="true" /> Living in {profile.country}
            <button type="button" onClick={() => setEditing('country')} className="inline-flex min-h-11 items-center px-1 font-semibold text-primary-ink underline-offset-4 hover:underline">Change<span className="sr-only"> country</span></button>
          </p>
        ) : (
          <CountryForm key={profile.country} country={profile.country} onSet={moveTo} onCancel={profile.country ? () => setEditing(null) : undefined} />
        )}
      </Card>

      <Problem problem={problem} onRetry={() => match(profile)} />

      {shown && (
        <section aria-labelledby="rive-matches">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div>
              <h2 id="rive-matches" className="text-lg font-bold leading-tight tracking-[-0.015em] text-ink">{found}</h2>
              {matchedAt && <p className="mt-1 text-[13px] text-ink-3">Found {formatRelativeDate(matchedAt)}</p>}
            </div>
            <Button variant="ghost" size="sm" className="-mr-2 max-sm:h-11" onClick={() => match(profile)}><RotateCcw className="h-4 w-4" aria-hidden="true" /> Search again</Button>
          </div>
          {shown.length > 0 ? <MatchList matches={shown} profile={profile} /> : (
            <Card>
              <EmptyState
                compact art={<SearchArt spark className="h-24" />} title="Nothing we could honestly call a match"
                description="Open jobs change every day, so look again tomorrow. A fuller CV also helps: add your tools, skills and results."
                actions={<Link href="/jobs" className={buttonVariants({ variant: 'secondary' })}>Browse all jobs</Link>}
              />
            </Card>
          )}
          {short && matches!.length > 5 && <Link href="/match" className={buttonVariants({ variant: 'secondary', className: 'mt-3 w-full sm:w-auto' })}>See all {matches!.length} jobs</Link>}
          {shown.length > 0 && <p className="mt-3 text-[13px] leading-relaxed text-ink-3">The scores are Rive AI’s estimate from your CV and the job ads. The employer decides.</p>}
        </section>
      )}
      {!matches && !problem && profile.country && <Button size="lg" className="w-full sm:w-auto" onClick={() => match(profile)}>Find jobs that fit</Button>}

      {(profile.strengths.length > 0 || profile.fixes.length > 0) && (
        <Card as="section" padding="none" aria-label="What Rive AI sees in your CV" className="grid gap-6 p-4 sm:grid-cols-2 sm:p-6">
          {profile.strengths.length > 0 && (
            <div>
              <h3 className="text-md font-bold tracking-[-0.015em] text-ink">What stands out in your CV</h3>
              <Points className="mt-2.5" icon={<Sparkle className="text-success" />} items={profile.strengths} />
            </div>
          )}
          {profile.fixes.length > 0 && (
            <div>
              <h3 className="text-md font-bold tracking-[-0.015em] text-ink">What to improve first</h3>
              <Points className="mt-2.5" icon={<Wrench className="text-warning" />} items={profile.fixes} />
            </div>
          )}
          <Link href="/cv" className={buttonVariants({ variant: 'soft', className: 'sm:col-span-2 sm:justify-self-start' })}>Rebuild my CV</Link>
        </Card>
      )}
    </div>
  );
}

function CountryForm({ country, onSet, onCancel }: { country: string; onSet: (country: string) => void; onCancel?: () => void }) {
  const [value, setValue] = useState(country);
  return (
    <form className="mt-3 border-t border-line pt-4" onSubmit={e => { e.preventDefault(); if (value.trim().length > 2) onSet(value.trim()); }}>
      <Field id="rive-country" label="Which country do you live in?" hint="Many remote jobs only hire in some countries. We leave out the ones that don’t hire in yours.">
        <Input id="rive-country" list="rive-countries" value={value} onChange={e => setValue(e.target.value)} autoComplete="country-name" maxLength={60} aria-describedby="rive-country-hint" />
        <datalist id="rive-countries">{COUNTRIES.map(name => <option key={name} value={name} />)}</datalist>
      </Field>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="submit" disabled={value.trim().length <= 2} className="flex-1 sm:flex-none">Find jobs that fit</Button>
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
}
