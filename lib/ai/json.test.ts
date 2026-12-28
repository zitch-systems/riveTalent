import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const row = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => ({ from: () => ({ select: () => ({ eq: async () => ({ data: [row.value], error: null }) }) }) }),
}));
vi.mock('@/lib/log', () => ({ logError: () => {}, logInfo: () => {}, logWarn: () => {} }));
const { completeJson, claudeShape, parseJson } = await import('./json');

const upstream = vi.fn();
const sent = (call: number) => JSON.parse(upstream.mock.calls[call][1].body);
const says = (text: string, stop_reason = 'end_turn') => Response.json({ content: [{ type: 'text', text }], stop_reason, usage: { input_tokens: 1, output_tokens: 1 } });
const schema = z.object({ name: z.string().max(5).transform(s => s.trim()), list: z.array(z.string()).max(3) });
const ask = (more = {}) => completeJson({ tool: 't', system: 's', prompt: 'p', schema, retryWaitMs: 0, ...more });

beforeEach(() => {
  row.value = { provider_id: 'claude', api_key: 'key', model: 'claude-sonnet-5-6' };
  upstream.mockReset(); vi.stubGlobal('fetch', upstream);
});
afterEach(() => vi.unstubAllGlobals());

describe('claudeShape', () => {
  it('keeps only what Claude accepts in a schema', () => {
    const shape = claudeShape(schema) as any;
    expect(JSON.stringify(shape)).not.toMatch(/maxLength|maxItems|\$schema/);
    expect(shape.additionalProperties).toBe(false);
    expect(shape.required).toEqual(['name', 'list']);
  });
});

describe('completeJson', () => {
  it('returns the checked answer and asks Claude for the shape', async () => {
    upstream.mockResolvedValue(says('{"name":" Ada ","list":["a"]}'));
    expect(await ask()).toEqual({ name: 'Ada', list: ['a'] });
    expect(sent(0).output_config.format.type).toBe('json_schema');
    expect(sent(0).output_config.effort).toBe('low');
  });

  it('sends files before the question', async () => {
    upstream.mockResolvedValue(says('{"name":"A","list":[]}'));
    await ask({ files: [{ mime: 'application/pdf', base64: 'QQ==' }, { mime: 'image/jpeg', base64: 'Qg==' }] });
    expect(sent(0).messages[0].content.map((b: any) => b.type)).toEqual(['document', 'image', 'text']);
  });

  it.each([
    ['broken JSON', () => says('{"name":')],
    ['the wrong shape', () => says('{"name":1}')],
    ['an answer that was cut off', () => says('{"name":"A","list":[]}', 'max_tokens')],
    ['a busy service', () => new Response('{}', { status: 529 })],
  ])('tries once more after %s', async (_name, first) => {
    upstream.mockResolvedValueOnce(first()).mockResolvedValueOnce(says('{"name":"B","list":[]}'));
    expect((await ask()).name).toBe('B');
    expect(upstream).toHaveBeenCalledTimes(2);
  });

  it('does not try again when the key is refused', async () => {
    upstream.mockResolvedValue(new Response('{}', { status: 401 }));
    await expect(ask()).rejects.toThrow('401');
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it('leaves the shape out for a model that does not know it, and says it in words', async () => {
    upstream.mockResolvedValueOnce(new Response('{}', { status: 400 })).mockResolvedValueOnce(says('```json\n{"name":"C","list":[]}\n```'));
    expect((await ask()).name).toBe('C');
    expect(sent(1).output_config?.format).toBeUndefined();
    expect(sent(1).system).toContain('JSON Schema');
  });

  it('works with another provider', async () => {
    row.value = { provider_id: 'openai', api_key: 'key', model: 'gpt-4o-mini' };
    upstream.mockResolvedValue(Response.json({ choices: [{ message: { content: 'Sure! {"name":"D","list":[]}' } }] }));
    expect((await ask({ files: [{ mime: 'image/png', base64: 'Qg==' }] })).name).toBe('D');
    expect(sent(0).messages[1].content[0].image_url.url).toBe('data:image/png;base64,Qg==');
  });

  it('says when no provider is switched on', async () => {
    row.value = { provider_id: 'claude', api_key: null };
    await expect(ask()).rejects.toThrow(/No AI provider/);
  });
});

it('parseJson finds the object in talk around it', () => {
  expect(parseJson('Here: {"a":1} ok')).toEqual({ a: 1 });
  expect(parseJson('nothing')).toBeNull();
});
