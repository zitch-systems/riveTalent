import { beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { sendEmail, limit } = vi.hoisted(() => ({ sendEmail: vi.fn(), limit: vi.fn() }));
vi.mock('@/lib/email/send', () => ({ sendEmail }));
vi.mock('@/lib/rate-limit-shared', () => ({ sharedRateLimit: limit }));
import { POST } from './route';

const form = { name: 'Ada', email: 'ada@example.com', subject: 'Hi', message: 'Hello there' };
const send = (body: object) => POST(new NextRequest('https://x.test/api/contact', {
  method: 'POST', body: JSON.stringify(body), headers: { 'x-forwarded-for': '203.0.113.7' },
}));

beforeEach(() => {
  sendEmail.mockReset().mockResolvedValue(true);
  limit.mockReset().mockResolvedValue({ success: true, resetAt: Date.now() + 1000 });
});

it('sends the message, and replies go to the person', async () => {
  expect((await send(form)).status).toBe(200);
  expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ replyTo: 'ada@example.com' }));
});

it('limits each address and the whole day, without keeping the address itself', async () => {
  await send(form);
  const keys = limit.mock.calls.map(call => call[0]);
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe('contact:all');
  expect(keys[0]).not.toContain('203.0.113.7');

  limit.mockResolvedValue({ success: false, resetAt: Date.now() + 60_000 });
  const res = await send(form);
  expect(res.status).toBe(429);
  expect((await res.json()).error).toContain('hello@rivetalent.com');
  expect(sendEmail).toHaveBeenCalledTimes(1);
});

it('refuses a message that is too long instead of cutting it', async () => {
  expect((await send({ ...form, message: 'x'.repeat(2001) })).status).toBe(400);
  expect(sendEmail).not.toHaveBeenCalled();
});
