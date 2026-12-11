// M8: the app must never show a referral code that doesn't exist server-side.
// profiles.referral_code isn't app-writable, so the old "generate and persist a
// fallback" path silently failed and the user shared a dead code.
const mockMaybeSingle = jest.fn();
const mockUpdate = jest.fn();

jest.mock('./supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: (...args: unknown[]) => mockMaybeSingle(...args) }) }),
      update: (...args: unknown[]) => {
        mockUpdate(...args);
        return { eq: async () => ({ error: { message: 'permission denied for column referral_code' } }) };
      },
    }),
  },
}));
jest.mock('@/store/app', () => ({ useAppStore: jest.fn() }));

import { fetchReferralCode } from './referrals';

beforeEach(() => {
  mockMaybeSingle.mockReset();
  mockUpdate.mockReset();
});

describe('fetchReferralCode', () => {
  it('returns the stored code', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { referral_code: 'K7PQ2MX' }, error: null });
    await expect(fetchReferralCode('user-1')).resolves.toBe('K7PQ2MX');
  });

  it('returns null — and writes nothing — when the profile has no code', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { referral_code: null }, error: null });
    await expect(fetchReferralCode('11111111-aaaa')).resolves.toBeNull();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('throws instead of inventing a code when the read fails', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'network' } });
    await expect(fetchReferralCode('11111111-aaaa')).rejects.toMatchObject({ message: 'network' });
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
