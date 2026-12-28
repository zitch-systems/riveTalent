import { test, expect, type Page } from '@playwright/test';

// A busy phone reports what is on screen late and in one go, oldest sighting
// first. This makes every report arrive like that.
async function reportSightingsLate(page: Page) {
  await page.addInitScript(() => {
    const Native = window.IntersectionObserver;
    window.IntersectionObserver = class extends Native {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        const waiting: IntersectionObserverEntry[] = [];
        let timer = 0;
        super((entries, observer) => {
          waiting.push(...entries);
          window.clearTimeout(timer);
          timer = window.setTimeout(() => callback(waiting.splice(0), observer), 800);
        }, options);
      }
    };
  });
}

test.describe('320px mobile audit', () => {
  test.use({ viewport: { width: 320, height: 800 } });

  test('primary public pages do not overflow the viewport', async ({ page }) => {
    for (const path of ['/', '/jobs', '/pricing', '/resources', '/salary-guide', '/login', '/register']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const overflow = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} horizontal overflow`).toBeLessThanOrEqual(1);
    }
  });

  // The page can clip a too-wide hero (overflow-x hidden) without growing the
  // document, so the scrollWidth check above would not notice. Measure the
  // hero's own boxes instead.
  test('landing hero heading and search fit inside 320px', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const heading = page.getByRole('heading', { level: 1 });
    const search = page.locator('#hero-search');
    await expect(heading).toBeVisible();
    await expect(search).toBeVisible();
    const width = await page.evaluate(() => window.innerWidth);
    for (const [name, locator] of [['h1', heading], ['#hero-search', search]] as const) {
      const right = await locator.evaluate((element) => element.getBoundingClientRect().right);
      expect(right, `${name} right edge`).toBeLessThanOrEqual(width);
    }
  });

  // Nobody should pay data for a video they never see.
  test('the closing sea loads on arrival, only for this screen and theme, and never with reduced motion', async ({ page }) => {
    const clips = new Set<string>();
    page.on('request', (request) => { if (request.url().endsWith('.mp4')) clips.add(request.url().split('/').pop()!); });
    const closing = page.getByRole('heading', { name: /Keep the view/ });
    const pause = page.getByRole('region', { name: /Keep the view/ }).getByRole('button', { name: 'Pause animations' });

    await page.goto('/', { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    expect([...clips]).toEqual([]);

    // Scroll only once the page is live: the sighting from before the scroll
    // and the one after it must arrive together.
    await reportSightingsLate(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('header button[aria-label^="Switch to"] svg')).toBeVisible();
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await closing.scrollIntoViewIfNeeded();
    await expect(pause).toBeVisible();
    const box = await pause.boundingBox();
    expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
    expect([...clips]).toEqual([expect.stringMatching(/^closing-sea-day-phone\./)]);

    // The other theme shows its own clip. The one it hides fetches nothing.
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect.poll(() => clips.size).toBe(2);
    await page.waitForTimeout(1500);
    expect([...clips]).toEqual([expect.anything(), expect.stringMatching(/^closing-sea-night-phone\./)]);

    clips.clear();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/', { waitUntil: 'load' });
    await closing.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    expect([...clips]).toEqual([]);
    await expect(pause).toHaveCount(0);
  });

  test('the city behind the headline has no gap, and its colours keep the text readable in both themes', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    // On a phone the clouds end above the small text and the search field.
    const smallText = (await page.locator('#hero-title + p').boundingBox())!;
    for (const cloud of await page.locator('.rt-city-cloud').all()) {
      const box = await cloud.boundingBox(); // null when it is not shown
      expect(box ? box.y + box.height : 0).toBeLessThanOrEqual(smallText.y);
    }

    await page.setViewportSize({ width: 2560, height: 900 });
    // The copies of a strip join up, and at the end of its way it still covers the screen.
    const strips = await page.locator('.rt-city-strip').evaluateAll((all) => all.map((strip) => {
      const length = parseFloat((strip as SVGElement).style.getPropertyValue('--length'));
      const copies = [...strip.querySelectorAll('use')];
      const [first, second] = copies.map((copy) => copy.getBoundingClientRect().left);
      return { joins: Math.abs(second - first - length) < 0.1, covers: Math.min(strip.clientWidth, copies.length * length) >= window.innerWidth + length };
    }));
    expect(strips).toEqual(Array(3).fill({ joins: true, covers: true }));

    for (const theme of ['light', 'dark']) {
      await page.evaluate((choice) => localStorage.setItem('theme', choice), theme);
      await page.reload({ waitUntil: 'load' });
      await expect(page.locator('html')).toHaveClass(new RegExp(theme));
      const lowest = await page.evaluate(() => {
        const luminance = (colour: string) => {
          const [r, g, b] = colour.match(/[\d.]+/g)!.map((part) => Number(part) / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const city = document.querySelector('.rt-city')!;
        const grounds = [getComputedStyle(city).backgroundColor, ...[...city.querySelectorAll('.rt-city-strip, .rt-city-cloud')].map((part) => getComputedStyle(part).fill), getComputedStyle(city.querySelector('.rt-city-windows')!).stroke];
        const texts = [...city.parentElement!.querySelectorAll('h1, h1 + p, [aria-live], [aria-live] + a')].map((text) => getComputedStyle(text).color);
        const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        return { grounds: grounds.length, texts: texts.length, ratio: Math.min(...texts.flatMap((text) => grounds.map((ground) => ratio(luminance(text), luminance(ground))))) };
      });
      expect(lowest).toMatchObject({ grounds: 8, texts: 4 });
      expect(lowest.ratio, theme).toBeGreaterThanOrEqual(4.5);
    }
  });

  // Whatever keeps moving needs a way to stop it (WCAG 2.2.2).
  test('one switch stops everything that keeps moving, and the choice is remembered', async ({ page }) => {
    // On screen only: what is scrolled away stands still and is skipped by the browser.
    const moving = () => page.evaluate(() => [
      ...document.getAnimations().filter((one) => {
        const { target } = one.effect as KeyframeEffect;
        return one.playState === 'running' && one.effect!.getComputedTiming().iterations === Infinity && target!.checkVisibility({ contentVisibilityAuto: true });
      }).map((one) => (one as CSSAnimation).animationName),
      ...[...document.querySelectorAll('video')].filter((video) => !video.paused).map(() => 'video'),
    ]);
    await page.goto('/', { waitUntil: 'load' });
    expect(await moving()).toEqual(expect.arrayContaining(['rtTurnLeft', 'rtTurnRight', 'rtPass', 'rtDrift']));
    const otherTab = await page.context().newPage();
    await otherTab.goto('/', { waitUntil: 'load' });

    await page.getByRole('heading', { name: /Keep the view/ }).scrollIntoViewIfNeeded();
    await expect.poll(moving).toContain('video');
    await page.getByRole('contentinfo').scrollIntoViewIfNeeded();
    await expect.poll(moving).toContain('rtSpin');
    // The switch wraps to its own row on a narrow phone, clear of the links.
    const covered = await page.getByRole('contentinfo').getByRole('link', { name: /^(Privacy|Terms)/ }).evaluateAll((links) => links.filter((link) => {
      link.scrollIntoView({ block: 'center', behavior: 'instant' });
      const box = link.getBoundingClientRect();
      return [0.1, 0.9].some((part) => !link.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height * part)));
    }).map((link) => link.textContent));
    expect(covered).toEqual([]);
    await page.getByRole('contentinfo').getByRole('button', { name: 'Pause animations' }).press('Enter');
    await expect(page.getByRole('button', { name: 'Play animations' })).toHaveCount(2);
    expect(await moving()).toEqual([]);
    await expect(otherTab.getByRole('contentinfo').getByRole('button', { name: 'Play animations' })).toBeAttached();
    await otherTab.close();

    // Remembered from the first moment, before any of the page's code arrives.
    await page.route('**/_next/static/**/*.js', (route) => route.abort());
    await page.reload({ waitUntil: 'load' });
    expect(await moving()).toEqual([]);
    await page.unroute('**/_next/static/**/*.js');
    await page.reload({ waitUntil: 'load' });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    expect(await moving()).toEqual([]);
    const closing = page.getByRole('region', { name: /Keep the view/ });
    const play = closing.getByRole('button', { name: 'Play animations' });
    await play.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    expect(await moving()).toEqual([]);
    await play.press('Enter');
    await expect(closing.getByRole('button', { name: 'Pause animations' })).toBeFocused();
    await expect.poll(moving).toContain('video');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/', { waitUntil: 'load' });
    expect(await moving()).toEqual([]);
  });

  test('jobs mobile filters use full-width rows and 44px targets', async ({ page }) => {
    await page.goto('/jobs', { waitUntil: 'domcontentloaded' });

    const controls = [
      page.getByRole('combobox', { name: 'Sort jobs' }),
      page.getByRole('button', { name: 'Filters' }),
      page.getByRole('button', { name: 'Remote', exact: true }),
      page.getByRole('button', { name: 'All Jobs' }).last(),
    ];

    for (const control of controls) {
      await expect(control).toBeVisible();
      const height = await control.evaluate((element) =>
        element.getBoundingClientRect().height,
      );
      expect(height).toBeGreaterThanOrEqual(44);
    }

    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('the Apply bar follows once the job page button is out of view', async ({ page }) => {
    await page.goto('/jobs', { waitUntil: 'domcontentloaded' });
    const job = await page.getByRole('article').first().getByRole('link', { name: /^View / }).getAttribute('href');
    await reportSightingsLate(page);
    await page.goto(job!, { waitUntil: 'load' });

    // Scroll only once the page has seen the button in view: that sighting and
    // the one after the scroll must arrive together.
    await expect(page.getByRole('button', { name: 'Log in to apply' }).first()).toBeVisible();
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const bar = page.getByRole('button', { name: 'Save job' });
    await expect(bar).toHaveCount(0);
    await page.getByRole('button', { name: /apply/i }).first().evaluate((button) => window.scrollBy(0, button.getBoundingClientRect().bottom + 40));
    await expect(bar).toBeInViewport();
  });

  test('job cards use sibling links and buttons with keyboard-operable anonymous actions', async ({ page }) => {
    await page.goto('/jobs', { waitUntil: 'domcontentloaded' });

    const firstCard = page.getByRole('article').first();
    await expect(firstCard).toBeVisible();
    await expect(firstCard.getByRole('link', { name: /^View / })).toHaveCount(1);
    await expect(firstCard.locator('a button, button a')).toHaveCount(0);

    const save = firstCard.getByRole('button', { name: /save job/i });
    await save.focus();
    await expect(save).toBeFocused();
    await save.press('Enter');
    await expect(page.getByRole('dialog')).toContainText('Log in to Apply');
    await page.getByRole('button', { name: 'Close dialog' }).press('Enter');

    const apply = firstCard.getByRole('button', { name: /subscribe|apply/i });
    await apply.focus();
    await expect(apply).toBeFocused();
    await apply.press('Enter');
    await expect(page.getByRole('dialog')).toContainText('Log in to Apply');
  });
});
