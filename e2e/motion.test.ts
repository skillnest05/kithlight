import { expect, test, type Page } from '@playwright/test';

/** Where some of the moving sheets are now. */
const places = (page: Page) =>
  page.evaluate(() =>
    ['.cloud', '.crown.right', '.grass', '.flame'].map((name) => {
      const { x, y, width, height } = document.querySelector(name)!.getBoundingClientRect();
      return [x, y, width, height].map((n) => n.toFixed(2)).join(' ');
    }),
  );

test('the scenery moves, and one button stops it for good', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1500);
  const before = await places(page);
  await page.waitForTimeout(900);
  const after = await places(page);
  before.forEach((place, i) => expect(after[i]).not.toBe(place));

  await page.getByRole('button', { name: 'Stop the movement' }).click();
  const start = page.getByRole('button', { name: 'Start the movement' });
  await expect(start).toBeVisible();
  await page.waitForTimeout(200);
  const still = await places(page);
  await page.waitForTimeout(700);
  expect(await places(page)).toEqual(still);

  await page.reload();
  await expect(start).toBeVisible();
  await start.click();
  const moving = await places(page);
  await page.waitForTimeout(700);
  expect(await places(page)).not.toEqual(moving);
});

test('nothing moves for people who asked their device for less movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['/', '/demo?show=person&lang=en']) {
    await page.goto(path);
    await expect(page.locator('.scene, .begin').first()).toBeAttached();
    expect(
      await page.evaluate(
        () => document.getAnimations().filter((one) => one.playState === 'running').length,
      ),
    ).toBe(0);
  }
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Stop the movement' })).toBeHidden();
  await expect(page.locator('.bird').first()).toBeAttached();
});

test('scenes nobody sees rest', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.scene').first()).not.toHaveClass(/away/);
  await expect(page.locator('.at-dark')).toHaveClass(/away/);
  await page.locator('.foot').scrollIntoViewIfNeeded();
  await expect(page.locator('.at-dark')).not.toHaveClass(/away/);
  await expect(page.locator('.scene').first()).toHaveClass(/away/);
});

test('only movements that cost the device little are used', async ({ page }) => {
  await page.goto('/');
  const used = await page.evaluate(() => {
    const cheap = ['transform', 'translate', 'rotate', 'scale', 'opacity'];
    const kept = ['offset', 'computedOffset', 'easing', 'composite'];
    return document
      .getAnimations()
      .flatMap((one) => (one.effect as KeyframeEffect).getKeyframes())
      .flatMap((frame) => Object.keys(frame))
      .filter((name) => !cheap.includes(name) && !kept.includes(name));
  });
  expect(used).toEqual([]);
});
