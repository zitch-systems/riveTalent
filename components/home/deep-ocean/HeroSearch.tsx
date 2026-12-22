import Link from 'next/link';
import { MapPin, Search, ChevronDown } from 'lucide-react';
import { COUNTRIES, COUNTRY_GROUPS } from '@/lib/jobs/countries';

const shortcuts = [
  ['Entry level', 'level=entry'],
  ['Part-time', 'type=part-time'],
  ['Worldwide', 'country=worldwide'],
];

// A GET form works before hydration and makes every search shareable.
export function HeroSearch() {
  return (
    <>
      <form className="discover-search" role="search" action="/jobs" method="get">
        <label>
          <Search size={21} aria-hidden />
          <input name="q" aria-label="Search jobs" type="search" placeholder="Job title or skill" maxLength={200} />
        </label>
        <label>
          <MapPin size={20} aria-hidden />
          <select aria-label="Hiring location" name="country" defaultValue="">
            <option value="">Any location</option>
            {COUNTRY_GROUPS.map(group => (
              <optgroup key={group} label={group}>
                {COUNTRIES.filter(c => c.group === group).map(c => (
                  <option key={c.value} value={c.value}>{c.label.replace(/^\S+\s/, '')}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden />
        </label>
        <button type="submit">Search jobs</button>
      </form>
      <nav className="shortcuts" aria-label="Quick searches">
        {shortcuts.map(([label, params]) => (
          <Link key={label} href={'/jobs?' + params} prefetch={false}>{label}</Link>
        ))}
      </nav>
    </>
  );
}
