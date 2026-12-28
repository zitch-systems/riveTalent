import { describe, expect, it } from 'vitest';
import { COURSES, FIELDS, coursesFor } from './courses';

describe('course data', () => {
  it('has unique ids and urls', () => {
    expect(new Set(COURSES.map(c => c.id)).size).toBe(COURSES.length);
    expect(new Set(COURSES.map(c => c.url)).size).toBe(COURSES.length);
  });

  it('links over https without tracking parameters', () => {
    for (const c of COURSES) {
      const url = new URL(c.url);
      expect(url.protocol).toBe('https:');
      for (const key of url.searchParams.keys()) expect(key).not.toMatch(/^(utm_|gclid|fbclid|mc_|ref$|source$)/i);
    }
  });

  it('has a course for every field', () => {
    for (const f of FIELDS) expect(COURSES.some(c => c.field === f.id), f.label).toBe(true);
  });

  it('describes each course in at most 20 words', () => {
    for (const c of COURSES) expect(c.teaches.split(/\s+/).length, c.id).toBeLessThanOrEqual(20);
  });
});

describe('coursesFor', () => {
  it('finds courses by a shared skill', () => {
    expect(coursesFor(['SQL for reports']).map(c => c.id)).toEqual(['cs50-sql']);
  });

  it('respects the limit and puts the best match first', () => {
    expect(coursesFor(['Excel charts'], 1).map(c => c.id)).toEqual(['openlearn-excel-charts']);
  });

  it('returns nothing for unknown tools or filler words', () => {
    expect(coursesFor(['Intercom or Zendesk'])).toEqual([]);
    expect(coursesFor(['3 years of strong working experience with the basic tools and skills'])).toEqual([]);
    expect(coursesFor([])).toEqual([]);
  });
});

it('coursesFor leaves out what the person can do already', () => {
  const gaps = ['Banking or fintech support, such as card disputes.', 'SQL for customer reports.'];
  const known = ['Customer support', 'Zendesk'];
  expect(coursesFor(gaps, 3, known).length).toBeGreaterThan(0);
  expect(coursesFor(gaps, 3, known).every(c => /sql/i.test([c.title, ...c.skills].join(' ')))).toBe(true);
  expect(coursesFor(['Fintech support'], 3, known)).toEqual([]);
});

it('coursesFor picks one course for each skill, not three for the same one', () => {
  const picks = coursesFor(['SQL for customer reports', 'Figma'], 3, ['customer']);
  const teaches = (word: RegExp) => picks.filter(c => word.test([c.title, ...c.skills].join(' '))).length;
  expect([teaches(/sql/i), teaches(/figma/i)]).toEqual([1, 1]);
});
