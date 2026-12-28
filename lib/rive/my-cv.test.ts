import { describe, expect, it } from 'vitest';
import { sampleProfile } from '@/lib/test/rive';
import { profileToCv } from './convert';
import { bestProfile } from './my-cv';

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
  it('is nothing without either', () => expect(bestProfile(null, null)).toBeNull());
});
