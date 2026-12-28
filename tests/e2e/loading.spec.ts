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

  test('the hero clocks are right before any of the page\'s code has loaded', async ({ page }) => {
    await page.route('**/_next/static/chunks/**/*.js', route => route.abort());
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const timeIn = (timeZone: string) => new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' })
      .format(new Date()).replace(/\s/g, '').toLowerCase();
    const clocks = page.locator('.rt-clock');
    await expect(clocks).toHaveCount(2);
    // Either side of a minute's turn is fine.
    for (const [i, zone] of ['Africa/Lagos', 'Europe/London'].entries()) {
      const before = timeIn(zone);
      const shown = (await clocks.nth(i).innerText()).replace(/\s/g, '').toLowerCase();
      expect([before, timeIn(zone)]).toContain(shown);
      await expect(clocks.nth(i)).toHaveCSS('opacity', '1');
    }
  });

  test('a page opened from the bottom of another starts at its top', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await page.locator('footer').getByRole('link', { name: 'About', exact: true }).click();
    await expect(page).toHaveURL(/\/about$/);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});
