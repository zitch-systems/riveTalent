import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { htmlToText } from './send';

// Every message we send now ships a plain-text alternative derived from the
// HTML when the caller doesn't supply one. HTML-only bodies score badly with
// spam filters and render empty in text-only clients — and this domain's
// deliverability is load-bearing for signup confirmation and password reset.
describe('htmlToText', () => {
  it('strips markup and collapses whitespace', () => {
    expect(htmlToText('<div style="color:red">  Hello   <b>world</b>  </div>'))
      .toBe('Hello world');
  });

  it('keeps link destinations — a text part with no URLs is worse than none', () => {
    const out = htmlToText('<a href="https://remotejobs44.com/jobs">Browse Jobs</a>');
    expect(out).toContain('https://remotejobs44.com/jobs');
    expect(out).toContain('Browse Jobs');
  });

  it('does not repeat the URL when the label already is the URL', () => {
    const url = 'https://remotejobs44.com/auth/callback?token_hash=abc';
    expect(htmlToText(`<a href="${url}">${url}</a>`)).toBe(url);
  });

  it('turns block boundaries into line breaks', () => {
    expect(htmlToText('<p>One</p><p>Two</p>')).toBe('One\nTwo');
    expect(htmlToText('First<br>Second')).toBe('First\nSecond');
  });

  it('bullets list items', () => {
    expect(htmlToText('<ul><li>Alpha</li><li>Beta</li></ul>')).toBe('• Alpha\n• Beta');
  });

  it('drops head and style/script blocks rather than dumping their contents', () => {
    const html = '<head><title>x</title></head><style>.a{color:red}</style><p>Body</p>';
    expect(htmlToText(html)).toBe('Body');
  });

  it('decodes the entities our escapeHtml() introduces, so names read correctly', () => {
    // welcomeEmail() escapes the user-supplied name before splicing it in;
    // the text part must not show the raw entity to the recipient.
    expect(htmlToText('<p>Welcome, Ada &amp; Co!</p>')).toBe('Welcome, Ada & Co!');
    expect(htmlToText('<p>&quot;quoted&quot; &#39;and&#39; &lt;tagged&gt;</p>'))
      .toBe('"quoted" \'and\' <tagged>');
  });

  it('collapses runs of blank lines from nested block markup', () => {
    expect(htmlToText('<div><p>A</p></div><div><p></p></div><div><p>B</p></div>'))
      .toBe('A\n\nB');
  });

  it('trims indentation so table layouts do not leave space-only lines', () => {
    // Templates are indented table markup, so each `</tr>` newline is followed
    // by the next row's leading whitespace. Those lines are not empty — only
    // spaces — so without a per-line trim the blank-run collapse above skips
    // them and the text part comes out full of gaps.
    const html = `
      <table>
        <tr><td>A</td></tr>
        <tr><td>B</td></tr>
      </table>`;
    const out = htmlToText(html);
    expect(out).toBe('A\n\nB');
    // The real invariant: no line is whitespace-only. Such lines look blank
    // but defeat the \n{3,} collapse, so gaps grow without bound.
    expect(out.split('\n').every(l => l === l.trim())).toBe(true);
  });

  it('drops the hidden preheader block and its zero-width padding', () => {
    // The inbox-preview line is padded with ~30 joiner entities so the client
    // can't pull body copy in after it; left in, every text part would open
    // with that debris.
    const html = '<div data-preheader="1" style="display:none">Preview line&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div><p>Body</p>';
    expect(htmlToText(html)).toBe('Body');
  });
});

describe('sending', () => {
  const requests: Array<{ url: string; headers: Record<string, string>; body: any }> = [];
  let answers: Array<() => Response>;
  let mail: typeof import('./send');
  const person = (i: number) => ({ to: `p${i}@example.com`, subject: 'Hi', html: '<p>Hello</p>', headers: { 'List-Unsubscribe': `<https://x.test/${i}>` } });

  beforeEach(async () => {
    requests.length = 0;
    answers = [];
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubGlobal('fetch', async (url: string, init: any) => {
      requests.push({ url, headers: init.headers, body: JSON.parse(init.body) });
      return (answers.shift() ?? (() => Response.json({ data: [] })))();
    });
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    vi.resetModules();
    mail = await import('./send');
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });
  const finish = async <T>(work: Promise<T>) => { await vi.runAllTimersAsync(); return work; };

  it('puts up to 100 people in one request, each with their own headers and text', async () => {
    const accepted = await finish(mail.sendEmails(Array.from({ length: 250 }, (_, i) => person(i))));
    expect(accepted).toEqual(Array(250).fill(true));
    expect(requests.map(r => r.body.length)).toEqual([100, 100, 50]);
    expect(requests[2].url).toBe('https://api.resend.com/emails/batch');
    expect(requests[2].body[49]).toMatchObject({ to: ['p249@example.com'], text: 'Hello', headers: person(249).headers });
  });

  it('counts only the addresses that were refused as failed', async () => {
    answers = [() => Response.json({ data: [{ id: 'a' }], errors: [{ index: 1, message: 'Invalid `to` field' }] })];
    expect(await finish(mail.sendEmails([person(0), person(1), person(2)]))).toEqual([true, false, true]);
    expect(requests[0].headers['x-batch-validation']).toBe('permissive');
  });

  it('goes on with the next hundred when one request fails for good', async () => {
    answers = [() => new Response('no', { status: 422 })];
    const accepted = await finish(mail.sendEmails(Array.from({ length: 101 }, (_, i) => person(i))));
    expect(accepted.filter(Boolean)).toHaveLength(1);
    expect(accepted[100]).toBe(true);
  });

  it('tries again after a rate limit, with a key that stops a second copy', async () => {
    answers = [() => new Response('slow down', { status: 429, headers: { 'retry-after': '1' } })];
    expect(await finish(mail.sendEmail(person(0)))).toBe(true);
    expect(requests).toHaveLength(2);
    expect(requests[0].headers['Idempotency-Key']).toBeTruthy();
    expect(requests[1].headers['Idempotency-Key']).toBe(requests[0].headers['Idempotency-Key']);
  });

  it('reports failure when there is no key to send with', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    vi.resetModules();
    const { sendEmail } = await import('./send');
    expect(await sendEmail(person(0))).toBe(false);
    expect(requests).toEqual([]);
  });
});
