'use client';
// Live parts of a place's photo: the local time, and the picture in the light
// it has there now. The time waits for the browser, so the server HTML never
// carries a stale one.
import Image, { type ImageProps } from 'next/image';
import type { PlaceScene } from '@/components/home/landing/cities';
import { cityTime, lightNow } from '@/components/home/landing/time-fit';
import { useMinute } from '@/components/home/landing/useMinute';
import { cn } from '@/lib/utils';

export function PlaceTime({ timeZone, place }: { timeZone: string; place?: string }) {
  const minute = useMinute();
  // A non-breaking space holds the line until the time is known.
  if (!minute) return <>{'\u00a0'}</>;
  const now = cityTime(timeZone, new Date(minute));
  return <>{now.time} {now.period}{place && ` in ${place}`}</>;
}

/**
 * Fills its box with a place as it looks now: the day photo, the day photo at
 * dusk, or the night photo. The server picks one from the time it rendered the
 * page, so a phone rarely fetches a photo only to replace it.
 */
export function PlacePhoto({ photo, timeZone, renderedAt, className, ...image }: {
  photo: PlaceScene & { position?: string };
  /** Without one the photo keeps its own light. */
  timeZone?: string;
  renderedAt: number;
  className?: string;
} & Pick<ImageProps, 'sizes' | 'loading' | 'fetchPriority'>) {
  const minute = useMinute();
  const night = timeZone ? cityTime(timeZone, new Date(minute || renderedAt)).night : 0;
  const { afterDark, dusk } = lightNow(night, !!photo.night);
  const shown = afterDark && photo.night ? photo.night : photo;
  return (
    <>
      <Image
        key={shown.src}
        src={shown.src}
        alt=""
        fill
        {...image}
        data-light={afterDark ? 'night' : 'day'}
        style={{ backgroundColor: shown.tint }}
        className={cn('object-cover', !afterDark && photo.position, className)}
      />
      {timeZone && <span aria-hidden="true" className="rt-night" style={{ opacity: dusk }} />}
    </>
  );
}

/** Dusk over a photo that is already on the page. */
export function NightShade({ timeZone, className }: { timeZone: string; className?: string }) {
  const minute = useMinute();
  const night = minute ? cityTime(timeZone, new Date(minute)).night : 0;
  return <span aria-hidden="true" className={cn('rt-night', className)} style={{ opacity: night * 0.72 }} />;
}
