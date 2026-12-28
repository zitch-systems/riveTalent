// Time zone arithmetic for the hero rings: how much of a 9-to-5 two cities
// share, and what the team's working day looks like on the visitor's clock.
// Pure functions, so the server and the browser agree on the first render.
import { darkness } from './sun';

const HOUR = 60;
const DAY = 24 * HOUR;
const WORKDAY_START = 9 * HOUR;
const WORKDAY_END = 17 * HOUR;
export const WORKDAY = WORKDAY_END - WORKDAY_START;

function wallClock(timeZone: string, at: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(p => p.type === type)?.value ?? 0);
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour') % 24, minute: get('minute'), second: get('second') };
}

/** Minutes the zone is ahead of UTC at that moment (negative when behind). */
export function utcOffset(timeZone: string, at: Date): number {
  const w = wallClock(timeZone, at);
  const asIfUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return Math.round((asIfUtc - Math.floor(at.getTime() / 1000) * 1000) / 60_000);
}

/** "9 am", "4:30 pm", "noon", "midnight" for a number of minutes after midnight. */
export function clockLabel(minutes: number): string {
  const m = ((minutes % DAY) + DAY) % DAY;
  if (m === 0) return 'midnight';
  if (m === 12 * HOUR) return 'noon';
  const h = Math.floor(m / HOUR);
  const rest = m % HOUR;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${rest ? `:${String(rest).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
}

export interface TimeFit {
  /** Minutes of the two 9-to-5 days that overlap. */
  shared: number;
  /** The team's 9 am and 5 pm, on the visitor's clock. */
  from: string;
  to: string;
  sameHours: boolean;
}

export function timeFit(here: string, there: string, at: Date): TimeFit {
  const ahead = utcOffset(there, at) - utcOffset(here, at);
  const gap = Math.abs(ahead) % DAY;
  const apart = Math.min(gap, DAY - gap);
  return {
    shared: Math.max(0, WORKDAY - apart),
    from: clockLabel(WORKDAY_START - ahead),
    to: clockLabel(WORKDAY_END - ahead),
    sameHours: apart === 0,
  };
}

/** "7", "3½", "0": hours for display. */
export function hoursLabel(minutes: number): string {
  const whole = Math.floor(minutes / HOUR);
  const rest = minutes % HOUR;
  if (rest === 0) return String(whole);
  if (rest === 30) return `${whole || ''}½`;
  return (minutes / HOUR).toFixed(1);
}

/**
 * Distance between the ring centres as a share of the diameter. A full shared
 * day links as deeply as the logo (20/39); no shared hours still leaves enough
 * lens for its label.
 */
export function ringDistance(shared: number): number {
  const closest = 20 / 39;
  const farthest = 0.65;
  return Number((farthest - (shared / WORKDAY) * (farthest - closest)).toFixed(4));
}

/** The time in a city, split so the numerals can be set large, and how dark it is there from 0 to 1. */
export function cityTime(timeZone: string, at: Date): { time: string; period: 'am' | 'pm'; night: number } {
  const { hour, minute } = wallClock(timeZone, at);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const t = hour + minute / 60;
  // Without a sun to go by: dark from 7:30 pm to 5:30 am, with an hour and a
  // half of dusk and dawn.
  const byTheClock = t < 5.5 || t >= 19.5 ? 1 : t < 7 ? (7 - t) / 1.5 : t >= 18 ? (t - 18) / 1.5 : 0;
  const night = darkness(timeZone, at) ?? byTheClock;
  return { time: `${h12}:${String(minute).padStart(2, '0')}`, period: hour < 12 ? 'am' : 'pm', night: Number(night.toFixed(2)) };
}

/**
 * Which photo of a place suits the light there, and how much dusk to lay over
 * it. `night` is cityTime's 0 to 1. The day photo dims through the evening,
 * then the night photo takes over; a place without one just stays dim.
 */
export function lightNow(night: number, hasNightPhoto: boolean): { afterDark: boolean; dusk: number } {
  const afterDark = hasNightPhoto && night >= 0.5;
  return { afterDark, dusk: afterDark ? 0 : Number((night * 0.72).toFixed(2)) };
}
