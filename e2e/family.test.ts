import { expect, test, type Page } from '@playwright/test';
import { isClean } from './clean.ts';

const section = async (page: Page, name: string) => {
  const lines = page.getByRole('button', { name: 'Open the menu' });
  if (await lines.isVisible()) await lines.click();
  await page.locator('.tabs').getByRole('button', { name, exact: true }).click();
};
const begin = async (page: Page, name: string) => {
  await page.goto('/start?lang=en');
  await page.getByLabel('What do you call the person?').fill(name);
  await page.getByLabel(/I act for this person/).check();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText('Up to date')).toBeVisible();
};
const addPerson = async (page: Page, name: string, photo: string) => {
  await page.getByRole('button', { name: 'Add a person' }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.locator('input[type=file]').setInputFiles(photo);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.cards strong', { hasText: name })).toBeVisible();
};

test('a family, a tablet and a health worker share one life, and the rest stays locked', async ({
  page,
  browser,
}) => {
  test.slow();
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/')) sent.push(request.postData() ?? '');
  });
  await begin(page, 'Grandmother Mala');
  await isClean(page);
  await section(page, 'Faces and memories');
  await addPerson(page, 'Ravi', 'public/people/kamal.webp');
  await addPerson(page, 'Sita', 'public/people/anu.webp');

  // The family records its own voice for the first sentence.
  await section(page, 'Our voice');
  await page.locator('.studio').getByRole('button', { name: 'Record' }).click();
  await page.waitForTimeout(1500);
  await page.locator('.studio').getByRole('button', { name: 'Finish' }).click();
  await page.locator('.studio').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('1 of 59 recorded')).toBeVisible();

  await section(page, 'Today');
  await page.getByLabel('Your name').fill('Ravi');
  await page.getByLabel('Message', { exact: true }).fill('See you on Friday');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByText('Sent. It will be read aloud.')).toBeVisible();

  await section(page, 'Settings');
  await page.getByRole('button', { name: 'Show the family key' }).click();
  const key = await page.locator('.code').first().innerText();
  await expect(page.getByText('Up to date')).toBeVisible();

  // The tablet of the person joins with the key.
  const home = await browser.newContext({ locale: 'en-IN' });
  const tablet = await home.newPage();
  await tablet.goto('/start?lang=en');
  await tablet.getByRole('button', { name: 'I have a family key' }).click();
  await tablet.getByLabel('Family key').fill(key.slice(0, -1) + (key.endsWith('2') ? '3' : '2'));
  await tablet.getByLabel('The person with dementia').check();
  await tablet.getByRole('button', { name: 'Start' }).click();
  await expect(tablet.getByRole('alert').first()).toContainText('does not fit');
  await tablet.getByLabel('Family key').fill(key.toLowerCase());
  await tablet.getByRole('button', { name: 'Start' }).click();
  await tablet.locator('.begin').click();
  await expect(tablet.locator('h1')).toContainText('Grandmother Mala');
  await tablet.getByRole('button', { name: /^Messages/ }).click();
  await expect(tablet.getByText('See you on Friday')).toBeVisible();
  await tablet.getByRole('button', { name: 'Back' }).click();
  await tablet.getByRole('button', { name: 'Help' }).click();
  await tablet.getByRole('button', { name: 'Yes' }).click();
  // No phone gets messages in this test, and the screen says so.
  await expect(tablet.getByRole('status')).toContainText('as soon as there is a connection');

  await page.reload();
  await expect(page.getByText(/Grandmother Mala pressed Help/)).toBeVisible();
  await expect(page.getByText(/Heard/).first()).toBeVisible();

  // The health worker opens a code, sees no photos, and writes a note.
  await section(page, 'Settings');
  await page.getByRole('button', { name: 'Make a code for 30 days' }).click();
  const code = await page.locator('.code').first().innerText();
  const clinic = await browser.newContext({ locale: 'en-IN' });
  const desk = await clinic.newPage();
  await desk.goto('/worker');
  await desk.getByLabel('Your name').fill('Lily');
  await desk.getByLabel('Code from the family').fill(code);
  await desk.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(desk.locator('main h2')).toHaveText('Grandmother Mala');
  await expect(desk.getByText('Ravi')).toHaveCount(0);
  await isClean(desk);
  await desk.getByLabel('Add a note').fill('Home visit on Monday');
  await desk.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(desk.getByText('Home visit on Monday')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Home visit on Monday')).toBeVisible();
  await expect(page.getByText(/Lily \(health worker\)/)).toBeVisible();

  // Ending the code closes the door at once.
  await section(page, 'Settings');
  await page.getByRole('button', { name: 'End now' }).click();
  await expect(page.getByRole('button', { name: 'End now' })).toHaveCount(0);
  await desk.reload();
  await expect(desk.getByRole('button', { name: 'Open', exact: true })).toBeEnabled();
  await expect(desk.getByText('Grandmother Mala')).toHaveCount(0);

  const all = sent.join(' ');
  for (const secret of ['Mala', 'Ravi', 'Friday', key]) expect(all).not.toContain(secret);

  // Deleting everything really does.
  await page.getByRole('button', { name: 'Delete everything, everywhere' }).click();
  await page.getByLabel(/This cannot be undone/).fill('Grandmother Mala');
  await page.getByRole('button', { name: 'Delete everything, everywhere' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/app');
  await expect(page).toHaveURL(/\/start/);
  await tablet.goto('/start?lang=en');
  await home.close();
  await clinic.close();
});

test('it opens, plays and saves without internet', async ({ page, context }) => {
  test.slow();
  await begin(page, 'Nana');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const cache = await caches.open('kithlight-1');
    while (
      !(await cache.match('/voice/en/which.mp3')) ||
      !(await cache.match('/things/garland.webp')) ||
      !(await cache.match('/ear.js'))
    )
      await new Promise((done) => setTimeout(done, 200));
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/No internet/)).toBeVisible();
  await section(page, 'Reminders');
  await page.getByRole('button', { name: 'New reminder' }).click();
  await page.getByLabel('Name, such as the medicine').fill('Morning tablet');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Medicine: Morning tablet')).toBeVisible();
  await page.reload();
  await section(page, 'Reminders');
  await expect(page.getByText('Medicine: Morning tablet')).toBeVisible();
  const lines = page.getByRole('button', { name: 'Open the menu' });
  if (await lines.isVisible()) await lines.click();
  await page.getByRole('button', { name: "Open Nana's screen" }).click();
  await page.locator('.begin').click();
  await page.getByRole('button', { name: /^Play/ }).click();
  await page.locator('.p-card', { hasText: 'Which one is it?' }).click();
  await expect(page.locator('.option img').first()).toHaveJSProperty('complete', true);
  expect(
    await page
      .locator('.option img')
      .first()
      .evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0);
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.reload();
  await expect(page.getByText('Up to date')).toBeVisible();
});

test('a reminder comes by itself at its time', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-05T09:58:00') });
  await begin(page, 'Dada');
  await section(page, 'Reminders');
  await page.getByRole('button', { name: 'New reminder' }).click();
  await page.locator('input[type=time]').fill('10:00');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const lines = page.getByRole('button', { name: 'Open the menu' });
  if (await lines.isVisible()) await lines.click();
  await page.getByRole('button', { name: "Open Dada's screen" }).click();
  await expect(page.locator('.begin')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.clock.runFor(130_000);
  await expect(page.getByRole('dialog')).toContainText('It is time for your medicine.');
  await page.getByRole('button', { name: 'Not yet' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.clock.runFor(610_000);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.clock.runFor(700_000);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('taught words are kept, and listening can be turned on', async ({ page }) => {
  await begin(page, 'Mala');
  await section(page, 'Our voice');
  for (const word of ['Yes', 'No'])
    for (let take = 1; take <= 2; take++) {
      const row = page.locator('.teach li', { has: page.getByText(word, { exact: true }) });
      await row.getByRole('button', { name: 'Record' }).click();
      await page.waitForTimeout(1300);
      await row.getByRole('button', { name: 'Finish' }).click();
      await expect(row).toContainText(`${take} of 4`);
    }
  await page.getByLabel('Listen for these words').click();
  await expect(page.getByLabel('Listen for these words')).toBeChecked();
});
