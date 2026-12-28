import { extraFilters, isEmptySearch, sameCriteria, searchLabel, type SearchCriteria } from './saved-search';

const crit = (over: Partial<SearchCriteria>): SearchCriteria => ({ query: '', category: 'All', type: 'Any', level: 'Any', sort: 'recent', ...over });

describe('isEmptySearch', () => {
  it('is true only with no query and no active filters', () => {
    expect(isEmptySearch(crit({}))).toBe(true);
    expect(isEmptySearch(crit({ query: 'react' }))).toBe(false);
    expect(isEmptySearch(crit({ category: 'Design' }))).toBe(false);
    expect(isEmptySearch(crit({ type: 'Contract' }))).toBe(false);
    expect(isEmptySearch(crit({ level: 'Senior' }))).toBe(false);
  });
});

describe('searchLabel', () => {
  it('joins the active parts, else "All jobs"', () => {
    expect(searchLabel(crit({}))).toBe('All jobs');
    expect(searchLabel(crit({ query: ' react ', category: 'Engineering', level: 'Senior' }))).toBe('"react" · Engineering · Senior');
    expect(searchLabel(crit({ type: 'Contract' }))).toBe('Contract');
  });
});

describe('work arrangement, location and date', () => {
  it('make a search worth saving on their own', () => {
    expect(isEmptySearch(crit({ workplace: 'remote' }))).toBe(false);
    expect(isEmptySearch(crit({ location: 'Nigeria' }))).toBe(false);
    expect(isEmptySearch(crit({ date: 'Past week' }))).toBe(false);
    expect(isEmptySearch(crit({ workplace: 'all', location: '  ', date: 'Any time' }))).toBe(true);
  });

  it('show in the label and tell searches apart', () => {
    const full = crit({ query: 'engineer', workplace: 'onsite', location: ' Nigeria ', date: 'Past week' });
    expect(searchLabel(full)).toBe('"engineer" · On-site · Nigeria · Past week');
    expect(sameCriteria(full, crit({ query: 'engineer' }))).toBe(false);
    expect(sameCriteria(crit({ location: 'nigeria' }), crit({ location: 'Nigeria ' }))).toBe(true);
  });

  it('default for a search stored before they existed', () => {
    const stored = crit({ query: 'react' });
    expect(extraFilters(stored)).toEqual({ workplace: 'all', location: '', date: 'Any time' });
    expect(searchLabel(stored)).toBe('"react"');
    expect(sameCriteria(stored, crit({ query: 'react', workplace: 'all', location: '', date: 'Any time' }))).toBe(true);
  });
});

describe('sameCriteria', () => {
  it('ignores query case/whitespace; compares filters + sort', () => {
    expect(sameCriteria(crit({ query: 'React ' }), crit({ query: 'react' }))).toBe(true);
    expect(sameCriteria(crit({ category: 'Design' }), crit({ category: 'Engineering' }))).toBe(false);
    expect(sameCriteria(crit({ sort: 'match' }), crit({ sort: 'recent' }))).toBe(false);
  });
});
