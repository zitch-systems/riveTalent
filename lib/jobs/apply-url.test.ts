import { describe, expect, it } from 'vitest';
import { applyPageUrl } from './apply-url';

const record = 'https://api.smartrecruiters.com/v1/companies/Acme-Inc/postings/744000012345678';
const page = 'https://jobs.smartrecruiters.com/Acme-Inc/744000012345678';

describe('applyPageUrl', () => {
  it('opens the public page of a SmartRecruiters posting, not its API record', () => {
    expect(applyPageUrl(record)).toBe(page);
    expect(applyPageUrl(`${record}?lang=en`)).toBe(page);
  });

  it('leaves every other link alone', () => {
    for (const url of [page, 'https://boards.greenhouse.io/acme/jobs/1', 'https://api.smartrecruiters.com/v1/companies/Acme-Inc']) {
      expect(applyPageUrl(url)).toBe(url);
    }
    expect(applyPageUrl(null)).toBeNull();
    expect(applyPageUrl(undefined)).toBeNull();
  });
});
