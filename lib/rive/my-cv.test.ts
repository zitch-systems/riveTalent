import { describe, expect, it } from 'vitest';
import { sampleProfile } from '@/lib/test/rive';
import { profileToCv } from './convert';
import { afterUpload, backToCv, bestProfile } from './my-cv';
import { NOTHING_YET } from './store';

describe('bestProfile, the CV the tools work from', () => {
  const read = sampleProfile();
  it('is the CV Builder’s, with what Rive AI knows on top', () => {
    const draft = { ...profileToCv(read), headline: 'Support Lead' };
    expect(bestProfile(draft, read)).toMatchObject({ headline: 'Support Lead', country: 'Nigeria', searches: read.searches });
  });
  it('is the uploaded one while the builder is empty, holds only a name, or holds the example', () => {
    expect(bestProfile(null, read)).toBe(read);
    expect(bestProfile({ name: 'A', email: 'a@example.test', experience: [{ title: '', company: '', start: '', end: '', desc: '' }] }, read)).toBe(read);
    expect(bestProfile({ ...profileToCv(read), name: 'Ada Obi (example)' }, read)).toBe(read);
  });
  it('is the uploaded one again when that is the newer of the two', () => {
    const draft = { ...profileToCv(read), headline: 'An older CV' };
    expect(bestProfile(draft, read, true)).toBe(read);
    expect(bestProfile(draft, null, true)).toMatchObject({ headline: 'An older CV' });
  });
  it('offers the titles of past jobs as roles for a CV nobody uploaded', () => {
    expect(bestProfile(profileToCv(read), null)!.roles).toEqual(['Customer support agent', 'Support Agent', 'Front Desk Officer']);
  });
  it('is nothing without either', () => expect(bestProfile(null, null)).toBeNull());
});

describe('afterUpload', () => {
  const found = sampleProfile({ headline: 'New CV' });
  it('counts as newer than a CV in the builder, and leaves a rebuild of that one alone', () => {
    expect(afterUpload(profileToCv(sampleProfile()), NOTHING_YET, found)).toEqual({ profile: found, uploadIsNewer: true, matchesAreOld: false });
  });
  it('is the only one while the builder is empty', () => {
    expect(afterUpload(null, NOTHING_YET, found).uploadIsNewer).toBe(false);
    expect(afterUpload({ name: 'A' }, NOTHING_YET, found).uploadIsNewer).toBe(false);
  });
  it('keeps the matches there are, marked as old', () => {
    const news = afterUpload(null, { ...NOTHING_YET, matches: [] }, found);
    expect(news).not.toHaveProperty('matches');
    expect(news.matchesAreOld).toBe(true);
  });
});

describe('backToCv, when the builder goes back to an earlier CV', () => {
  const memory = { ...NOTHING_YET, profile: sampleProfile({ country: 'Ghana' }), matches: [] };
  it('keeps what is known when it is another version of the same one', () => {
    expect(backToCv({ ...profileToCv(sampleProfile()), headline: 'Older words' }, memory)).toEqual({});
  });
  it('mixes nothing from the uploaded CV into a different one, only the country', () => {
    const other = { headline: 'Driver', experience: [{ title: 'Driver', company: 'Example Transport', start: '2019', end: '2021', desc: '' }] };
    expect(backToCv(other, memory)).toMatchObject({ profile: { country: 'Ghana', strengths: [], searches: [], years: 2 }, matchesAreOld: true });
  });
});
