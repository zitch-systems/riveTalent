// The two open jobs behind "Remote doesn't always mean anywhere": one that
// names the countries it hires in and one that only says "Remote". Always real
// jobs. Without a fitting pair the section shows no cards at all.
import { payLabel, type LandingJob } from '@/components/home/deep-ocean/helpers';

export interface RemotePair { named: LandingJob; bare: LandingJob }

const COUNTRIES = (() => {
  const names = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const found = letters.flatMap(a => letters.map(b => names.of(a + b)?.toLowerCase()));
  return new Set([...found.filter((name): name is string => !!name), 'us', 'usa', 'uk', 'uae']);
})();
// Regions the list of names holds next to the countries.
for (const name of ['world', 'european union', 'eurozone', 'united nations', 'unknown region']) COUNTRIES.delete(name);

/** The countries a location names, or none when any part of it is something else. */
export function namedCountries(location: string): string[] {
  const parts = location.split(/[,;|/()]|\s[-–—]\s/).map(part => part.replace(/\bremote\b/gi, '').trim()).filter(Boolean);
  return parts.every(part => COUNTRIES.has(part.toLowerCase())) ? [...new Set(parts)] : [];
}

/** A short title without a place, language or gender note tacked on. */
const plainTitle = (job: LandingJob) => job.title.length <= 60 && /^[a-z][a-z0-9 &/+.]*$/i.test(job.title);

/** `shown` holds the jobs already on the page. */
export function pickRemotePair(jobs: LandingJob[], bareJobs: LandingJob[], shown: string[] = []): RemotePair | null {
  const fits = (job: LandingJob) => plainTitle(job) && !shown.includes(job.id);
  const score = (job: LandingJob) => (payLabel(job) ? 10 : 0) + Math.min(namedCountries(job.location).length, 3);
  const [named] = jobs.filter(job => fits(job) && namedCountries(job.location).length > 0).sort((a, b) => score(b) - score(a));
  const bare = bareJobs.find(job => fits(job) && /^remote$/i.test(job.location.trim()));
  return named && bare ? { named, bare } : null;
}
