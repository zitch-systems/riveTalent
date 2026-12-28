'use client';
// The hero's signature: the logo's two linked rings as windows on two cities,
// the one you live in and the one the team works in, each in the light it has
// there now. The more of a 9-to-5 the two share, the deeper the rings link.
// Everything is worked out in the browser from Intl; the visitor's time zone is
// only used to pick the first city and is never sent anywhere. Styles:
// .rt-rings in app/globals.css.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { PlacePhoto } from '@/components/jobs/PlaceClock';
import { cn } from '@/lib/utils';
import { CITIES, DEFAULT_HERE, DEFAULT_THERE, REGIONS, cityForTimeZone, findCity, ringScene, type City } from './cities';
import { RingPeople } from './RingPeople';
import { cityTime, hoursLabel, lightNow, ringDistance, timeFit } from './time-fit';
import { useMinute } from './useMinute';

const noStore = () => () => {};
const visitorZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
const unknownZone = () => '';

export function TimeRings({ renderedAt, className }: {
  /** When the server rendered the page, so the first client render matches it. */
  renderedAt: number;
  className?: string;
}) {
  const minute = useMinute();
  const zone = useSyncExternalStore(noStore, visitorZone, unknownZone);
  const [pickedHere, setHere] = useState<string | null>(null);
  const [pickedThere, setThere] = useState<string | null>(null);

  const here = findCity(pickedHere ?? cityForTimeZone(zone)?.slug ?? DEFAULT_HERE);
  // Someone already in London gets Berlin as the first suggestion instead.
  const there = findCity(pickedThere ?? (here.slug === DEFAULT_THERE ? 'berlin' : DEFAULT_THERE));

  const at = new Date(minute || renderedAt);
  const fit = timeFit(here.timeZone, there.timeZone, at);
  const hereNow = cityTime(here.timeZone, at);
  const thereNow = cityTime(there.timeZone, at);
  const hours = hoursLabel(fit.shared);

  return (
    <div className={className}>
      <div className="rt-rings" style={{ '--d': ringDistance(fit.shared) } as CSSProperties}>
        <div aria-hidden="true">
          {minute > 0 && <RingPeople here={here} there={there} />}
          <Window side="right" city={there} night={thereNow.night} renderedAt={renderedAt} />
          <Window side="left" city={here} night={hereNow.night} renderedAt={renderedAt}>
            <div className="rt-lens" />
          </Window>
          {/* As in the logo: the left ring passes over at the top crossing
              and under at the bottom one. */}
          <span className="rt-ring rt-left" />
          <span className="rt-ring rt-right" />
          <span className="rt-ring rt-left rt-over" />

          <Clock side="left" now={hereNow} timeZone={here.timeZone} ready={minute > 0} />
          <Clock side="right" now={thereNow} timeZone={there.timeZone} ready={minute > 0} />
          {/* Only in the server HTML: React never runs a script it adds itself. */}
          {minute === 0 && <script dangerouslySetInnerHTML={{ __html: EARLY_CLOCKS }} />}
          <div className="rt-lens-label">
            <b className="tabular">{hours}h</b>
            <span>shared</span>
          </div>
        </div>

        <CityTag side="left" label="Live in" value={here} onChange={setHere} />
        <CityTag side="right" label="Team in" value={there} onChange={setThere} />
      </div>

      <div className="mt-7 text-center sm:mt-9">
        <p aria-live="polite" className="mx-auto max-w-[34ch] text-[15px] font-medium leading-snug text-ink-2 sm:max-w-none sm:text-base">
          {here.slug === there.slug
            ? `Your team would work the same hours as you.`
            : fit.sameHours
              ? `${there.name} and ${here.name} keep the same hours.`
              : `9 to 5 in ${there.name} is ${fit.from} to ${fit.to} in ${here.name}.`}
        </p>
        <Link
          href={there.jobs.href}
          className="mt-1 inline-flex min-h-[44px] items-center text-[15px] font-semibold text-primary-ink underline decoration-primary/30 decoration-2 underline-offset-[5px] transition-colors hover:decoration-primary sm:min-h-0 sm:py-1.5"
        >
          Browse jobs listed for {there.jobs.place}
        </Link>
      </div>
    </div>
  );
}

function Window({ side, city, night, renderedAt, children }: { side: 'left' | 'right'; city: City; night: number; renderedAt: number; children?: React.ReactNode }) {
  const photo = ringScene(city);
  // Solid from the start, or the people behind would show while a photo fades in.
  const { tint } = (lightNow(night, !!photo.night).afterDark && photo.night) || photo;
  return (
    <div className={cn('rt-window', side === 'left' ? 'rt-left' : 'rt-right')} style={{ backgroundColor: tint }}>
      <PlacePhoto
        photo={photo}
        timeZone={city.timeZone}
        renderedAt={renderedAt}
        loading="eager"
        fetchPriority="high"
        sizes="(min-width: 1024px) 352px, (min-width: 768px) 304px, 54vw"
        // The first photos are in the server HTML: show their base colour at
        // once. A city chosen later fades in over the one before.
        className={city.slug === DEFAULT_HERE || city.slug === DEFAULT_THERE ? undefined : 'animate-fade-in'}
      />
      {/* What keeps the white clock readable: blue sky by day, shadow by night. */}
      <div className="rt-sky" style={{ '--sky': city.sky } as CSSProperties} />
      <div className={cn('rt-shade', side === 'left' ? 'rt-shade-left' : 'rt-shade-right')} />
      {children}
    </div>
  );
}

// Sets both clocks the moment their HTML is parsed. React takes over once the
// page's code has loaded, which on a slow phone is seconds later.
const EARLY_CLOCKS = `for (const c of document.querySelectorAll('.rt-clock')) {
  const part = {};
  for (const p of new Intl.DateTimeFormat('en-US', { timeZone: c.dataset.zone, hour: 'numeric', minute: '2-digit' }).formatToParts(new Date())) part[p.type] = p.value;
  const time = part.hour + ':' + part.minute;
  c.firstElementChild.textContent = time;
  c.lastElementChild.textContent = part.dayPeriod.toLowerCase();
  c.classList.toggle('rt-clock-wide', time.length > 4);
  c.classList.replace('opacity-0', 'opacity-100');
}`;

function Clock({ side, now, timeZone, ready }: {
  side: 'left' | 'right';
  now: { time: string; period: string };
  timeZone: string;
  ready: boolean;
}) {
  return (
    <div
      className={cn('rt-clock', side === 'right' && 'rt-clock-right', now.time.length > 4 && 'rt-clock-wide', ready ? 'opacity-100' : 'opacity-0')}
      data-zone={timeZone}
      suppressHydrationWarning
    >
      <b className="tabular" suppressHydrationWarning>{now.time}</b>
      <span suppressHydrationWarning>{now.period}</span>
    </div>
  );
}

function CityTag({ side, label, value, onChange }: { side: 'left' | 'right'; label: string; value: City; onChange: (slug: string) => void }) {
  const select = useRef<HTMLSelectElement>(null);
  // A city picked before the page's code arrived, or kept by the browser on the
  // way back to this page: React has not heard of it yet.
  useEffect(() => {
    const picked = select.current?.value;
    if (picked && picked !== value.slug) onChange(picked);
  }, [value.slug, onChange]);
  return (
    <div className={cn('rt-tag', side === 'left' ? 'rt-tag-left' : 'rt-tag-right')}>
      <span aria-hidden="true">
        <span className="block text-xs font-medium leading-tight text-ink-3">{label}</span>
        <span className="block text-sm font-bold leading-tight tracking-[-0.01em] text-ink min-[360px]:text-[15px] lg:text-base">{value.name}</span>
      </span>
      <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-4" />
      {/* The native picker covers the tag, so phones open their own wheel. */}
      <select
        ref={select}
        aria-label={label}
        value={value.slug}
        onChange={e => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none border-0 text-[16px] opacity-0"
      >
        {REGIONS.map(region => (
          <optgroup key={region} label={region}>
            {CITIES.filter(c => c.region === region).map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
