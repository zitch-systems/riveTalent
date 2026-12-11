import { describe, expect, it, vi } from 'vitest';
import { parseReversalEvent, reversePaystackCharge } from './reversal';

describe('parseReversalEvent', () => {
  it('ignores non-reversal events', () => {
    expect(parseReversalEvent({ event: 'charge.success', data: { reference: 'x' } })).toBeNull();
    expect(parseReversalEvent({ event: 'refund.pending', data: { transaction_reference: 'x' } })).toBeNull();
  });

  it('reads refund.processed defensively (string amount, nested reference, missing id)', () => {
    expect(parseReversalEvent({ event: 'refund.processed', data: { transaction_reference: 'T1', id: 9, amount: '50000' } }))
      .toEqual({ action: 'reverse', kind: 'refund', reference: 'T1', reversalKey: 'refund:9', amount: 50000 });
    expect(parseReversalEvent({ event: 'refund.processed', data: { transaction: { reference: 'T2' }, refund_reference: 'R2' } }))
      .toEqual({ action: 'reverse', kind: 'refund', reference: 'T2', reversalKey: 'refund:R2', amount: null });
    expect(parseReversalEvent({ event: 'refund.processed', data: { reference: 'T3', amount: 'abc' } }))
      .toEqual({ action: 'reverse', kind: 'refund', reference: 'T3', reversalKey: 'refund:T3:full', amount: null });
  });

  it('turns an unidentifiable refund into an ops alert, never a silent drop', () => {
    expect(parseReversalEvent({ event: 'refund.processed', data: { id: 1 } }))
      .toMatchObject({ action: 'alert', reason: 'missing_reference' });
  });

  it('only revokes a dispute resolved against the merchant', () => {
    const base = { id: 44, transaction: { reference: 'T9' } };
    expect(parseReversalEvent({ event: 'charge.dispute.create', data: base }))
      .toMatchObject({ action: 'alert', reason: 'dispute_opened', reference: 'T9', disputeId: '44' });
    expect(parseReversalEvent({ event: 'charge.dispute.remind', data: base })).toMatchObject({ action: 'ignore' });
    expect(parseReversalEvent({ event: 'charge.dispute.resolve', data: { ...base, resolution: 'declined' } }))
      .toMatchObject({ action: 'ignore', reason: 'dispute_won_by_merchant' });
    expect(parseReversalEvent({ event: 'charge.dispute.resolve', data: { ...base, resolution: 'auto-accepted' } }))
      .toEqual({ action: 'reverse', kind: 'chargeback', reference: 'T9', reversalKey: 'dispute:44', amount: null });
    expect(parseReversalEvent({ event: 'charge.dispute.resolve', data: { ...base, resolution: null } }))
      .toMatchObject({ action: 'alert', reason: 'dispute_resolution_unknown' });
  });
});

describe('reversePaystackCharge', () => {
  const action = { action: 'reverse' as const, kind: 'refund' as const, reference: 'T1', reversalKey: 'refund:1', amount: null };
  it('calls the atomic RPC and throws on error so the webhook retries', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { status: 'reversed' }, error: null });
    await expect(reversePaystackCharge({ rpc } as any, action)).resolves.toEqual({ status: 'reversed' });
    expect(rpc).toHaveBeenCalledWith('reverse_paystack_charge', {
      p_reference: 'T1', p_reversal_key: 'refund:1', p_kind: 'refund', p_amount: null,
    });
    const failing = vi.fn().mockResolvedValue({ data: null, error: { message: 'down' } });
    await expect(reversePaystackCharge({ rpc: failing } as any, action)).rejects.toThrow('Payment reversal failed');
  });
});
