'use client';
// components/rive/MatchList.tsx — the jobs Rive AI found, best first. The first
// one is open; the others open with a tap.
import Link from 'next/link';
import { ChevronDown, CircleDashed, CircleCheck, FileText, GraduationCap, MapPin, PenLine, Video } from 'lucide-react';
import { MatchRing } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { coursesFor } from '@/lib/courses';
import type { RiveMatch, RiveProfile } from '@/lib/rive/types';
import { formatRelativeDate, formatSalary } from '@/lib/utils';
import { Points } from './parts';

const fit = (score: number) => score >= 75 ? 'Strong fit' : score >= 60 ? 'Good fit' : 'Possible fit';
const TYPES: Record<string, string> = { 'full-time': 'Full time', 'part-time': 'Part time', contract: 'Contract', freelance: 'Freelance', internship: 'Internship' };

/** The three tools, set to one job. */
const NEXT = [
  { href: '/cv', label: 'Rebuild CV', icon: FileText },
  { href: '/cover-letters', label: 'Write letter', icon: PenLine },
  { href: '/interview', label: 'Practise', icon: Video },
];

/** What the person can do already, so that no course teaches it. */
export const knownSkills = ({ headline, roles, skills }: RiveProfile) => [headline, ...roles, ...skills];

export function MatchList({ matches, profile }: { matches: RiveMatch[]; profile: RiveProfile }) {
  const known = knownSkills(profile);
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      {matches.map((match, i) => <li key={match.id}><Match match={match} open={i === 0} known={known} /></li>)}
    </ul>
  );
}

function Match({ match, open, known }: { match: RiveMatch; open: boolean; known: string[] }) {
  const courses = coursesFor(match.gaps, 2, known);
  const pay = match.salaryMin || match.salaryMax ? formatSalary(match.salaryMin ?? undefined, match.salaryMax ?? undefined, match.currency) : '';
  return (
    <details open={open} className="group">
      <summary className="flex cursor-pointer list-none items-center gap-3.5 px-4 py-4 transition-colors hover:bg-surface-2 sm:px-6 [&::-webkit-details-marker]:hidden">
        <MatchRing value={match.score} size={52} label="fit" className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[15px] font-bold leading-snug tracking-[-0.01em] text-ink">{match.title}</span>
          <span className="mt-1 block text-[13px] leading-snug text-ink-3">
            {fit(match.score)}{!match.companyHidden && match.company && `, ${match.company}`}
          </span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-ink-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <div className="px-4 pb-5 sm:px-6 sm:pl-[92px]">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-3">
          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{match.location}</span>
          {TYPES[match.type] && <span>{TYPES[match.type]}</span>}
          {pay && <span>{pay}</span>}
          <span>Posted {formatRelativeDate(match.posted)}</span>
        </p>
        {!match.locationStated && <p className="mt-2 text-[13px] text-warning-ink">The ad doesn’t say which countries it hires from. Check before you apply.</p>}

        <h4 className="mt-4 text-sm font-bold text-ink">Why it fits</h4>
        <Points className="mt-1.5" icon={<CircleCheck className="text-success" />} items={match.why} />
        {match.gaps.length > 0 && (
          <>
            <h4 className="mt-4 text-sm font-bold text-ink">Not in your CV yet</h4>
            <Points className="mt-1.5" icon={<CircleDashed className="text-warning" />} items={match.gaps} />
          </>
        )}
        {courses.length > 0 && (
          <ul className="mt-3 space-y-1">
            {courses.map(course => (
              <li key={course.id}>
                <a href={course.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary-ink underline-offset-4 hover:underline">
                  <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Free course: {course.title} <span className="sr-only">(opens {course.provider} in a new tab)</span></span>
                </a>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2 sm:flex">
          <Link href={`/jobs/${match.id}`} className={buttonVariants({})}>View job</Link>
          {NEXT.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={`${href}?job=${match.id}`} className={buttonVariants({ variant: 'secondary' })}>
              <Icon className="h-4 w-4" aria-hidden="true" /> {label}
            </Link>
          ))}
        </div>
      </div>
    </details>
  );
}
