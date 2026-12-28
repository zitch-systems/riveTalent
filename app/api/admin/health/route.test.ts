import { beforeEach, expect, it, vi } from 'vitest';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';

const { missing } = vi.hoisted(() => ({ missing: vi.fn() }));
let failing: string | null;
vi.mock('@/lib/admin/auth', () => ({ requireAdmin: async () => ({ ok: true, adminId: 'a' }) }));
vi.mock('@/lib/db-functions', async original => ({ ...await original<object>(), missingDbFunctions: missing }));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => makeSupabaseMock(({ table }) => {
    if (table === failing) throw new Error('timeout');
    if (table === 'job_sources') return { data: [{ status: 'active', last_sync_at: '2026-12-28T09:02:01Z' }, { status: 'error', last_sync_at: '2026-12-27T06:00:00Z' }, { status: 'active', last_sync_at: null }], error: null };
    if (table === 'ats_board_checks') return { data: [{ checked_at: '2026-12-28T09:30:51Z' }], error: null };
    return { data: null, count: 199, error: null };
  }),
}));
import { GET } from './route';

beforeEach(() => {
  failing = null;
  missing.mockReset().mockResolvedValue([]);
  vi.stubEnv('ERROR_REPORT_URL', '');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

it('says what stopped, and which updates are missing', async () => {
  missing.mockResolvedValue(['agent_commission_summary', 'agent_commission_plan_breakdown', 'dedupe_jobs']);
  expect(await (await GET()).json()).toEqual({
    missing: ['the agent dashboard', 'removing duplicate jobs'],
    feeds: { last: '2026-12-28T09:02:01Z', failing: 1, total: 3 },
    boards: { last: '2026-12-28T09:30:51Z', failing: 199 },
    errorReports: false,
  });
});

it('still answers when one part cannot be read', async () => {
  missing.mockRejectedValue(new Error('no'));
  failing = 'job_sources';
  expect(await (await GET()).json()).toMatchObject({ missing: null, feeds: null, boards: { failing: 199 } });
});
