import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CITIES, cityForTimeZone, cityScene, findCity, ringScene } from '@/components/home/landing/cities';
import { SUN_AT, darkness, sunHeight } from '@/components/home/landing/sun';
import { cityTime, clockLabel, hoursLabel, lightNow, ringDistance, timeFit, utcOffset, WORKDAY } from '@/components/home/landing/time-fit';
import { findCountry, findRegion } from '@/lib/seo-slices';

const WINTER = new Date('2026-12-28T15:04:30Z');
const SUMMER = new Date('2026-07-01T12:00:00Z');

describe('time zone arithmetic for the hero rings', () => {
  it('reads each zone offset, including daylight saving and half hours', () => {
    expect(utcOffset('Africa/Lagos', WINTER)).toBe(60);
    expect(utcOffset('Europe/London', WINTER)).toBe(0);
    expect(utcOffset('Europe/London', SUMMER)).toBe(60);
    expect(utcOffset('Asia/Kolkata', WINTER)).toBe(330);
    expect(utcOffset('America/Los_Angeles', WINTER)).toBe(-480);
  });

  it('puts the team’s 9 to 5 on the visitor’s clock', () => {
    expect(timeFit('Africa/Lagos', 'Europe/London', WINTER)).toEqual({ shared: 420, from: '10 am', to: '6 pm', sameHours: false });
    expect(timeFit('Africa/Lagos', 'Europe/London', SUMMER)).toEqual({ shared: 480, from: '9 am', to: '5 pm', sameHours: true });
    expect(timeFit('Africa/Lagos', 'America/New_York', WINTER)).toMatchObject({ shared: 120, from: '3 pm', to: '11 pm' });
    expect(timeFit('Africa/Lagos', 'Asia/Kolkata', WINTER)).toMatchObject({ shared: 210, from: '4:30 am', to: '12:30 pm' });
  });

  it('never reports negative overlap, even across the date line', () => {
    expect(timeFit('Africa/Lagos', 'America/Los_Angeles', WINTER)).toMatchObject({ shared: 0, from: '6 pm', to: '2 am' });
    expect(timeFit('Asia/Manila', 'America/Los_Angeles', WINTER)).toMatchObject({ shared: 0, from: '1 am', to: '9 am' });
    for (const a of CITIES) for (const b of CITIES) {
      const { shared } = timeFit(a.timeZone, b.timeZone, WINTER);
      expect(shared).toBeGreaterThanOrEqual(0);
      expect(shared).toBeLessThanOrEqual(WORKDAY);
    }
  });

  it('names noon and midnight and keeps half hours', () => {
    expect([0, 720, 540, 990, -60, 1500].map(clockLabel)).toEqual(['midnight', 'noon', '9 am', '4:30 pm', '11 pm', '1 am']);
    expect([420, 210, 30, 0].map(hoursLabel)).toEqual(['7', '3½', '½', '0']);
  });

  it('links the rings more deeply the more hours are shared', () => {
    expect(ringDistance(WORKDAY)).toBeCloseTo(20 / 39, 3);
    expect(ringDistance(0)).toBe(0.65);
    expect(ringDistance(420)).toBeLessThan(ringDistance(120));
  });

  it('tells the time and how dark it is', () => {
    expect(cityTime('Africa/Lagos', WINTER)).toEqual({ time: '4:04', period: 'pm', night: 0 });
    expect(cityTime('Asia/Singapore', WINTER)).toEqual({ time: '11:04', period: 'pm', night: 1 });
    expect(cityTime('Europe/London', new Date('2026-12-28T00:05:00Z'))).toMatchObject({ time: '12:05', period: 'am' });
  });
});

describe('how dark it is in a city', () => {
  const height = (zone: string, iso: string) => sunHeight(...SUN_AT[zone], new Date(iso));

  it('puts the sun on the horizon at sunrise and sunset', () => {
    // Known sunrises and sunsets, to within a few minutes.
    for (const [zone, iso] of [
      ['Europe/London', '2026-12-28T08:06:00Z'], ['Europe/London', '2026-12-28T15:58:00Z'],
      ['Europe/London', '2026-06-21T03:43:00Z'], ['Europe/London', '2026-06-21T20:21:00Z'],
      ['Africa/Lagos', '2026-12-28T17:40:00Z'], ['America/New_York', '2026-12-28T21:35:00Z'],
    ]) expect(Math.abs(height(zone, iso)), `${zone} ${iso}`).toBeLessThan(1.6);
  });

  it('follows the season, not only the clock', () => {
    const at5 = { winter: new Date('2026-12-28T17:20:00Z'), summer: new Date('2026-06-21T16:20:00Z') };
    expect(cityTime('Europe/London', at5.winter)).toEqual({ time: '5:20', period: 'pm', night: 1 });
    expect(cityTime('Europe/London', at5.summer)).toEqual({ time: '5:20', period: 'pm', night: 0 });
    // Near the equator it is still light at the same moment, an hour later on the clock.
    expect(cityTime('Africa/Lagos', at5.winter).time).toBe('6:20');
    expect(cityTime('Africa/Lagos', at5.winter).night).toBeLessThan(0.1);
  });

  it('knows the sun for every city, and falls back to the clock elsewhere', () => {
    for (const city of CITIES) expect(SUN_AT[city.timeZone], city.slug).toBeDefined();
    expect(darkness('Pacific/Auckland', WINTER)).toBeUndefined();
    expect(cityTime('Pacific/Auckland', WINTER)).toMatchObject({ time: '4:04', period: 'am', night: 1 });
  });
});

describe('day and night photos', () => {
  it('dims the day photo through the evening, then shows the night one', () => {
    expect(lightNow(0, true)).toEqual({ afterDark: false, dusk: 0 });
    expect(lightNow(0.4, true)).toEqual({ afterDark: false, dusk: 0.29 });
    expect(lightNow(0.5, true)).toEqual({ afterDark: true, dusk: 0 });
    expect(lightNow(1, true)).toEqual({ afterDark: true, dusk: 0 });
  });

  it('keeps a place without a night photo dim instead', () => {
    expect(lightNow(1, false)).toEqual({ afterDark: false, dusk: 0.72 });
  });

  it('has no night or hero photo that is missing or unused', () => {
    const listed = CITIES.flatMap(c => cityScene(c).night ? [`${c.slug}.jpg`] : []);
    expect(readdirSync(join(process.cwd(), 'public/images/cities/night')).sort()).toEqual(listed.sort());
    const rings = CITIES.flatMap(c => c.ring ? [`${c.slug}.jpg`] : []);
    expect(readdirSync(join(process.cwd(), 'public/images/cities/ring')).sort()).toEqual(rings.sort());
  });
});

describe('hero cities', () => {
  it('have a photo and a listing page that exists', () => {
    for (const city of CITIES) {
      for (const { src } of [cityScene(city), ringScene(city)]) expect(existsSync(join(process.cwd(), 'public', src)), src).toBe(true);
      const [, , kind, slug] = city.jobs.href.split('/');
      expect(kind === 'country' ? findCountry(slug) : findRegion(slug), city.jobs.href).toBeTruthy();
    }
  });

  it('say hello in a bubble that fits a small phone, in letters the font has', () => {
    for (const { slug, hello } of CITIES) {
      expect(hello.length, slug).toBeGreaterThan(1);
      expect(new Set(hello).size, slug).toBe(hello.length);
      for (const words of hello) expect(words, slug).toMatch(/^(?=.{3,11}$)[A-Za-zÀ-ÖØ-öø-ÿ ]+[!?]$/);
    }
  });

  it('are greeted by twelve drawn people, with a gap under each so that none shows above another', () => {
    const sheet = readFileSync(join(process.cwd(), 'public/images/people.svg'), 'utf8');
    expect(sheet).toContain(`viewBox="0 0 ${4 * 748} ${3 * 748}"`);
    const heights = [...sheet.matchAll(/<svg width="748" height="(\d+)"/g)].map(([, height]) => Number(height));
    expect(heights).toHaveLength(12);
    expect(Math.max(...heights)).toBeLessThanOrEqual(748 - 16);
  });

  it('match the visitor by time zone only when one is listed', () => {
    expect(cityForTimeZone('Africa/Nairobi')?.slug).toBe('nairobi');
    expect(cityForTimeZone('Asia/Calcutta')?.slug).toBe('mumbai');
    expect(cityForTimeZone('Africa/Lagos')?.slug).toBe('lagos');
    expect(cityForTimeZone('Pacific/Auckland')).toBeUndefined();
    expect(findCity('unknown').slug).toBe('lagos');
  });
});
