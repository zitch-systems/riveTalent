import { expect, it } from 'vitest';
import { SOURCE_TRUST, getSourceTrust } from './source-trust';

it.each([
  ['company', 'api', 'https://boards-api.greenhouse.io/v1/boards/acme/jobs?content=true'],
  ['company', 'api', 'https://api.smartrecruiters.com/v1/companies/acme/postings?limit=100'],
  ['feed', 'api', 'https://example.com/feed.json'],
  ['feed', 'api', null],
  ['feed', 'jobspy', 'https://indeed.com/x'],
  ['feed', 'rss', 'https://boards-api.greenhouse.io/v1/boards/acme/jobs'],
  ['team', 'manual', null],
  ['team', 'ai-discovery', 'https://acme.com/careers'],
  ['team', null, null],
])('%s: source %s, address %s', (trust, source, url) => {
  expect(getSourceTrust(source, url)).toBe(trust);
});

it('never calls a listing verified', () => {
  for (const { label, text } of Object.values(SOURCE_TRUST)) expect(label + text).not.toMatch(/verified/i);
});
