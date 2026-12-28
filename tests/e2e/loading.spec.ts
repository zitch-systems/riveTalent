import { test, expect } from '@playwright/test';

test.describe('Loading', () => {
  // React marks content it will swap in later with <template id="B:0">. On a
  // page built ahead that means a visitor waits for something already finished.
  for (const path of ['/', '/pricing', '/jobs/country/nigeria', '/resources']) {
    test(`${path} arrives finished, not behind a loading screen`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      const html = await res.text();
      expect(html).toContain('<h1');
      expect(html).not.toContain('<template id="B:');
    });
  }

  test('a tap that beats the prefetch shows progress until the page arrives', async ({ page }) => {
    // Hold back everything the router asks for, like a very slow connection.
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.route(url => url.searchParams.has('_rsc'), async route => {
      await held;
      await route.continue().catch(() => {});
    });

    await page.goto('/');
    const line = page.locator('.rt-progress');
    await expect(line).toHaveCount(0);

    await page.locator('footer').getByRole('link', { name: 'About', exact: true }).click();
    await expect(line).toBeVisible();
    await expect(page).toHaveURL(/\/$/);

    release();
    await expect(page).toHaveURL(/\/about$/);
    await expect(line).toHaveCount(0);

    // Going back must not bring the line with it.
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await page.waitForTimeout(300);
    await expect(line).toHaveCount(0);
  });
});
