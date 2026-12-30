// Cuts all pictures of the site out of "paper" and saves them as small files. Run with: npm run pictures [things|people|scenes|paper]
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { L, R, defs } from '../art/paper.mjs';
import { people } from '../art/people.mjs';
import { things } from '../art/things.mjs';

const wanted = process.argv.slice(2);
const wants = (name) => wanted.length === 0 || wanted.includes(name);
const browser = await chromium.launch({ channel: 'chrome' });
const draw = async (page, svg, w, h, file, { scale = 1, quality = 78, clear = false } = {}) => {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${svg}`);
  const png = await page.screenshot({ omitBackground: clear });
  await sharp(png)
    .resize(Math.round(w * scale))
    .webp({ quality, effort: 6 })
    .toFile(file);
};
const card = ([bg, inner]) =>
  `<svg width="400" height="400" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">${defs()}${L(R(-20, -20, 440, 440, 0, bg))}${inner}</svg>`;
try {
  const jobs = [];
  for (const [kind, all] of [
    ['things', things],
    ['people', people],
  ]) {
    if (!wants(kind)) continue;
    rmSync(`public/${kind}`, { recursive: true, force: true });
    mkdirSync(`public/${kind}`, { recursive: true });
    for (const [id, picture] of Object.entries(all))
      jobs.push([card(picture), 400, 400, `public/${kind}/${id}.webp`, { quality: 66 }]);
  }
  if (wants('scenes')) {
    const { scenes } = await import('../art/scenes.mjs');
    rmSync('public/scenes', { recursive: true, force: true });
    mkdirSync('public/scenes', { recursive: true });
    for (const { id, x = 0, y = 0, w, h, svg, ...how } of scenes)
      jobs.push([
        `<svg width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${defs()}${svg}</svg>`,
        w,
        h,
        `public/scenes/${id}.webp`,
        how,
      ]);
  }
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      const page = await browser.newPage();
      for (let job; (job = jobs.shift());) await draw(page, ...job);
    }),
  );
} finally {
  await browser.close();
}
