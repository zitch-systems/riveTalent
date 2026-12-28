import { afterEach, describe, expect, it, vi } from 'vitest';
import { askRive, jobInput, RiveProblem, whenAgain } from './client';

const answers = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })));
afterEach(() => vi.unstubAllGlobals());
const problem = (body: unknown, status: number) => { answers(body, status); return askRive('match', {}).then(() => { throw new Error('no problem'); }, (e: RiveProblem) => e); };

describe('askRive', () => {
  it('sends JSON or a form and gives the answer back', async () => {
    answers({ matches: [] });
    expect(await askRive('match', { profile: 1 })).toEqual({ matches: [] });
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect([url, init?.method, init?.body]).toEqual(['/api/ai/match', 'POST', '{"profile":1}']);
    const form = new FormData();
    await askRive('read-cv', form);
    expect(vi.mocked(fetch).mock.calls[1][1]?.body).toBe(form);
    expect(vi.mocked(fetch).mock.calls[1][1]?.headers).toBeUndefined();
  });
  it('passes on the reason, the time and the offer to upgrade', async () => {
    expect(await problem({ error: 'Used up', retryAt: '2026-12-29T10:00:00Z', upgrade: true }, 429)).toMatchObject({ message: 'Used up', retryAt: '2026-12-29T10:00:00Z', upgrade: true, signedOut: false });
    expect(await problem({ error: 'Sign in' }, 401)).toMatchObject({ signedOut: true });
  });
  it('has a sentence for answers that are not ours', async () => {
    expect((await problem('<html>504</html>', 504)).message).toMatch(/took too long/);
    expect((await problem('<html>413</html>', 413)).message).toMatch(/too big/);
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    expect((await askRive('match', {}).catch((e: RiveProblem) => e) as RiveProblem).message).toMatch(/connection/);
  });
});

it('jobInput needs a job, or a title and enough of the ad', () => {
  const ad = 'We need someone who answers customers by email and chat every day in Zendesk.';
  expect(jobInput({ from: 'none' })).toBeNull();
  expect(jobInput({ from: 'site', id: 'a', title: 'T' })).toEqual({ id: 'a' });
  expect(jobInput({ from: 'text', title: ' Agent ', company: '', description: ad })).toEqual({ title: 'Agent', company: '', description: ad });
  expect(jobInput({ from: 'text', title: 'Agent', company: '', description: 'Short' })).toBeNull();
  expect(jobInput({ from: 'text', title: '', company: '', description: ad })).toBeNull();
});

it('whenAgain says the time in words', () => {
  const now = new Date('2026-12-28T10:00:00Z');
  expect(whenAgain('2026-12-28T10:20:00Z', now)).toBe('in 20 minutes');
  expect(whenAgain('2026-12-29T09:00:00Z', now)).toBe('in 23 hours');
  expect(whenAgain('nonsense', now)).toBe('');
});
