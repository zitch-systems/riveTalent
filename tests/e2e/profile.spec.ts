import { expect, test } from '@playwright/test';

// A pretend member: the page asks our own API, which answers from here.
const member = {
  id: '11111111-2222-4333-8444-555555555555', email: 'member@example.test', name: 'Test Member', role: 'user', plan: 'free',
  plan_expires_at: null, suspended: false, created_at: '2026-01-01T00:00:00.000Z', profile_completion: 40, target_role: null, cv_text: null, cv_url: null,
};

test.beforeEach(async ({ context, baseURL }) => {
  const session = { access_token: 'x.y.z', refresh_token: 'none', token_type: 'bearer', expires_in: 86_400, expires_at: Math.floor(Date.now() / 1000) + 86_400, user: { id: member.id, email: member.email } };
  await context.addCookies([{ name: 'sb-127-auth-token', value: `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`, url: baseURL! }]);
});

test.describe('Member profile', () => {
  test('shows the saved name on every visit and keeps what is typed early', async ({ page }) => {
    let release = () => {};
    let held: Promise<void> | undefined;
    await page.route('**/api/profile', async (route) => { await held; await route.fulfill({ json: { profile: member } }); });
    const name = page.getByLabel('Full name');
    const unsaved = page.getByText('Unsaved changes');

    // The second time the browser already remembers the member.
    for (const visit of ['first visit', 'reload']) {
      await page.goto('/profile', { waitUntil: 'load' });
      await expect(name, visit).toHaveValue('Test Member');
      await expect(unsaved, visit).toBeHidden();
    }

    // Coming back from another page, the form is there before the answer is.
    // What somebody types meanwhile stays, and can be saved.
    await page.getByRole('link', { name: /^Jobs$|^Browse jobs$/ }).locator('visible=true').first().click();
    await page.waitForURL('**/jobs');
    held = new Promise((resolve) => { release = resolve; });
    const answered = page.waitForResponse('**/api/profile');
    await page.goBack();
    await expect(name).toHaveValue('Test Member');
    await expect(unsaved).toBeHidden();
    await name.fill('New Name');
    release();
    await (await answered).finished();
    await page.waitForTimeout(300);
    await expect(name).toHaveValue('New Name');
    await expect(unsaved).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  });
});
