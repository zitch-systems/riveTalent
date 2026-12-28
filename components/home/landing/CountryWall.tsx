'use client';
import Link from 'next/link';
import { PlacePhoto } from '@/components/jobs/PlaceClock';
import { cityScene, findCity } from './cities';
import { cityTime } from './time-fit';
import { useMinute } from './useMinute';

// A wall of windows, one city in each, by day or by night as it is there now.
// Every window opens an existing /jobs/country page.
const WINDOWS = [
  { name: 'Nigeria',      city: 'lagos' },
  { name: 'UK',           city: 'london' },
  { name: 'USA',          city: 'new-york' },
  { name: 'Kenya',        city: 'nairobi' },
  { name: 'Germany',      city: 'berlin' },
  { name: 'Canada',       city: 'toronto' },
  { name: 'South Africa', city: 'cape-town' },
  { name: 'India',        city: 'mumbai' },
  { name: 'Ghana',        city: 'accra' },
  { name: 'Brazil',       city: 'sao-paulo' },
  { name: 'Egypt',        city: 'cairo' },
  { name: 'Philippines',  city: 'manila' },
];

export function CountryWall({ renderedAt }: { renderedAt: number }) {
  const minute = useMinute();
  return (
    <ul className="mt-6 grid grid-cols-3 gap-2 sm:mt-10 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
      {WINDOWS.map(({ name, city: slug }) => {
        const city = findCity(slug);
        const now = minute ? cityTime(city.timeZone, new Date(minute)) : null;
        return (
          <li key={slug}>
            <Link
              href={city.jobs.href}
              prefetch={false}
              className="group relative block aspect-[4/5] overflow-hidden rounded-md"
            >
              <PlacePhoto
                photo={cityScene(city)}
                timeZone={city.timeZone}
                renderedAt={renderedAt}
                sizes="(min-width: 1200px) 180px, (min-width: 1024px) 16vw, (min-width: 640px) 24vw, 31vw"
                className="transition-transform duration-700 ease-out group-hover:scale-[1.05] motion-reduce:transition-none"
              />
              <span className="absolute inset-x-0 bottom-0 bg-shade-tile p-2.5 pt-12 text-white sm:p-3.5 sm:pt-12">
                <span className="block text-sm font-bold leading-tight sm:text-md">{name}</span>
                <span className="tabular mt-0.5 block text-xs leading-tight text-white/85 sm:text-[13px]">
                  {now ? <>{now.time} {now.period}<span className="hidden sm:inline"> in {city.name}</span></> : '\u00a0'}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
