'use client';
// Field chips, search and certificate switch over the course list. The chosen
// field lives in the URL (?field= or #field), read without useSearchParams so
// the full list is still in the static HTML.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Award, ExternalLink, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/primitives';
import { COURSES, coursesFor, FIELDS, hasFreeAward, isFieldId, type Course, type FieldId } from '@/lib/courses';
import { LogoMark } from '@/components/brand/Logo';
import { knownSkills } from '@/components/rive/MatchList';
import { useRive } from '@/lib/rive/store';
import { useAuthStore } from '@/lib/store';
import { cn } from '@/lib/utils';

const FIELD_EVENT = 'courses:field';
const EVENTS = ['hashchange', 'popstate', FIELD_EVENT];

function subscribe(onChange: () => void) {
  EVENTS.forEach(e => window.addEventListener(e, onChange));
  return () => EVENTS.forEach(e => window.removeEventListener(e, onChange));
}

function readField(): FieldId | '' {
  const hash = window.location.hash.slice(1);
  if (isFieldId(hash)) return hash;
  const query = new URLSearchParams(window.location.search).get('field') ?? '';
  return isFieldId(query) ? query : '';
}

function writeField(field: FieldId | '') {
  const url = new URL(window.location.href);
  if (field) url.searchParams.set('field', field);
  else url.searchParams.delete('field');
  url.hash = '';
  window.history.replaceState(null, '', url);
  window.dispatchEvent(new Event(FIELD_EVENT));
}

const LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', all: '' };

function awardLabel(c: Course) {
  if (c.certificate === 'badge') return 'Free badge';
  if (c.certificate !== 'free') return '';
  return c.provider.startsWith('OpenLearn') ? 'Free statement of participation' : 'Free certificate';
}

function hoursLabel(hours?: number) {
  if (!hours) return '';
  const n = Math.max(1, Math.round(hours));
  return `About ${n} ${n === 1 ? 'hour' : 'hours'}`;
}

function CourseRow({ course }: { course: Course }) {
  const award = awardLabel(course);
  const facts = [LEVELS[course.level], hoursLabel(course.hours)].filter(Boolean);
  return (
    <li className="group relative min-h-11 py-4 sm:py-5">
      <h3 className="text-pretty text-md font-bold leading-snug tracking-[-0.015em] text-ink">
        {/* The ::after stretches the link over the whole row. */}
        <a
          href={course.url}
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors after:absolute after:inset-0 after:rounded-sm group-hover:text-primary-ink focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary"
        >
          {course.title}
          <ExternalLink className="ml-1.5 inline h-4 w-4 align-[-2px] text-ink-4" aria-hidden="true" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </h3>
      <p className="mt-0.5 text-[13px] text-ink-4">{course.provider}</p>
      <p className="mt-1.5 max-w-[62ch] text-base leading-relaxed text-ink-3">{course.teaches}</p>
      {(facts.length > 0 || award) && (
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-4">
          {facts.map(fact => <span key={fact}>{fact}</span>)}
          {award && (
            <span className="inline-flex items-center gap-1 font-semibold text-ink-3">
              <Award className="h-4 w-4" aria-hidden="true" />
              {award}
            </span>
          )}
        </p>
      )}
    </li>
  );
}

/** Courses for what a member's matched jobs ask for and their CV doesn't show. */
function useYourCourses(): Course[] {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const id = useAuthStore(s => s.user?.id);
  const [{ profile, matches }] = useRive(id ?? '');
  if (!mounted || !id || !profile || !matches) return [];
  return coursesFor(matches.flatMap(m => m.gaps), 3, knownSkills(profile));
}

export function CourseList() {
  const field = useSyncExternalStore(subscribe, readField, () => '' as const);
  const [query, setQuery] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);
  const chips = useRef<HTMLDivElement>(null);

  // A field linked from elsewhere may sit off screen in the swipeable row.
  useEffect(() => {
    const row = chips.current;
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && chip) row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
  }, [field]);

  const picks = useYourCourses();

  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = COURSES.filter(c => {
    if (field && c.field !== field) return false;
    if (freeOnly && !hasFreeAward(c)) return false;
    const text = `${c.title} ${c.provider} ${c.teaches} ${c.skills.join(' ')}`.toLowerCase();
    return terms.every(t => text.includes(t));
  });

  function clear() {
    setQuery('');
    setFreeOnly(false);
    writeField('');
  }

  return (
    <>
      {picks.length > 0 && (
        <section aria-labelledby="courses-for-you" className="mb-9 rounded-lg border border-line bg-surface px-4 pt-5 shadow-card sm:px-6">
          <h2 id="courses-for-you" className="flex items-center gap-2.5 text-xl font-extrabold tracking-[-0.025em] text-ink">
            <LogoMark title="" className="h-5" /> For you
          </h2>
          <p className="mt-1.5 text-base leading-relaxed text-ink-3">The jobs Rive AI matched with your CV ask for these skills, and your CV doesn’t show them yet.</p>
          <ul className="mt-1 divide-y divide-line">{picks.map(c => <CourseRow key={c.id} course={c} />)}</ul>
        </section>
      )}

      <div ref={chips} role="group" aria-label="Course fields" className="relative -mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
        {[{ id: '' as const, label: 'All fields' }, ...FIELDS].map(f => (
          <button
            key={f.id}
            type="button"
            aria-pressed={field === f.id}
            onClick={() => writeField(f.id)}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              field === f.id ? 'border-primary/40 bg-primary-soft text-primary-soft-ink' : 'border-line-strong bg-surface text-ink-2 hover:border-primary/50 hover:text-primary-ink',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-6">
        <div className="sm:w-80">
          <Label htmlFor="course-search">Search courses</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-4" aria-hidden="true" />
            <Input id="course-search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Excel, SEO, Python" className="pl-9" />
          </div>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink-2">
          <input type="checkbox" checked={freeOnly} onChange={e => setFreeOnly(e.target.checked)} className="h-5 w-5 rounded border-line-control bg-surface text-primary focus-visible:ring-2 focus-visible:ring-primary" />
          Free certificate or badge
        </label>
      </div>

      <p aria-live="polite" className="tabular mt-4 text-sm text-ink-4">
        {shown.length} {shown.length === 1 ? 'course' : 'courses'} shown
      </p>

      {shown.length === 0 ? (
        <EmptyState
          headingLevel="h2"
          title="No courses match"
          description="Try another word or field."
          actions={<Button variant="secondary" onClick={clear}>Clear filters</Button>}
        />
      ) : (
        FIELDS.map(f => {
          const rows = shown.filter(c => c.field === f.id);
          if (rows.length === 0) return null;
          return (
            <section key={f.id} aria-labelledby={`field-${f.id}`} className="pt-9 sm:pt-12 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-14">
              <h2 id={`field-${f.id}`} className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">{f.label}</h2>
              <ul className="mt-2 divide-y divide-line lg:-mt-4">
                {rows.map(c => <CourseRow key={c.id} course={c} />)}
              </ul>
            </section>
          );
        })
      )}
    </>
  );
}
