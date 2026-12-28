import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const row = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => ({ from: () => ({ select: () => ({ eq: async () => ({ data: [row.value], error: null }) }) }) }),
}));
vi.mock('@/lib/log', () => ({ logError: () => {}, logInfo: () => {} }));
const { claudeText, complete } = await import('./provider');

const upstream = vi.fn();
beforeEach(() => { upstream.mockReset(); vi.stubGlobal('fetch', upstream); });
afterEach(() => vi.unstubAllGlobals());

describe('complete', () => {
  it('runs a current Claude model when the admin has not typed one', async () => {
    row.value = { provider_id: 'claude', api_key: 'key', model: null };
    upstream.mockResolvedValue(Response.json({ content: [{ type: 'text', text: '{"ok":true}' }] }));
    expect(await complete({ system: 's', prompt: 'p' })).toBe('{"ok":true}');
    const { model } = JSON.parse(upstream.mock.calls[0][1].body);
    expect(model).toMatch(/^claude-/);
    // Retired on 30 November 2026, with every earlier model.
    expect(model).not.toMatch(/sonnet-4-5|opus-4-1|-4-20250514|claude-3/);
  });

  it('uses the model the admin typed', async () => {
    row.value = { provider_id: 'claude', api_key: 'key', model: 'claude-opus-5-6' };
    upstream.mockResolvedValue(Response.json({ content: [] }));
    await complete({ system: 's', prompt: 'p' });
    expect(JSON.parse(upstream.mock.calls[0][1].body).model).toBe('claude-opus-5-6');
  });
});

it('finds the answer after a thinking block', () => {
  expect(claudeText({ content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'a' }, { type: 'text', text: 'b' }] })).toBe('ab');
  expect(claudeText({})).toBe('');
});
