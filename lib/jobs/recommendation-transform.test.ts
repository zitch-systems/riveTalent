import { describe, expect, it } from 'vitest';
import { scrubCompanyMentions } from './company-mask';
import { transformRecommendedJob } from './recommendation-transform';

const row = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Backend Engineer at Acme',
  company: 'Acme',
  description:
    'Join Acme. Apply at https://boards.greenhouse.io/acme/jobs/123 or email jobs@acme.com, see careers.acme.io.',
  apply_url: 'https://boards.greenhouse.io/acme/jobs/123',
  apply_email: 'jobs@acme.com',
};

describe('transformRecommendedJob', () => {
  it('strips apply URLs and hiring emails from descriptions for free callers', () => {
    const out = transformRecommendedJob(row, false, false);
    expect(out.company).not.toBe('Acme');
    expect(out.applyUrl).toBeNull();
    expect(out.applyEmail).toBeNull();
    expect(out.description).not.toMatch(/greenhouse\.io/);
    expect(out.description).not.toMatch(/jobs@acme\.com/);
    expect(out.description).not.toMatch(/acme/i);
    expect(out.title).not.toMatch(/acme/i);
  });

  it('documents why the name-only scrub is not enough', () => {
    // The previous implementation: removes the name, leaves the channels.
    expect(scrubCompanyMentions(row.description, row.company)).toMatch(/greenhouse\.io|@/);
  });

  it('leaves everything intact for callers who may see the company and apply channel', () => {
    const out = transformRecommendedJob(row, true, true);
    expect(out.company).toBe('Acme');
    expect(out.description).toBe(row.description);
    expect(out.applyUrl).toBe(row.apply_url);
    expect(out.applyEmail).toBe(row.apply_email);
  });
});
