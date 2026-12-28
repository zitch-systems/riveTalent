import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { onePerEmployer, payCompact, payLabel, toPublicLandingJob, workplaceLabel } from '@/components/home/deep-ocean/helpers';
import { pickRoles } from '@/components/home/landing/fresh-roles';
import { clipFor, savesData } from '@/components/home/landing/moving-sea';
import { namedCountries, pickRemotePair } from '@/components/home/landing/remote-pair';

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'job-1', title: 'Engineer at Acme', company: 'Acme', location: 'Mountain View, CA',
    category: 'engineering', type: 'full-time', salary_min: null, salary_max: null,
    currency: 'USD', posted_at: '2026-10-01T00:00:00Z', featured: false,
    workplace_type: 'onsite', remote: false, relocation_supported: false,
    ...overrides,
  };
}

describe('anonymous homepage jobs', () => {
  it('removes employer identity from text and logo fallbacks', () => {
    const job = toPublicLandingJob(row());
    expect(job.company).toBe('Hidden Company');
    expect(job.title).toBe('Engineer at the company');
    expect(job.logo).toBe('RJ');
    expect(JSON.stringify(job)).not.toContain('Acme');
  });

  it('masks short employer names when they appear as title tokens', () => {
    const job = toPublicLandingJob(row({ title: 'Designer at X', company: 'X' }));
    expect(job.title).toBe('Designer at the company');
    expect(JSON.stringify(job)).not.toMatch(/"X"/);
  });

  it('does not label an on-site role as remote when salary is absent', () => {
    const job = toPublicLandingJob(row());
    expect(workplaceLabel(job)).toBe('On-site');
    expect(payCompact(job)).toBe('On-site');
    expect(payLabel(job)).toBeNull();
  });

  it('uses explicit hybrid and remote classifications', () => {
    expect(workplaceLabel(toPublicLandingJob(row({ workplace_type: 'hybrid' })))).toBe('Hybrid');
    expect(workplaceLabel(toPublicLandingJob(row({ workplace_type: null, remote: true })))).toBe('Remote');
  });

  it('keeps salary as the compact primary label when disclosed', () => {
    const job = toPublicLandingJob(row({ salary_min: 100000, salary_max: 140000 }));
    expect(payCompact(job)).toMatch(/^\$100/);
  });
});

describe('the landing row of roles', () => {
  const job = (id: string, location: string, more: Record<string, unknown> = {}) => toPublicLandingJob(row({ id, title: id, company: `Employer ${id}`, location, ...more }));
  const ids = (roles: ReturnType<typeof pickRoles>) => roles.map(r => r.job.id);

  it('keeps one role per employer and never drops rows without one', () => {
    const rows = [{ id: 1, company: 'Acme' }, { id: 2, company: ' acme ' }, { id: 3, company: null }, { id: 4, company: '' }, { id: 5, company: 'Bolt' }];
    expect(onePerEmployer(rows).map(r => r.id)).toEqual([1, 3, 4, 5]);
  });

  it('leads with featured, then worldwide, then named places with a new picture each', () => {
    const roles = pickRoles([
      job('blank', 'Unknown'), job('us', 'Remote, US'), job('us-again', 'US - Remote'), job('world', 'Worldwide'),
      job('uk', 'Remote UK'), job('paid', 'Remote', { featured: true }), job('world-again', 'Anywhere'), job('world-third', 'Worldwide'),
    ], 5);
    expect(ids(roles)).toEqual(['paid', 'world', 'world-again', 'us', 'uk']);
  });

  it('fills the row from the rest, and says so when a listing names no place', () => {
    const roles = pickRoles([job('blank', 'Unknown'), job('us', 'Remote, US'), job('us-again', 'US - Remote')]);
    expect(ids(roles)).toEqual(['us', 'blank', 'us-again']);
    expect(roles.map(r => r.place)).toEqual(['Remote, US', 'Hiring countries not stated', 'US - Remote']);
  });

  it('shows the globe only for worldwide roles, and a clock only for one named place', () => {
    const [world, us, two] = pickRoles([job('world', 'Worldwide'), job('us', 'Remote, US'), job('two', 'Berlin, Germany; London, United Kingdom')]);
    expect(world.photo.src).toBe('/images/scenes/earth.jpg');
    expect(world.photo.clock).toBeUndefined();
    expect(us.photo.clock?.place).toBe('New York');
    expect(two.photo.clock).toBeUndefined();
  });
});

describe('the two remote jobs side by side', () => {
  const job = (id: string, location: string, more: Record<string, unknown> = {}) => toPublicLandingJob(row({ id, title: 'Product Designer', company: `Employer ${id}`, location, ...more }));

  it('reads countries only from a location that is nothing else', () => {
    expect(namedCountries('Sweden - Remote , Denmark - Remote')).toEqual(['Sweden', 'Denmark']);
    expect(namedCountries('Remote (Kenya, Ghana)')).toEqual(['Kenya', 'Ghana']);
    expect(namedCountries('Remote, USA')).toEqual(['USA']);
    for (const other of ['Remote', 'Worldwide', 'World', 'Leeuwarden, FR, NL', 'US - Remote - Massachusetts', 'Homeoffice', 'European Union'])
      expect(namedCountries(other)).toEqual([]);
  });

  it('prefers a job that shows pay, then the one that names more countries', () => {
    const bare = [job('bare', 'Remote')];
    const jobs = [job('one', 'Remote, Spain'), job('two', 'Kenya, Ghana'), job('pay', 'Canada', { salary_min: 60000, salary_max: 85000 })];
    expect(pickRemotePair(jobs, bare)).toMatchObject({ named: { id: 'pay' }, bare: { id: 'bare' } });
    expect(pickRemotePair(jobs, bare, ['pay'])?.named.id).toBe('two');
  });

  it('skips a title that names the place itself', () => {
    const bare = [job('uae', 'Remote', { title: 'Account Executive - UAE' }), job('fr', 'Remote', { title: 'Developer Advocate (France)' }), job('ok', 'Remote')];
    expect(pickRemotePair([job('one', 'Spain')], bare)?.bare.id).toBe('ok');
  });

  it('shows nothing rather than half a pair', () => {
    expect(pickRemotePair([job('one', 'Spain')], [])).toBeNull();
    expect(pickRemotePair([job('world', 'Worldwide')], [job('bare', 'Remote')])).toBeNull();
  });
});

describe('the moving sea at the end', () => {
  it('sends an upright phone the small file and wider boxes the full one', () => {
    const clip = { wide: 'wide.mp4', phone: 'phone.mp4' };
    expect(clipFor(clip, 390, 540)).toBe('phone.mp4');
    expect(clipFor(clip, 320, 560)).toBe('phone.mp4');
    expect(clipFor(clip, 820, 720)).toBe('wide.mp4');
    expect(clipFor(clip, 844, 620)).toBe('wide.mp4');
    expect(clipFor(clip, 1440, 740)).toBe('wide.mp4');
  });

  it('stays still with data saver on or a 2G connection', () => {
    expect(savesData({ connection: { saveData: true, effectiveType: '4g' } })).toBe(true);
    expect(savesData({ connection: { effectiveType: 'slow-2g' } })).toBe(true);
    expect(savesData({ connection: { effectiveType: '2g' } })).toBe(true);
    expect(savesData({ connection: { saveData: false, effectiveType: '3g' } })).toBe(false);
    expect(savesData({})).toBe(false);
  });

  it('keeps the files small enough for mobile data', () => {
    const size = (name: string) => statSync(`public/videos/closing-sea-${name}.mp4`).size;
    for (const phone of ['day-phone', 'night-phone']) expect(size(phone)).toBeLessThan(500_000);
    for (const wide of ['day', 'night']) expect(size(wide)).toBeLessThan(700_000);
  });
});
