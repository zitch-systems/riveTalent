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

  test('people look out from behind the rings and greet the way it is done in the chosen city', async ({ page }) => {
    // On a slow phone somebody picks a city before the page's code has arrived.
    let arrive = () => {};
    const code = new Promise<void>((done) => { arrive = done; });
    await page.route('**/_next/static/**/*.js', async (route) => { await code; await route.continue(); });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Live in').selectOption('accra');
    arrive();
    await expect(page.locator('.rt-person-left .rt-hello')).toHaveText('Akwaaba!');
    await page.getByLabel('Team in').selectOption('nairobi');
    await expect(page.locator('.rt-person-right .rt-hello')).toHaveText('Habari!');
    // Of the two, somebody from the new city is the first to look over the edge.
    const first = await page.waitForFunction(() => {
      const edge = document.querySelector('.rt-rings')!.getBoundingClientRect().top - 30;
      return ['right', 'left'].find((side) => document.querySelector(`.rt-person-${side} .rt-peek`)!.getBoundingClientRect().top < edge);
    });
    expect(await first.jsonValue()).toBe('right');

    // The longest greeting stays on the screen and off the search field, whoever says it.
    const field = (await page.getByRole('search').boundingBox())!;
    const bubbles = await page.locator('.rt-hello').evaluateAll((all) => all.map((bubble) => {
      bubble.firstChild!.textContent = 'Apa khabar?';
      const [saying] = bubble.getAnimations();
      const { delay, duration } = saying.effect!.getComputedTiming();
      saying.pause();
      saying.currentTime = Number(delay) + Number(duration) / 10;
      const { left, right, top, width } = bubble.getBoundingClientRect();
      return { left, right, top, width };
    }));
    expect(bubbles).toHaveLength(3);
    for (const { left, right, top, width } of bubbles) {
      expect(width).toBeGreaterThan(80);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(320);
      expect(top).toBeGreaterThan(field.y + field.height);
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
    // Standing still, two people look out and one of them says hello.
    const greeted = async () => {
      const people = page.locator('.rt-peek').filter({ visible: true });
      await expect(people).toHaveCount(2);
      const edge = (await page.locator('.rt-rings').boundingBox())!.y - 30;
      for (const person of await people.all()) expect((await person.boundingBox())!.y).toBeLessThan(edge);
      await expect(page.locator('.rt-hello').filter({ visible: true })).toHaveCount(1);
    };
    await page.goto('/', { waitUntil: 'load' });
    await expect.poll(moving).toEqual(expect.arrayContaining(['rtTurnLeft', 'rtTurnRight', 'rtPeek', 'rtPeekShort', 'rtSay']));
    const otherTab = await page.context().newPage();
    await otherTab.goto('/', { waitUntil: 'load' });

    await page.getByRole('heading', { name: /Keep the view/ }).scrollIntoViewIfNeeded();
    await expect.poll(moving).toContain('video');
    await expect(page.locator('.rt-peek')).toHaveCount(0);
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
    await greeted();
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
    await greeted();
    expect(await moving()).toEqual([]);
  });

  // The owner wants the logo to move wherever it is shown, also while someone reads.
  test('the logo turns every few seconds wherever it is shown', async ({ page }) => {
    // One word for every logo on screen. The big mark behind the footer turns with its box instead.
    const logos = () => page.evaluate(() => {
      const turns = new Map(document.getAnimations().filter((one) => one.playState === 'running')
        .map((one) => [(one.effect as KeyframeEffect).target, Number(one.effect!.getComputedTiming().duration)]));
      return [...document.querySelectorAll('svg:is([viewBox="0 0 59 39"], [viewBox="13.542 9.375 763.758 82.625"])')].filter((logo) => {
        const { top, bottom } = logo.getBoundingClientRect();
        return bottom > 0 && top < innerHeight && logo.checkVisibility({ visibilityProperty: true }) && !logo.closest('.rt-wheel');
      }).map((logo) => {
        const [left, right] = [...logo.querySelectorAll('path')].map((ring) => turns.get(ring) ?? 0);
        return !left || !right ? 'still' : Math.max(left, right) > 5000 ? 'seldom' : 'often';
      });
    });

    for (const [path, onTop] of Object.entries({ '/': 1, '/jobs': 1, '/login': 1, '/blog/remote-job-interview-tips': 2 })) {
      await page.goto(path, { waitUntil: 'load' });
      // A short page shows its footer at once, with one more logo.
      await expect.poll(async () => (await logos()).slice(0, onTop), path).toEqual(Array(onTop).fill('often'));
      await expect.poll(async () => {
        await page.getByRole('contentinfo').evaluate((footer) => footer.scrollIntoView({ behavior: 'instant' }));
        return logos();
      }, `end of ${path}`).toEqual(['often', 'often', 'often']); // header, footer and the Rive AI tab
    }

    // On paper, here for an article, the links are always locked.
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect.poll(logos).toEqual(['still']);
    await page.emulateMedia({ media: null });

    // The way back to the app has no pause button: there the logo turns once after loading.
    await page.clock.install();
    await page.goto('/mobile/payment-return', { waitUntil: 'load' });
    await expect.poll(logos).toEqual(['often']);
    await page.clock.fastForward(4000);
    await expect(page.getByText('Opening the RiveTalent AI app…')).toBeHidden();
    await expect.poll(logos).toEqual(['often']);
    await expect.poll(logos, { timeout: 15_000 }).toEqual(['still']);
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
