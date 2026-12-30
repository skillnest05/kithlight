import { expect, test, type Page } from '@playwright/test';
import { isClean } from './clean.ts';
import { section } from './menu.ts';

const open = async (page: Page, language = 'en') => {
  await page.goto(`/demo?show=person&lang=${language}`);
  await page.locator('.begin').click();
  await expect(page.locator('.p-menu')).toBeVisible();
};
const play = async (page: Page, name: string) => {
  await page.getByRole('button', { name: /^Play/ }).click();
  await page.locator('.p-list .p-card', { hasText: name }).click();
};

for (const name of ['Who is this?', 'What comes next', 'Which one is it?'])
  test(`${name} can be played to the end`, async ({ page }) => {
    await open(page);
    await play(page, name);
    await isClean(page);
    const ending = page.locator('.ending');
    for (let round = 0; round < 12 && !(await ending.isVisible()); round++) {
      const show = page.getByRole('button', { name: 'Show me' });
      await expect(show.or(ending)).toBeVisible({ timeout: 30_000 });
      if (await ending.isVisible()) break;
      await show.click();
      await page.locator('.option.right').click();
      await expect(show).toBeHidden();
    }
    await expect(ending).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Home' }).click();
    await expect(page.locator('.p-menu')).toBeVisible();
  });

test('pairs always end well, even after misses', async ({ page }) => {
  await open(page);
  await play(page, 'Matching pairs');
  const cells = page.locator('.board .cell');
  await expect(cells.first()).toBeVisible();
  await isClean(page);
  // Turns all cards round one by one and remembers them.
  for (let first = 0; first < (await cells.count()); first++) {
    if (await cells.nth(first).isDisabled()) continue;
    for (let second = first + 1; second < (await cells.count()); second++) {
      if (await cells.nth(second).isDisabled()) continue;
      await cells.nth(first).click();
      await cells.nth(second).click();
      await expect(page.locator('.cell.right:not(.dim)')).toHaveCount(0, { timeout: 15_000 });
      if (await cells.nth(first).isDisabled()) break;
    }
    if ((await page.locator('.cell:not([disabled])').count()) === 0) break;
  }
  await expect(page.locator('.cell.dim')).toHaveCount(0, { timeout: 30_000 });
});

test('find and my morning react to every touch', async ({ page }) => {
  await open(page);
  await play(page, 'Find it');
  const wanted = await page.locator('.wanted').getAttribute('src');
  const right = page.locator('.board .cell').filter({ has: page.locator(`img[src="${wanted}"]`) });
  const count = await right.count();
  for (let i = 0; i < count - 1; i++) {
    await right.nth(i).click();
    await expect(right.nth(i)).toHaveAttribute('aria-pressed', 'true');
  }
  await isClean(page);
  await page.getByRole('button', { name: 'Stop' }).click();
  await play(page, 'My morning');
  await expect(page.locator('h1')).toHaveText('What comes first?');
  const cells = page.locator('.steps .cell');
  // Touches each step until the first one of the morning is found. A miss lights up the right one.
  await cells.first().click();
  const next = page.locator('.cell.right');
  if (await next.count()) await next.click();
  await expect(page.locator('.number')).toHaveText('1');
  await expect(page.locator('h1')).not.toHaveText('What comes first?');
  await isClean(page);
});

test('talking together has no scores', async ({ page }) => {
  await open(page);
  await play(page, 'Talk together');
  const ending = page.locator('.ending');
  const next = page.getByRole('button', { name: 'Next' });
  const rest = page.getByRole('button', { name: 'How does it end?' });
  for (let card = 0; card < 8; card++) {
    await expect(next.or(rest).or(ending)).toBeVisible();
    if (await ending.isVisible()) break;
    if (await rest.isVisible()) await rest.click();
    await next.click();
  }
  await expect(page.locator('.ending')).toBeVisible();
});

test('a reminder fills the screen, and the family sees what happened', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Show a reminder' }).click();
  const reminder = page.getByRole('dialog');
  await expect(reminder).toContainText('Blood pressure tablet');
  await isClean(page);
  await reminder.getByRole('button', { name: 'Done' }).click();
  await expect(reminder).toBeHidden();
  await page.getByRole('button', { name: /^Messages/ }).click();
  await expect(page.locator('h1')).toHaveText('From Rohan');
  await isClean(page);
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Help' }).click();
  await page.getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByRole('status')).toHaveText('Your family knows.');
  await page.getByRole('button', { name: "Mitali's phone" }).click();
  await expect(page.getByText(/Aita pressed Help/)).toBeVisible();
  await expect(page.getByText(/Heard/).first()).toBeVisible();
  await page.getByRole('button', { name: 'I have seen to it' }).click();
  await expect(page.getByText(/Aita pressed Help/)).toBeHidden();
});

test('the day clock and the day plan', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Show the clock' }).click();
  await expect(page.locator('.day-clock time')).toHaveText(/^\d+:\d\d$/);
  await isClean(page);
  await page.locator('.day-clock').click();
  await page.getByRole('button', { name: 'My day' }).click();
  await expect(page.locator('.slot')).toHaveCount(7);
  await isClean(page);
});

for (const name of [
  'Today',
  'Progress',
  'Reminders',
  'Faces and memories',
  'Our voice',
  'Settings',
])
  test(`the family page ${name} is accessible and fits`, async ({ page }) => {
    await page.goto('/demo?show=family&lang=en');
    await section(page, name);
    await expect(page.locator('main h2').first()).toBeVisible();
    await isClean(page);
    await page.setViewportSize({ width: 320, height: 640 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });

test('the health worker sees who needs a look, and adds a note', async ({ page }) => {
  await page.goto('/demo?show=worker&lang=en');
  await page.getByRole('button', { name: /Pema/ }).click();
  await expect(page.locator('.verdict')).toContainText('Clearly less went well');
  await expect(page.locator('.verdict')).toContainText('not a diagnosis');
  await isClean(page);
  await page.getByLabel('Add a note').fill('Please check the ears.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Please check the ears.')).toBeVisible();
});

for (const language of ['hi', 'as', 'bn', 'ne'])
  test(`the demo speaks and writes ${language}`, async ({ page }) => {
    const voice = page.waitForResponse((answer) => answer.url().includes(`/voice/${language}/`));
    await open(page, language);
    expect((await voice).ok()).toBe(true);
    await expect(page.locator('.demo')).toHaveAttribute('lang', language);
    // Nothing of the screen stays in English.
    expect(await page.locator('.person').innerText()).not.toMatch(/[A-Za-z]{3,}/);
    // Our own letters are used, also on a device that has none for this language.
    await page.evaluate(() => document.fonts.ready);
    const own = /^(hi|ne)$/.test(language) ? 'Hind' : 'Hind Siliguri';
    const loaded = await page.evaluate(() =>
      [...document.fonts].filter((one) => one.status === 'loaded').map((one) => one.family),
    );
    expect(loaded.join()).toContain(own);
    await page.setViewportSize({ width: 320, height: 640 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });

for (const [hour, part] of [
  [3, 'night'],
  [8, 'morning'],
  [13, 'day'],
  [18, 'evening'],
  [22, 'night'],
] as const)
  test(`at ${hour} o'clock the demo loads one landscape, the one of the ${part}`, async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date(2027, 0, 5, hour, 10));
    const lands = new Set<string>();
    page.on('request', (request) => {
      if (request.url().includes('/scenes/land-')) lands.add(request.url().split('/land-')[1]!);
    });
    await page.goto('/demo?show=person&lang=en');
    await expect(page.locator('.begin')).toBeVisible();
    expect([...lands]).toEqual([`${part}.webp`]);
  });
