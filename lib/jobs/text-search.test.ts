import { describe, expect, it } from 'vitest';
import { applyTextSearch, searchNamesEmployer, searchText } from './text-search';

/** Records the filters a search adds. */
function recorder() {
  const calls: string[] = [];
  const query = {
    calls,
    textSearch: (column: string, text: string) => { calls.push(`${column} matches ${text}`); return query; },
    or: (filters: string) => { calls.push(filters); return query; },
  };
  return query;
}
const filters = (q: string, seeCompany = false) => applyTextSearch(recorder(), searchText(q), seeCompany).calls;

describe('job search by text', () => {
  it('leaves out jobs found by their employer’s name when the name is hidden', () => {
    expect(filters('spacex')).toEqual([
      'search_vector matches spacex',
      'company.not.wfts(english)."spacex",title.wfts(english)."spacex"',
    ]);
  });

  it('keeps such a job when its title matches the whole search', () => {
    expect(filters('data analyst')[1]).toBe('company.not.wfts(english)."data or analyst",title.wfts(english)."data analyst"');
  });

  it('checks the employer for words behind a minus or an "or" as well', () => {
    expect(filters('engineer -spacex OR stripe')[1]).toContain('company.not.wfts(english)."engineer or spacex or stripe"');
  });

  it('searches everything for those who can see the employer', () => {
    expect(filters('spacex', true)).toEqual(['search_vector matches spacex']);
  });

  it('adds nothing without a search', () => {
    expect(filters('')).toEqual([]);
    expect(filters(' "\\" ')).toEqual([]);
  });

  it('cannot be ended early by a quote or a backslash', () => {
    expect(filters('dev",id.gt.0,title.eq."x\\')[1]).toBe(
      'company.not.wfts(english)."dev or ,id.gt.0,title.eq. or x",title.wfts(english)."dev ,id.gt.0,title.eq. x"');
  });
});

describe('searchNamesEmployer', () => {
  it('is true when the search has the employer’s whole name', () => {
    expect(searchNamesEmployer('spacex engineer', 'SpaceX')).toBe(true);
    expect(searchNamesEmployer('jobs at acme', 'Acme Inc.')).toBe(true);
    expect(searchNamesEmployer('stone engineer', 'Stone - Linkedin')).toBe(true);
  });

  it('is false for a word the two only share', () => {
    expect(searchNamesEmployer('data analyst', 'Data Annotation')).toBe(false);
    expect(searchNamesEmployer('engineer', null)).toBe(false);
  });
});
