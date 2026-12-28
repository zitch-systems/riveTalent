import { describe, expect, it, vi } from 'vitest';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';

vi.mock('@/lib/log', () => ({ logWarn: () => {} }));
const { nameEmployers } = await import('./name-employers');

const row = (n: number, company: string) => ({
  apply_url: `https://example.com/jobs/${n}`, title: `Role ${n}`, company, location: 'Leeds, England, United Kingdom', remote: false,
  description: 'Long text', posted_at: '2030-01-01', is_active: true,
});

describe('nameEmployers', () => {
  it('only touches jobs that have no employer yet, and only those fields', async () => {
    const asked: unknown[][] = [];
    const written: unknown[] = [];
    const supabase = makeSupabaseMock(ctx => {
      if (ctx.steps.includes('upsert')) { written.push(ctx.args[ctx.steps.indexOf('upsert')]); return {}; }
      asked.push(ctx.args[ctx.steps.indexOf('in')], ctx.args[ctx.steps.indexOf('eq')]);
      return { data: [{ apply_url: 'https://example.com/jobs/2' }] };
    });
    await nameEmployers(supabase as any, [row(1, 'Acme'), row(2, 'Nestlé'), row(3, 'Unknown')]);
    expect(asked).toEqual([
      ['apply_url', ['https://example.com/jobs/1', 'https://example.com/jobs/2']],
      ['company', 'Unknown'],
    ]);
    expect(written).toEqual([[
      [{ apply_url: 'https://example.com/jobs/2', title: 'Role 2', company: 'Nestlé', location: 'Leeds, England, United Kingdom', remote: false }],
      { onConflict: 'apply_url' },
    ]]);
  });

  it('asks nothing when the feed names nobody', async () => {
    const supabase = makeSupabaseMock(() => { throw new Error('no question expected'); });
    await nameEmployers(supabase as any, [row(3, 'Unknown')]);
  });
});
