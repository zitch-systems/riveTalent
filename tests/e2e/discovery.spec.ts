import { test, expect } from '@playwright/test';

test('home search carries keywords and country into both result views', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Search jobs' }).fill('software engineer');
  await page.getByLabel('Hiring location').selectOption('nigeria');
  await page.getByRole('button', { name: 'Search jobs' }).click();
  await expect(page).toHaveURL(/\/jobs\?/);
  await expect(page.getByRole('searchbox', { name: 'Search jobs' })).toHaveValue('software engineer');
  await expect(page.getByRole('button', { name: 'Remove Nigeria filter' })).toBeVisible();
  await page.getByRole('link', { name: 'List view' }).click();
  await expect(page.getByRole('link', { name: 'List view' })).toHaveAttribute('aria-current', 'true');
  const params = new URL(page.url()).searchParams;
  expect(params.get('q')).toBe('software engineer');
  expect(params.get('country')).toBe('nigeria');
  await page.getByRole('link', { name: 'Grid view' }).click();
  await expect(page.getByRole('link', { name: 'Grid view' })).toHaveAttribute('aria-current', 'true');
});

test('keyboard search and duplicate parameters resolve consistently', async ({ page }) => {
  await page.goto('/jobs?q=design&q=second');
  const search = page.getByRole('searchbox', { name: 'Search jobs' });
  await expect(search).toHaveValue('design');
  await search.fill('support');
  await search.press('Enter');
  await expect(page).toHaveURL(/q=support/);
  await expect(page.getByRole('heading', { name: 'Results for "support"' })).toBeVisible();
});

test('a signed-out visitor can start free and a return URL cannot confirm payment', async ({ page }) => {
  await page.goto('/pricing?success=1&plan=pro');
  await expect(page.getByText(/couldn’t confirm your plan/)).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/payment successful|pro plan is active/i)).toHaveCount(0);
  await page.getByRole('button', { name: 'Start Free' }).click();
  await expect(page).toHaveURL(/\/register/);
});

test('Escape closes the mobile navigation and restores focus', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Toggle menu' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(page.locator('#mobile-links')).toBeHidden();
});
