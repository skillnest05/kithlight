import type { Page } from '@playwright/test';

/** On phones the tabs are behind the three lines. Waits for the page, because a slow computer draws it late. */
export const openMenu = async (page: Page) => {
  const lines = page.locator('.menu-button').first();
  await lines.waitFor({ state: 'attached' });
  if (await lines.isVisible()) await lines.click();
};
export const section = async (page: Page, name: string) => {
  await openMenu(page);
  await page.locator('.tabs').getByRole('button', { name, exact: true }).click();
};
