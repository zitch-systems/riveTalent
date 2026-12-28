import { describe, expect, it } from 'vitest';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';
import { ALERT_JOBS, alertKey, alertLabel, alertPath, jobsForAlert, normalizeAlertCategory } from './job-alerts';

describe('normalizeAlertCategory', () => {
  it('accepts supported category keys and normalizes case', () => {
    expect(normalizeAlertCategory(' Engineering ')).toBe('engineering');
    expect(normalizeAlertCategory('all')).toBe('all');
  });

  it('maps an omitted category to the all-category behavior', () => {
    expect(normalizeAlertCategory(null)).toBeNull();
    expect(normalizeAlertCategory('')).toBeNull();
  });

  it('rejects categories that can never match the alert sender', () => {
    expect(normalizeAlertCategory('not-a-category')).toBeUndefined();
  });
});

const SINCE = '2026-12-27T07:00:00.000Z';
const UNTIL = '2026-12-28T07:00:00.000Z';

async function look(alert: { category: string | null; keywords: string | null }, rows: unknown[] = []) {
  let query!: QueryContext;
  const db = makeSupabaseMock(ctx => { query = ctx; return { data: rows }; });
  const result = await jobsForAlert(db as any, alert, SINCE, UNTIL);
  const args = (step: string) => query.args.filter((_, i) => query.steps[i] === step) as string[][];
  return { ...result, args };
}

/** The titles an alert's keywords find, read back from the filters it sends. */
async function found(keywords: string, titles: string[]) {
  const { args } = await look({ category: null, keywords });
  const filters = args('or').map(([filter]) => filter).filter(filter => filter.includes('imatch'));
  const patterns = filters.map(filter => {
    const [, title] = filter.match(/^title\.imatch\."((?:[^"\\]|\\.)*)"/)!;
    return new RegExp(title.replace(/\\(["\\])/g, '$1'), 'i');
  });
  return titles.filter(title => patterns.every(pattern => pattern.test(title)));
}

describe('what an alert finds', () => {
  it('finds a word and the longer words it starts', async () => {
    expect(await found('design', ['Product Designer', 'Head of Design', 'Redesign lead'])).toEqual(['Product Designer', 'Head of Design']);
    expect(await found('engineer', ['Software Engineer', 'Engineering Manager', 'Bioengineer'])).toEqual(['Software Engineer', 'Engineering Manager']);
  });

  it('does not find a short word inside another one', async () => {
    expect(await found('ai', ['AI Engineer', 'Applied AI/ML Lead', 'Maintenance Lead', 'Email Specialist'])).toEqual(['AI Engineer', 'Applied AI/ML Lead']);
    expect(await found('java', ['Java Developer', 'JavaScript Developer'])).toEqual(['Java Developer']);
    expect(await found('sales', ['Sales Manager', 'Salesforce Admin'])).toEqual(['Sales Manager']);
  });

  it('handles names with symbols', async () => {
    expect(await found('c++', ['C++ Developer', 'Senior C/C++ Engineer', 'C Developer'])).toEqual(['C++ Developer', 'Senior C/C++ Engineer']);
    expect(await found('c#', ['C# Developer', 'C Developer'])).toEqual(['C# Developer']);
    expect(await found('node.js', ['Node.js Engineer', 'Nodexjs Engineer'])).toEqual(['Node.js Engineer']);
    expect(await found('"quoted" (x', ['A "quoted" (x title'])).toEqual(['A "quoted" (x title']);
  });

  it('needs every word, but not the ones every remote job could have', async () => {
    const titles = ['Senior React Developer', 'React Developer', 'Senior Developer'];
    expect(await found('React, senior', titles)).toEqual(['Senior React Developer']);
    expect(await found('remote senior react jobs', titles)).toEqual(['Senior React Developer']);
    expect(await found(' , & ', titles)).toEqual(titles);
  });

  it('looks at remote jobs that anyone can see, added since the last email', async () => {
    const { args } = await look({ category: 'design', keywords: null });
    expect(args('eq')).toEqual([['is_active', true], ['workplace_type', 'remote'], ['category', 'design']]);
    expect(args('or')[0]).toEqual(['flagged.eq.false,flagged.is.null']);
    expect(args('gte')).toEqual([['created_at', SINCE], ['posted_at', '2026-12-14T07:00:00.000Z']]);
    expect(args('lt')).toEqual([['created_at', UNTIL]]);
    expect((await look({ category: 'all', keywords: '' })).args('eq')).toHaveLength(2);
  });

  it('lists a role that is open in several cities once', async () => {
    const rows = [
      { id: 'a', title: 'QA Engineer', company: 'Acme', location: 'Berlin' },
      { id: 'b', title: 'QA engineer', company: 'Acme', location: 'Paris' },
      { id: 'c', title: 'QA Engineer', company: 'Other', location: 'Paris' },
    ];
    expect(await look({ category: null, keywords: 'qa' }, rows)).toMatchObject({ jobs: [rows[0], rows[2]], more: false });
  });

  it('says when there are more than it lists', async () => {
    const rows = Array.from({ length: ALERT_JOBS + 1 }, (_, id) => ({ id, title: `Role ${id}` }));
    expect(await look({ category: null, keywords: null }, rows)).toMatchObject({ jobs: rows.slice(0, ALERT_JOBS), more: true });
    expect(await look({ category: null, keywords: null }, rows.slice(1))).toMatchObject({ jobs: rows.slice(1), more: false });
  });
});

it('treats alerts that ask for the same thing as one', () => {
  expect(alertKey({ category: null, keywords: 'React, senior' })).toBe(alertKey({ category: 'all', keywords: ' senior  react ' }));
  expect(alertKey({ category: 'design', keywords: null })).not.toBe(alertKey({ category: 'all', keywords: 'design' }));
});

it('names an alert and links to the same search', () => {
  expect(alertLabel({ category: 'engineering', keywords: 'React, senior' })).toBe('Engineering: react, senior');
  expect(alertLabel({ category: null, keywords: null })).toBe('All Jobs');
  expect(alertPath({ category: 'engineering', keywords: 'C++, senior' })).toBe('/jobs?category=engineering&q=c%2B%2B+senior');
  expect(alertPath({ category: 'all', keywords: '' })).toBe('/jobs');
});
