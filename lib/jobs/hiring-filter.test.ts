import { describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
const select = vi.fn();
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => ({ from: () => ({ select: () => ({ limit: select }) }) }),
}));

import { applyOpenToFilter, hiringColumnsReady, isMissingColumn } from './hiring-filter';

describe('applyOpenToFilter', () => {
  it('keeps worldwide jobs and jobs that name the country', () => {
    const or = vi.fn().mockReturnThis();
    applyOpenToFilter({ or } as any, 'NG');
    expect(or).toHaveBeenCalledWith('hiring_scope.eq.worldwide,hiring_countries.cs.{NG}');
  });

  it('ignores anything that is not a country code', () => {
    const or = vi.fn().mockReturnThis();
    for (const bad of [null, undefined, '', 'ng', 'NGA', 'N}', 'NG,US']) applyOpenToFilter({ or } as any, bad);
    expect(or).not.toHaveBeenCalled();
  });
});

describe('hiringColumnsReady', () => {
  it('is false only when the column is missing', async () => {
    expect(isMissingColumn({ code: '42703', message: 'column jobs.hiring_scope does not exist' })).toBe(true);
    expect(isMissingColumn({ code: '57014', message: 'canceling statement due to statement timeout' })).toBe(false);
    select.mockResolvedValueOnce({ error: { code: '42703', message: 'column jobs.hiring_scope does not exist' } });
    expect(await hiringColumnsReady()).toBe(false);
    select.mockResolvedValueOnce({ error: { code: '57014', message: 'timeout' } });
    expect(await hiringColumnsReady()).toBe(true);
    select.mockResolvedValueOnce({ error: null });
    expect(await hiringColumnsReady()).toBe(true);
  });
});
