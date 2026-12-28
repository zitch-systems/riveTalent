import { readFile } from 'node:fs/promises';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

// A pretend member. Supabase in the browser and every /api/ai/* call are answered here.
const id = '11111111-2222-4333-8444-555555555555';
const email = 'member@example.test';
const member = { id, email, name: 'Chidera Example', role: 'user', plan: 'free', plan_expires_at: null, suspended: false, created_at: '2026-01-01T00:00:00.000Z' };

const profile = {
  name: 'Chidera Example', headline: 'Customer Support Representative', email: 'chidera@example.test', phone: '+234 800 000 0000',
  location: 'Lagos, Nigeria', country: 'Nigeria', linkedin: '', portfolio: '', summary: 'I am a hardworking individual looking for a remote role.',
  experience: [{ title: 'Customer Service Representative', company: 'Example Telecom', location: 'Lagos', start: 'March 2022', end: 'Present', bullets: ['Responsible for answering customers', 'Trained 3 new staff'] }],
  education: [{ qualification: 'B.Sc. Economics', school: 'Example University', start: '2015', end: '2019' }],
  projects: [], certificates: [], skills: ['Zendesk', 'Live chat', 'Email support'], languages: ['English'], years: 4, level: 'mid', field: 'operations',
  roles: ['Customer Support Representative'], searches: ['customer support'],
  strengths: ['You trained 3 new staff.'], fixes: ['Add results you can prove.'],
};
const job = (n: number, title: string, score: number, why: string, gap: string) => ({
  id: `${n}2345678-1234-4234-8234-123456789abc`, title, company: 'Hidden Company', companyHidden: true, logo: '?', location: 'Worldwide', locationStated: true,
  type: 'full-time', level: 'mid', category: 'other', salaryMin: null, salaryMax: null, currency: 'USD', posted: '2026-01-10T00:00:00Z', score, why: [why], gaps: [gap],
});
const matches = [
  job(1, 'Customer Support Specialist', 79, 'Your chat and email work matches this role.', 'Banking or fintech support.'),
  job(2, 'Billing Support Specialist', 73, 'You already help with billing and refunds.', 'SQL for customer reports.'),
];
const rebuild = {
  headline: 'Customer Support Specialist', summary: 'Support representative who answers billing questions by live chat and email.',
  experience: [{ bullets: ['Answer customers by live chat and email', 'Trained 3 new staff'] }], skills: ['Zendesk', 'Live chat'],
  changes: ['I moved your chat and email work to the top.'], questions: [{ about: 'Example Telecom', ask: 'Do you have response time figures?' }], missing: ['Basic SQL is not shown.'],
};
const letter = { subject: 'Application: Billing Support Specialist', text: 'Dear hiring team,\n\nI answer billing questions every day.\n\nWarm regards,\nChidera Example' };
const questions = [1, 2, 3, 4, 5, 6].map(n => `Practice question number ${n} about your support work?`);
const report = { summary: 'You gave short, relevant answers.', strengths: ['You stayed polite.'], practise: ['Give numbers.'], overall: 60 };

type Ai = { calls: { tool: string; body: string }[]; profile: object; limit?: string };

/** Signs the member in, with `memory` already kept by the browser. */
async function signIn(context: BrowserContext, baseURL: string, memory?: object): Promise<Ai> {
  const session = { access_token: 'x.y.z', refresh_token: 'none', token_type: 'bearer', expires_in: 86_400, expires_at: Math.floor(Date.now() / 1000) + 86_400, user: { id, email } };
  await context.addCookies([{ name: 'sb-127-auth-token', value: `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`, url: baseURL }]);
  await context.route('http://127.0.0.1:4800/**', (route) => {
    const request = route.request();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });
    const json = request.url().includes('/auth/v1/user') ? { id, email, email_confirmed_at: '2026-01-01', user_metadata: {}, app_metadata: {}, aud: 'authenticated' }
      : request.url().includes('/profiles') ? ((request.headers().accept ?? '').includes('object') ? member : [member]) : [];
    return route.fulfill({ headers: cors, json });
  });
  await context.route('**/api/profile', (route) => route.fulfill({ json: { profile: member } }));
  await context.addInitScript(([user, kept, key]) => {
    if (!localStorage.getItem('rj44-auth')) localStorage.setItem('rj44-auth', JSON.stringify({ state: { user, token: null }, version: 0 }));
    if (kept && !localStorage.getItem(key as string)) localStorage.setItem(key as string, JSON.stringify(kept));
  }, [{ id, email, name: member.name, plan: 'free', role: 'user', joinedAt: member.created_at }, memory ?? null, `rj44-rive:${id}`] as const);

  const ai: Ai = { calls: [], profile };
  await context.route('**/api/ai/**', (route) => {
    const tool = route.request().url().split('/api/ai/')[1];
    const body = route.request().postDataBuffer()?.toString() ?? '';
    ai.calls.push({ tool, body });
    if (ai.limit === tool) return route.fulfill({ status: 429, json: { error: 'You have used today’s free job match. Come back tomorrow, or get 20 a day with a Day Pass or Pro.', retryAt: new Date(Date.now() + 5 * 3_600_000 - 60_000).toISOString(), upgrade: true } });
    if (tool === 'read-cv') return route.fulfill({ json: { profile: ai.profile } });
    if (tool === 'match') return route.fulfill({ json: { matches } });
    if (tool === 'rebuild-cv') return route.fulfill({ json: { rebuild } });
    if (tool === 'cover-letter') return route.fulfill({ json: { letter } });
    if (tool !== 'mock-interview') return route.fulfill({ status: 500, json: { error: `Unexpected ${tool}` } });
    const n: number = JSON.parse(body).turns.length;
    return route.fulfill({ json: {
      feedback: n ? { score: 4, good: `Good point after answer ${n}.`, improve: 'Add a number.', example: 'I answer many chats a day.' } : null,
      next: n < 6 ? { question: questions[n], focus: 'support' } : null, report: n < 6 ? null : report,
    } });
  });
  return ai;
}

const seeded = { profile, matches, matchedAt: new Date().toISOString(), rebuild: null, interview: null };
const sent = (ai: Ai, tool: string) => ai.calls.filter(call => call.tool === tool);
const lastBody = (ai: Ai, tool: string) => JSON.parse(sent(ai, tool).at(-1)!.body);
const upload = async (page: Page) => {
  await expect(page.getByRole('button', { name: 'Upload my CV' })).toBeVisible();
  await page.locator('input[type=file]').setInputFiles({ name: 'chidera-cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% Chidera Example, chidera@example.test\n%%EOF\n') });
};
const matchList = (page: Page) => page.getByRole('heading', { name: '2 jobs that fit your CV' });

/** axe-core comes with the lint tools; only serious and critical findings fail. */
async function expectNoBarriers(page: Page, where: string) {
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const found = await page.evaluate(async () => {
    const { violations } = await (window as unknown as { axe: typeof import('axe-core') }).axe.run(document);
    return violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`);
  });
  expect.soft(found, `axe on ${where}`).toEqual([]);
}
async function expectNoSidewaysScroll(page: Page, where: string) {
  await page.setViewportSize({ width: 320, height: 640 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: `sideways scroll on ${where}` }).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 390, height: 844 });
}

test.use({ bypassCSP: true, viewport: { width: 390, height: 844 }, hasTouch: true, contextOptions: { reducedMotion: 'reduce' } });

test.describe('Rive AI and courses', () => {
  for (const who of ['visitor', 'member'] as const) {
    test(`phone bar has six tabs for a ${who}`, async ({ page, context, baseURL }) => {
      if (who === 'member') await signIn(context, baseURL!);
      await page.goto(who === 'member' ? '/jobs' : '/');
      const bar = page.getByRole('navigation', { name: 'Mobile navigation' });
      await expect(bar.getByRole('link')).toHaveText(who === 'member'
        ? ['Home', 'Jobs', 'Rive AI', 'Courses', 'Applied', 'Profile']
        : ['Home', 'Jobs', 'Rive AI', 'Courses', 'Guides', 'Log in']);
      for (const tab of await bar.getByRole('link').all()) expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      for (const [name, path, heading] of [['Rive AI', '/rive-ai', who === 'member' ? 'Rive AI' : 'Upload your CV. See the jobs that fit.'], ['Courses', '/courses', 'Free courses for remote work']]) {
        await bar.getByRole('link', { name }).click();
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
        await expect(bar.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
        await expect(bar.locator('[aria-current="page"]')).toHaveCount(1);
      }
    });
  }

  test('a visitor reads about Rive AI and cannot upload', async ({ page }) => {
    await page.goto('/rive-ai', { waitUntil: 'load' });
    await expect(page.getByRole('heading', { level: 1, name: 'Upload your CV. See the jobs that fit.' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Create a free account' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Upload my CV' })).toHaveCount(0);
    await expect(page.locator('input[type=file]')).toHaveCount(0);
  });

  test('an upload finds matching jobs that are still there after a reload', async ({ page, context, baseURL }) => {
    const ai = await signIn(context, baseURL!);
    await page.goto('/rive-ai');
    await upload(page);
    await expect(matchList(page)).toBeVisible();
    await expect(page.getByText(matches[0].why[0])).toBeVisible();
    await expect(page.getByText(matches[0].gaps[0])).toBeVisible();
    for (const [name, path] of [['View job', `/jobs/${matches[0].id}`], ['Rebuild CV', `/cv?job=${matches[0].id}`], ['Write letter', `/cover-letters?job=${matches[0].id}`], ['Practise', `/interview?job=${matches[0].id}`]]) {
      await expect(page.getByRole('link', { name, exact: true }).first()).toHaveAttribute('href', path);
    }
    await page.reload();
    await expect(matchList(page)).toBeVisible();
    await expect(page.getByText(matches[0].why[0])).toBeVisible();
    expect(ai.calls.map(call => call.tool)).toEqual(['read-cv', 'match']);
    expect(sent(ai, 'read-cv')[0].body).toContain('chidera-cv.pdf');
  });

  test('a CV without a country is asked for it before matching', async ({ page, context, baseURL }) => {
    const ai = await signIn(context, baseURL!);
    ai.profile = { ...profile, country: '' };
    await page.goto('/rive-ai');
    await upload(page);
    const country = page.getByLabel('Which country do you live in?');
    await expect(country).toBeVisible();
    expect(sent(ai, 'match')).toHaveLength(0);
    await country.fill('Ghana');
    await page.getByRole('button', { name: 'Find jobs that fit' }).click();
    await expect(matchList(page)).toBeVisible();
    await expect(page.getByText('Living in Ghana')).toBeVisible();
    expect(sent(ai, 'match')).toHaveLength(1);
    expect(lastBody(ai, 'match').profile.country).toBe('Ghana');
  });

  test('the daily limit says when to come back and keeps the CV', async ({ page, context, baseURL }) => {
    const ai = await signIn(context, baseURL!);
    ai.limit = 'match';
    await page.goto('/rive-ai');
    await upload(page);
    await expect(page.getByText('You have used today’s free job match.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'See the plans' })).toHaveAttribute('href', '/pricing');
    await expect.soft(page.getByRole('button', { name: 'Try again' }), 'no retry while the limit lasts').toHaveCount(0, { timeout: 2_000 });
    await expect.soft(page.getByText('You can use it again in 5 hours.'), 'the time the limit ends').toBeVisible({ timeout: 2_000 });
    await expect(page.getByRole('heading', { name: 'Chidera Example' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Chidera Example' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Find jobs that fit' })).toBeVisible();
    expect(sent(ai, 'read-cv')).toHaveLength(1);
  });

  test('a rebuilt CV can be used, undone and downloaded', async ({ page, context, baseURL }) => {
    const ai = await signIn(context, baseURL!, seeded);
    await page.goto(`/cv?job=${matches[0].id}`);
    const summary = page.getByLabel('Professional summary');
    await expect(summary).toHaveValue(profile.summary);
    await page.getByRole('button', { name: 'Rebuild my CV' }).click();
    await expect(page.getByText(rebuild.changes[0])).toBeVisible();
    expect(lastBody(ai, 'rebuild-cv').job).toEqual({ id: matches[0].id });
    await expect(summary).toHaveValue(profile.summary);
    await page.getByRole('button', { name: 'Use this version' }).click();
    await expect(summary).toHaveValue(rebuild.summary);
    await page.getByRole('button', { name: 'Go back to the old one' }).click();
    await expect(summary).toHaveValue(profile.summary);

    for (const [button, file, magic] of [['Download CV as PDF', 'Chidera Example CV.pdf', '%PDF'], ['Download CV as Word file', 'Chidera Example CV.docx', 'PK']]) {
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()]);
      expect(download.suggestedFilename()).toBe(file);
      expect((await readFile((await download.path())!)).subarray(0, magic.length).toString()).toBe(magic);
    }
  });

  test('a cover letter keeps its tone, edits and saved copy', async ({ page, context, baseURL }) => {
    const ai = await signIn(context, baseURL!, seeded);
    await page.goto(`/cover-letters?job=${matches[1].id}`);
    await page.getByText('Warm', { exact: true }).click();
    await expect(page.getByRole('radio', { name: 'Warm' })).toBeChecked();
    await page.getByRole('button', { name: 'Write my letter' }).click();
    const text = page.getByRole('textbox', { name: 'Letter text' });
    await expect(text).toHaveValue(letter.text);
    expect(lastBody(ai, 'cover-letter')).toMatchObject({ tone: 'Warm', job: { id: matches[1].id } });
    const edited = `${letter.text}\nP.S. I can start on Monday.`;
    await text.fill(edited);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Letter saved in this browser')).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: new RegExp(`^${matches[1].title}.*Saved`) }).click();
    await expect(text).toHaveValue(edited);
    expect(sent(ai, 'cover-letter')).toHaveLength(1);
  });

  test('a mock interview survives a reload and ends with a score', async ({ page, context, baseURL }) => {
    const ai = await signIn(context, baseURL!, seeded);
    await page.goto(`/interview?job=${matches[0].id}`);
    await page.getByRole('button', { name: 'Start the interview' }).click();
    for (let n = 1; n <= 6; n++) {
      await expect(page.getByRole('heading', { name: questions[n - 1] })).toBeVisible();
      await expect(page.getByText(`Question ${n} of 6`)).toBeVisible();
      if (n === 4) {
        await page.reload();
        await expect(page.getByRole('heading', { name: questions[3] })).toBeVisible();
        await expect(page.getByText('Question 4 of 6')).toBeVisible();
        expect(sent(ai, 'mock-interview')).toHaveLength(4);
      }
      await page.getByLabel('Your answer').fill(`My answer ${n}.`);
      await page.getByRole('button', { name: 'Send answer' }).click();
      if (n < 6) await expect(page.getByRole('region', { name: 'Feedback on your last answer' }).getByText(`Good point after answer ${n}.`)).toBeVisible();
    }
    await expect(page.getByRole('img', { name: '60% interview score' })).toBeVisible();
    await expect(page.getByText(report.summary)).toBeVisible();
    const turns = lastBody(ai, 'mock-interview').turns as { answer: string }[];
    expect(turns.map(turn => turn.answer)).toEqual([1, 2, 3, 4, 5, 6].map(n => `My answer ${n}.`));
    expect(sent(ai, 'mock-interview')).toHaveLength(7);
  });

  test('a second CV keeps the matches until there are new ones', async ({ page, context, baseURL }) => {
    const ai = await signIn(context, baseURL!, { profile, matches, matchedAt: '2026-01-10T00:00:00Z' });
    ai.limit = 'match';
    ai.profile = { ...profile, headline: 'Office Manager' };
    await page.goto('/rive-ai');
    await page.getByRole('button', { name: 'Change CV' }).click();
    await page.locator('input[type=file]').setInputFiles({ name: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
    await expect(page.getByText('Office Manager, 4 years of experience')).toBeVisible();
    await expect(page.getByText(/used today’s free job match/)).toBeVisible();
    await expect(page.getByText('Customer Support Specialist')).toBeVisible();
    await expect(page.getByText(/before you changed your CV/)).toBeVisible();
  });

  test('a newer upload never replaces the builder’s CV by itself', async ({ page, context, baseURL }) => {
    await signIn(context, baseURL!, { profile: { ...profile, headline: 'Office Manager' }, uploadIsNewer: true, matches });
    await context.addInitScript(([key, draft]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, draft); },
      [`rj44-cv-draft:${id}`, JSON.stringify({ name: 'Chidera Example', headline: 'My own headline', experience: [{ title: 'Agent', company: 'Example Bank', start: '2020', end: '2022', desc: 'Helped customers' }] })] as const);
    await page.goto('/cv');
    const headline = page.getByLabel(/headline/i).first();
    await expect(page.getByRole('heading', { name: 'You uploaded a newer CV' })).toBeVisible();
    await expect(headline).toHaveValue('My own headline');
    await page.getByRole('button', { name: 'Use the new one' }).click();
    await expect(headline).toHaveValue('Office Manager');
    // The matches were found with this CV, so they are not old.
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).matchesAreOld, `rj44-rive:${id}`)).toBe(false);
    await page.reload();
    await page.getByRole('button', { name: 'Swap back' }).click();
    await expect(headline).toHaveValue('My own headline');
    await expect(page.getByRole('heading', { name: 'Rebuild it with Rive AI' })).toBeFocused();
  });

  test('what was added to the CV while the rebuild waited is kept', async ({ page, context, baseURL }) => {
    await signIn(context, baseURL!, { profile });
    await page.goto('/cv');
    await page.getByRole('button', { name: 'Rebuild my CV' }).click();
    await expect(page.getByRole('heading', { name: /Your new CV/ })).toBeFocused();
    const skills = page.getByLabel(/skills/i).first();
    await skills.fill(`${await skills.inputValue()}, Intercom`);
    await page.getByRole('button', { name: 'Use this version' }).click();
    await expect(skills).toHaveValue('Zendesk, Live chat, Intercom');
    await page.getByRole('button', { name: 'Go back to the old one' }).click();
    await expect(skills).toHaveValue('Zendesk, Live chat, Email support, Intercom');
  });

  test('an unsaved letter and a half-written answer survive a reload', async ({ page, context, baseURL }) => {
    await signIn(context, baseURL!, { profile, matches });
    await page.goto(`/cover-letters?job=${matches[0].id}`);
    await page.getByRole('button', { name: 'Write my letter' }).click();
    await page.getByLabel('Letter text').fill('My own words');
    await page.reload();
    await expect(page.getByLabel('Letter text')).toHaveValue('My own words');
    await page.goto(`/interview?job=${matches[0].id}`);
    await page.getByRole('button', { name: 'Start the interview' }).click();
    await page.getByLabel('Your answer').fill('I started in 2022');
    await page.reload();
    await expect(page.getByLabel('Your answer')).toHaveValue('I started in 2022');
    await page.getByRole('button', { name: 'Send answer' }).click();
    await expect(page.getByText('Question 2 of 6')).toBeVisible();
    await expect(page.getByLabel('Your answer')).toHaveValue('');
    await page.getByRole('button', { name: 'End this interview' }).click();
    await page.getByRole('button', { name: 'Go on' }).click();
    await expect(page.getByText('Question 2 of 6')).toBeVisible();
  });

  test('a member can remove their CV', async ({ page, context, baseURL }) => {
    await signIn(context, baseURL!, { profile, matches });
    await page.goto('/rive-ai');
    await page.getByRole('button', { name: 'Remove my CV' }).click();
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Upload my CV' })).toBeVisible();
    expect(await page.evaluate(key => localStorage.getItem(key), `rj44-rive:${id}`)).toBeNull();
  });

  test('courses can be filtered, searched and opened safely', async ({ page }) => {
    await page.goto('/courses', { waitUntil: 'load' });
    const links = page.locator('main li h3 a');
    const sections = page.locator('main section[aria-labelledby^="field-"]');
    await expect(links.first()).toBeVisible();
    const all = await links.count();
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute('href', /^https:\/\//);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /\bnoopener\b/);
    }
    const chip = page.getByRole('group', { name: 'Course fields' }).getByRole('button', { name: 'Design', exact: true });
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/[?&]field=design(&|$)/);
    await expect(sections).toHaveCount(1);
    await expect(sections.getByRole('heading', { level: 2 })).toHaveText('Design');
    expect(await links.count()).toBeLessThan(all);

    await page.getByLabel('Search courses').fill('zzqqxx');
    await expect(page.getByRole('heading', { name: 'No courses match' })).toBeVisible();
    await expect(links).toHaveCount(0);
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(links).toHaveCount(all);
    await expect(page.getByLabel('Search courses')).toHaveValue('');
    await expect(page).not.toHaveURL(/field=/);
  });

  test('public pages have no serious barriers or sideways scroll', async ({ page }) => {
    for (const [path, heading] of [['/rive-ai', 'Upload your CV. See the jobs that fit.'], ['/courses', 'Free courses for remote work']]) {
      await page.goto(path, { waitUntil: 'load' });
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      await expectNoBarriers(page, path);
      await expectNoSidewaysScroll(page, path);
    }
  });

  test('member tools have no serious barriers or sideways scroll', async ({ page, context, baseURL }) => {
    await signIn(context, baseURL!, seeded);
    const check = async (where: string) => { await expectNoBarriers(page, where); await expectNoSidewaysScroll(page, where); };

    await page.goto('/rive-ai');
    await expect(matchList(page)).toBeVisible();
    await check('/rive-ai with matches');

    await page.goto(`/cv?job=${matches[0].id}`);
    await page.getByRole('button', { name: 'Rebuild my CV' }).click();
    await expect(page.getByRole('button', { name: 'Use this version' })).toBeVisible();
    await check('/cv with a rebuild');

    await page.goto(`/cover-letters?job=${matches[1].id}`);
    await page.getByRole('button', { name: 'Write my letter' }).click();
    await expect(page.getByRole('textbox', { name: 'Letter text' })).toHaveValue(letter.text);
    await check('/cover-letters with a letter');

    await page.goto(`/interview?job=${matches[0].id}`);
    await page.getByRole('button', { name: 'Start the interview' }).click();
    await expect(page.getByRole('heading', { name: questions[0] })).toBeVisible();
    await check('/interview with a question');
  });
});
