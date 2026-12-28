'use client';
import Image from 'next/image';
import Link from 'next/link';
import { cityPhoto, findCity } from './cities';
import { cityTime } from './time-fit';
import { useMinute } from './useMinute';

// A wall of windows, one city in each, dimmed to dusk after dark there.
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

export function CountryWall() {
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
              style={{ backgroundColor: city.tint }}
            >
              <Image
                src={cityPhoto(slug)}
                alt=""
                fill
                sizes="(min-width: 1200px) 180px, (min-width: 1024px) 16vw, (min-width: 640px) 24vw, 31vw"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05] motion-reduce:transition-none"
              />
              <span aria-hidden="true" className="rt-night" style={{ opacity: (now?.night ?? 0) * 0.72 }} />
              <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#070e1c]/90 via-[#070e1c]/30 via-40% to-transparent to-70%" />
              <span className="absolute inset-x-0 bottom-0 p-2.5 text-white sm:p-3.5">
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
