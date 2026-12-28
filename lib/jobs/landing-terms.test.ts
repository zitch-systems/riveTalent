import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CITIES, INDUSTRIES } from '@/lib/seo-extra';
import { COUNTRIES, REGIONS, SKILLS, TIMEZONES } from '@/lib/seo-slices';
import { CITY_COUNTRY, INDUSTRY_TERMS, SKILL_TERMS, hasWord } from './landing-terms';
import { anyWord, placeTerms, timezoneTerms } from './region-terms';

describe('every page and filter knows which jobs it lists', () => {
  it('landing pages', () => {
    const country = (slug: string) => (slug === 'usa' ? 'us' : slug);
    expect(SKILLS.filter(s => !SKILL_TERMS[s.slug])).toEqual([]);
    expect(INDUSTRIES.filter(i => !INDUSTRY_TERMS[i.slug])).toEqual([]);
    expect(CITIES.filter(c => !placeTerms(CITY_COUNTRY[c.slug] ?? ''))).toEqual([]);
    expect(COUNTRIES.filter(c => !placeTerms(country(c.slug)))).toEqual([]);
    expect(REGIONS.filter(r => !placeTerms(r.slug))).toEqual([]);
    expect(TIMEZONES.filter(t => !timezoneTerms(t.slug))).toEqual([]);
  });

  it('the filter bar on /jobs', () => {
    const source = readFileSync('components/jobs/JobsFiltersBar.tsx', 'utf8');
    const values = (list: string) =>
      [...source.split(`const ${list}`)[1].split('\n];')[0].matchAll(/value: ?'([^']+)'/g)].map(match => match[1]);
    const places = [...values('REGIONS'), ...values('COUNTRIES')];
    expect(places.length).toBeGreaterThan(30);
    expect(places.filter(value => !placeTerms(value))).toEqual([]);
    expect(values('TIMEZONES')).toHaveLength(9);
    expect(values('TIMEZONES').filter(value => !timezoneTerms(value))).toEqual([]);
  });
});

// These make Postgres open the full text of every job that has the words.
it('text rules stay cheap: no weights, and no phrases of common words', () => {
  const rules = Object.values({ ...SKILL_TERMS, ...INDUSTRY_TERMS }).flatMap(topic => topic.text ?? []);
  expect(rules.length).toBeGreaterThan(30);
  expect(rules.filter(rule => /:|<->|<\d+>/.test(rule))).toEqual(['react <-> native']);
});

it.each([
  ['Kyiv, Ukraine', placeTerms('uk')!, false],
  ['Remote - UK', placeTerms('uk')!, true],
  ['Indianapolis, IN', placeTerms('india')!, false],
  ['Lagos/Abuja', placeTerms('nigeria')!, true],
  ['Budapest', timezoneTerms('EST')!, false],
  ['Strasbourg, Grand Est', timezoneTerms('EST')!, false],
  ['Remote (EST)', timezoneTerms('EST')!, true],
  ['Go-to-Market Lead', SKILL_TERMS.go.title, false],
  ['Senior C# Developer', SKILL_TERMS.csharp.title, true],
  ['Maintenance Engineer', SKILL_TERMS['machine-learning'].title, false],
])('%s: whole words only', (text, terms, expected) => {
  expect(hasWord(text, terms)).toBe(expected);
});

it('unknown values are not mistaken for a list', () => {
  expect(placeTerms('constructor')).toBeNull();
  expect(timezoneTerms('atlantis')).toBeNull();
});

it('long lists are matched a few words at a time, and quotes cannot end the filter', () => {
  const filter = anyWord('location', placeTerms('europe')!);
  const words = [...filter.matchAll(/imatch\."(.*?[^\\])"(?:,|$)/g)].map(([, pattern]) => pattern.split(')(')[1]);
  expect(words.join('|').split('|')).toEqual(placeTerms('europe'));
  expect(words.filter(group => group.includes('|') && group.replaceAll('|', '').length > 24)).toEqual([]);
  expect(anyWord('location', ['a"b\\c'])).toContain('a\\"b\\\\\\\\c');
});
