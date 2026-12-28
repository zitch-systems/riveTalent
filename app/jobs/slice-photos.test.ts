// Every job listing page opens on a photo. A slug added to the SEO lists
// without one would fall back to a plain header, so this lists what is missing.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EARTH, jobPhoto, slicePhoto, type SliceKind } from '@/components/jobs/slice-photos';
import { SUN_AT } from '@/components/home/landing/sun';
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

  it('shows a clock only for zones the runtime knows, and knows the sun there', () => {
    const clocks = LISTS.flatMap(([kind, list]) => list.map(({ slug }) => slicePhoto(kind, slug)?.clock)).filter(c => !!c);
    expect(clocks.length).toBeGreaterThan(40);
    for (const clock of clocks) expect(cityTime(clock.timeZone, new Date('2026-12-28T12:00:00Z')).time).toMatch(/^\d{1,2}:\d{2}$/);
    expect(clocks.filter(c => !SUN_AT[c.timeZone]).map(c => c.timeZone)).toEqual([]);
  });

  it('reads the time in the named place', () => {
    const at = new Date('2026-12-28T12:00:00Z');
    expect(cityTime(slicePhoto('country', 'kenya')!.clock!.timeZone, at)).toMatchObject({ time: '3:00', period: 'pm' });
    expect(cityTime(slicePhoto('city', 'accra')!.clock!.timeZone, at)).toMatchObject({ time: '12:00', period: 'pm' });
    expect(cityTime(slicePhoto('timezone', 'pst')!.clock!.timeZone, at)).toMatchObject({ time: '4:00', period: 'am' });
  });
});

describe('photo for one job', () => {
  it.each([
    ['Lagos, Nigeria', 'cities/lagos', 'Lagos'],
    ['Lagos, Lagos State, Nigeria', 'cities/lagos', 'Lagos'],
    ['Nigeria (Remote)', 'cities/lagos', 'Nigeria'],
    ['Remote - US only', 'cities/new-york', 'New York'],
    ['New York, NY, United States', 'cities/new-york', 'New York'],
    ['San Francisco, CA', 'cities/san-francisco', 'San Francisco'],
    ['São Paulo, Brazil', 'cities/sao-paulo', 'São Paulo'],
    ['U.K.', 'cities/london', 'the UK'],
    ['Kenya (UTC+3)', 'cities/nairobi', 'Kenya'],
    ['Remote Home Office - United States', 'cities/new-york', 'New York'],
    ['Anywhere in the United States', 'cities/new-york', 'New York'],
    ['U.S. (Remote)', 'cities/new-york', 'New York'],
    ['San Francisco Bay Area, CA', 'cities/san-francisco', 'San Francisco'],
    ['London, England, United Kingdom', 'cities/london', 'London'],
    ['Canada; Canada, Ontario - Remote', 'cities/toronto', 'Toronto'],
  ])('shows the place for %s', (location, file, place) => {
    const photo = jobPhoto('design', location);
    expect(photo.src).toBe(`/images/${file}.jpg`);
    expect(photo.clock?.place).toBe(place);
    expect(existsSync(join(process.cwd(), 'public', photo.src))).toBe(true);
  });

  it.each([
    '', 'Remote', 'Unknown', 'Anywhere (UTC±4)', 'Worldwide except US', 'EMEA', 'Africa', 'Europe, Africa', 'Kenya or Ghana', 'London, Ontario', 'Lagos, Portugal',
    'New Mexico, US', 'Indiana', 'Australia', 'Nigeria, Kenya, South Africa', 'UTC−1 to UTC+3',
    'Ottawa, Ontario', 'New England, US', 'Nashville, TN (Onsite) or Remote', 'Berlin, Germany / Remote; London, United Kingdom',
  ])('shows the kind of work, with no clock, for "%s"', location => {
    expect(jobPhoto('design', location)).toEqual(slicePhoto('category', 'design'));
  });

  it.each(['Worldwide', 'Anywhere', 'Work from anywhere', 'Remote - Worldwide', 'Worldwide (Remote)'])('shows the whole Earth for "%s"', location => {
    expect(jobPhoto('design', location)).toBe(EARTH);
    expect(EARTH.clock).toBeUndefined();
    expect(existsSync(join(process.cwd(), 'public', EARTH.src))).toBe(true);
  });

  it('has a photo for a category it does not know', () => {
    const photo = jobPhoto('other', 'Remote');
    expect(existsSync(join(process.cwd(), 'public', photo.src))).toBe(true);
    expect(photo.clock).toBeUndefined();
  });
});
