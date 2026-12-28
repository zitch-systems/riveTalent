// Every job listing page opens on a photo. A slug added to the SEO lists
// without one would fall back to a plain header, so this lists what is missing.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { slicePhoto, type SliceKind } from '@/components/jobs/slice-photos';
import { cityTime } from '@/components/home/landing/time-fit';
import { CATEGORIES, COUNTRIES, REGIONS, SKILLS, TIMEZONES } from '@/lib/seo-slices';
import { CITIES, INDUSTRIES } from '@/lib/seo-extra';

const LISTS: [SliceKind, readonly { slug: string }[]][] = [
  ['country', COUNTRIES], ['city', CITIES], ['timezone', TIMEZONES], ['region', REGIONS],
  ['category', CATEGORIES], ['skill', SKILLS], ['industry', INDUSTRIES],
];

describe('photos for the job listing pages', () => {
  it.each(LISTS)('covers every %s page with a file that exists', (kind, list) => {
    const missing = list.filter(({ slug }) => {
      const photo = slicePhoto(kind, slug);
      return !photo || !photo.tint || !existsSync(join(process.cwd(), 'public', photo.src));
    });
    expect(missing.map(m => m.slug)).toEqual([]);
  });

  it('shows a clock only for zones the runtime knows', () => {
    const clocks = LISTS.flatMap(([kind, list]) => list.map(({ slug }) => slicePhoto(kind, slug)?.clock)).filter(c => !!c);
    expect(clocks.length).toBeGreaterThan(40);
    for (const clock of clocks) expect(cityTime(clock.timeZone, new Date('2026-12-28T12:00:00Z')).time).toMatch(/^\d{1,2}:\d{2}$/);
  });

  it('reads the time in the named place', () => {
    const at = new Date('2026-12-28T12:00:00Z');
    expect(cityTime(slicePhoto('country', 'kenya')!.clock!.timeZone, at)).toMatchObject({ time: '3:00', period: 'pm' });
    expect(cityTime(slicePhoto('city', 'accra')!.clock!.timeZone, at)).toMatchObject({ time: '12:00', period: 'pm' });
    expect(cityTime(slicePhoto('timezone', 'pst')!.clock!.timeZone, at)).toMatchObject({ time: '4:00', period: 'am' });
  });
});
