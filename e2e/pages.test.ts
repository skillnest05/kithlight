import { expect, test, type Page } from '@playwright/test';
import { isClean } from './clean.ts';

const PAGES = [
  '/',
  '/hi',
  '/as',
  '/bn',
  '/ne',
  '/start',
  '/worker',
  '/how-it-works',
  '/privacy',
  '/not-here',
];
const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

for (const path of PAGES)
  test(`${path} is accessible and fits, also on a very small phone`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await isClean(page);
    expect(await fits(page)).toBe(true);
    await page.setViewportSize({ width: 320, height: 640 });
    expect(await fits(page)).toBe(true);
    expect(problems).toEqual([]);
  });

test('the first page says who made it, and speaks', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Made by SKILLNEST' })).toHaveAttribute(
    'href',
    'https://skillnest-beige.vercel.app',
  );
  const sample = page.getByRole('button', { name: 'Listen to a sample' });
  const loaded = page.waitForResponse(/voice\/en\/morning\.mp3/);
  await sample.click();
  expect((await loaded).ok()).toBe(true);
  await expect(sample).toHaveAttribute('aria-pressed', 'true');
  await sample.click();
  await expect(sample).toHaveAttribute('aria-pressed', 'false');
});

test('search engines find every language', async ({ page, request }) => {
  await page.goto('/as');
  await expect(page.locator('.site')).toHaveAttribute('lang', 'as');
  await expect(page.locator('link[rel=alternate][hreflang]')).toHaveCount(6);
  const map = await (await request.get('/sitemap.xml')).text();
  for (const path of ['/hi', '/as', '/bn', '/ne', '/demo', '/privacy'])
    expect(map).toContain(`${path}</loc>`);
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap');
});

test('nothing is loaded from other sites, and the rules for the browser are strict', async ({
  page,
}) => {
  const others: string[] = [];
  page.on('request', (request) => {
    if (!/^(http:\/\/localhost|data:|blob:)/.test(request.url())) others.push(request.url());
  });
  const answer = await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(others).toEqual([]);
  const headers = answer!.headers();
  expect(headers['content-security-policy']).toContain("connect-src 'self'");
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-powered-by']).toBeUndefined();
});
