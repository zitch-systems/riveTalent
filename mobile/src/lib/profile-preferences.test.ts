// M2 (preferences half): the preferences screen writes skills / target_role
// back, so its loader must surface a failed read instead of returning empty
// values that a Save would then store over the real ones.
const mockMaybeSingle = jest.fn();

jest.mock('./supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: (...args: unknown[]) => mockMaybeSingle(...args) }) }) }),
  },
}));
jest.mock('@/store/app', () => ({ useAppStore: jest.fn() }));
jest.mock('./profile-api', () => ({}));
jest.mock('./entitlement-invalidation', () => ({ subscribeEntitlementInvalidation: () => () => {} }));

import { fetchPreferences, fetchPreferencesOrThrow } from './profile';

beforeEach(() => mockMaybeSingle.mockReset());

describe('fetchPreferencesOrThrow', () => {
  it('maps the stored preferences', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { skills: ['React'], target_role: 'Engineer', headline: null }, error: null });
    await expect(fetchPreferencesOrThrow('user-1')).resolves.toEqual({ skills: ['React'], targetRole: 'Engineer', headline: null });
  });

  it('throws on a failed read instead of returning empty preferences', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'timeout' } });
    await expect(fetchPreferencesOrThrow('user-1')).rejects.toMatchObject({ message: 'timeout' });
  });

  it('keeps the best-effort variant for display-only callers', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'timeout' } });
    await expect(fetchPreferences('user-1')).resolves.toEqual({ skills: [], targetRole: null, headline: null });
  });
});
