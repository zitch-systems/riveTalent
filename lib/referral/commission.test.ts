import { beforeEach, describe, expect, it, vi } from 'vitest';

const logs: Array<{ level: string; entry: Record<string, unknown> }> = [];
vi.mock('@/lib/log', () => ({
  logInfo: (entry: Record<string, unknown>) => logs.push({ level: 'info', entry }),
  logWarn: (entry: Record<string, unknown>) => logs.push({ level: 'warn', entry }),
  logError: (entry: Record<string, unknown>) => logs.push({ level: 'error', entry }),
}));

const { recordReferralCommission } = await import('./commission');

beforeEach(() => { logs.length = 0; });

describe('recordReferralCommission', () => {
  it('derives the commission from the ledger via the idempotent RPC, keyed on the reference', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { recorded: true, agent_id: 'a', commission: 299.9 }, error: null });
    const from = vi.fn();
    await recordReferralCommission({ rpc, from } as any, {
      referredUserId: 'u', plan: 'pro', billing: 'monthly', amount: 2999, currency: 'NGN', reference: 'ref_1',
    });
    expect(rpc).toHaveBeenCalledWith('record_referral_commission', { p_reference: 'ref_1' });
    // No direct table writes: a second caller can never double-record.
    expect(from).not.toHaveBeenCalled();
  });

  it('never throws, and logs RPC failures instead of swallowing them', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    await expect(recordReferralCommission({ rpc } as any, { referredUserId: 'u', reference: 'ref_2' })).resolves.toBeUndefined();
    expect(logs.some(l => l.level === 'error' && l.entry.event === 'referral.commission_rpc_failed')).toBe(true);

    const throwing = vi.fn().mockRejectedValue(new Error('network'));
    await expect(recordReferralCommission({ rpc: throwing } as any, { referredUserId: 'u', reference: 'ref_3' })).resolves.toBeUndefined();
  });

  it('is a logged no-op without a reference', async () => {
    const rpc = vi.fn();
    await recordReferralCommission({ rpc } as any, { referredUserId: 'u', reference: null });
    expect(rpc).not.toHaveBeenCalled();
    expect(logs.some(l => l.level === 'warn')).toBe(true);
  });
});
