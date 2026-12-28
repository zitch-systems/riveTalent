'use client';
// Live parts of a place's photo: the local time, and dusk over the picture
// once it is dark there. Both wait for the browser, so the server HTML never
// carries a stale time.
import { cityTime } from '@/components/home/landing/time-fit';
import { useMinute } from '@/components/home/landing/useMinute';
import { cn } from '@/lib/utils';

export function PlaceTime({ timeZone, place }: { timeZone: string; place?: string }) {
  const minute = useMinute();
  // A non-breaking space holds the line until the time is known.
  if (!minute) return <>{'\u00a0'}</>;
  const now = cityTime(timeZone, new Date(minute));
  return <>{now.time} {now.period}{place && ` in ${place}`}</>;
}

export function NightShade({ timeZone, className }: { timeZone: string; className?: string }) {
  const minute = useMinute();
  const night = minute ? cityTime(timeZone, new Date(minute)).night : 0;
  return <span aria-hidden="true" className={cn('rt-night', className)} style={{ opacity: night * 0.72 }} />;
}
