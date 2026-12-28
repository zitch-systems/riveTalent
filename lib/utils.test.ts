import { describe, expect, it } from 'vitest';
import { formatSalary, isNewJob } from './utils';

describe('isNewJob', () => {
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

  it('goes by the posting date', () => {
    expect(isNewJob(daysAgo(0))).toBe(true);
    expect(isNewJob(daysAgo(6.9))).toBe(true);
    expect(isNewJob(daysAgo(7.1))).toBe(false);
    expect(isNewJob(daysAgo(18))).toBe(false);
  });

  it('is not new when nobody knows the date', () => {
    expect(isNewJob(null)).toBe(false);
    expect(isNewJob('soon')).toBe(false);
  });
});

describe('formatSalary', () => {
  it('formats ranges with their supplied currency and annual period', () => {
    const formatted = formatSalary(72_500, 98_250, 'EUR');
    expect(formatted).toContain('€');
    expect(formatted).toContain('72.5k');
    expect(formatted).toContain('98.3k');
    expect(formatted).toMatch(/\/yr$/);
  });

  it('preserves a legitimate zero floor and formats a single bound', () => {
    expect(formatSalary(0, 50_000, 'USD')).toContain('$0');
    expect(formatSalary(undefined, 50_000, 'USD')).toContain('Up to $50k');
    expect(formatSalary(50_000, undefined, 'USD')).toMatch(/\+\/yr$/);
  });

  it('does not invent salary details when both bounds are missing', () => {
    expect(formatSalary(undefined, undefined, 'GBP')).toBe('');
    expect(formatSalary(0, 0, 'USD')).toBe('');
    expect(formatSalary(undefined, 1, 'USD')).toBe('');
  });

  it('does not label ambiguous legacy low-rate values as annual salary', () => {
    expect(formatSalary(33, 280, 'USD')).toBe('$33–$280');
  });
});
