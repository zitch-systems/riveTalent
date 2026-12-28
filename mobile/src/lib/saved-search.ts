// src/lib/saved-search.ts — pure helpers for saved job searches (the Jobs tab
// lets you save the current query + filters and re-apply them). Kept free of
// React/Supabase so it's unit-tested directly.
import { WORKPLACE_OPTIONS } from './filters';

export interface SearchCriteria {
  query: string;
  category: string; // 'All' or a category
  type: string; // JobType
  level: string; // ExperienceLevel
  sort: string; // SortBy
  // Optional: searches stored before these were saved don't have them.
  workplace?: string; // WorkplaceFilter
  location?: string;
  date?: string; // a DATE_OPTIONS label
}

export interface SavedSearch extends SearchCriteria {
  id: string;
  createdAt: string;
}

/** The optional fields, with "no filter" filled in where one is missing. */
export function extraFilters(s: SearchCriteria): { workplace: string; location: string; date: string } {
  return { workplace: s.workplace || 'all', location: (s.location ?? '').trim(), date: s.date || 'Any time' };
}

/** A search with no query and no active filters isn't worth saving. */
export function isEmptySearch(s: SearchCriteria): boolean {
  const { workplace, location, date } = extraFilters(s);
  return (
    s.query.trim() === '' && (s.category === 'All' || s.category === '') && s.type === 'Any' && s.level === 'Any' &&
    workplace === 'all' && location === '' && date === 'Any time'
  );
}

/** A short human label, e.g. `"react" · Engineering · Senior` or `All jobs`. */
export function searchLabel(s: SearchCriteria): string {
  const parts: string[] = [];
  const q = s.query.trim();
  if (q) parts.push(`"${q}"`);
  if (s.category && s.category !== 'All') parts.push(s.category);
  if (s.type && s.type !== 'Any') parts.push(s.type);
  if (s.level && s.level !== 'Any') parts.push(s.level);
  const { workplace, location, date } = extraFilters(s);
  if (workplace !== 'all') parts.push(WORKPLACE_OPTIONS.find((o) => o.value === workplace)?.label ?? workplace);
  if (location) parts.push(location);
  if (date !== 'Any time') parts.push(date);
  return parts.length ? parts.join(' · ') : 'All jobs';
}

/** Two criteria are the same search (used to dedupe + detect "already saved"). */
export function sameCriteria(a: SearchCriteria, b: SearchCriteria): boolean {
  const x = extraFilters(a);
  const y = extraFilters(b);
  return (
    x.workplace === y.workplace &&
    x.location.toLowerCase() === y.location.toLowerCase() &&
    x.date === y.date &&
    a.query.trim().toLowerCase() === b.query.trim().toLowerCase() &&
    a.category === b.category &&
    a.type === b.type &&
    a.level === b.level &&
    a.sort === b.sort
  );
}
