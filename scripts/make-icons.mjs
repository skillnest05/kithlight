// Draws the icons and the picture that is shown when somebody shares a link.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { defs } from '../art/paper.mjs';
import { whole } from '../art/scenes.mjs';

const lamp =
  `<path d="M24 3c7 8 6 15 0 16-6-1-7-8 0-16z" fill="#e2752a"/><path d="M24 11c3 4 3 7 0 7.5-3-.5-3-3.500 0-7.500z" fill="#fff0b0"/>
<path d="M5 22c1 12 37 12 38 0z" fill="#f0b23a" stroke="#4a1c0c" stroke-opacity=".25"/><path d="M21 31h6v8h-6zM13 45l3-6h16l3 6z" fill="#c98a1b"/>`.replaceAll(
    '500',
    '5',
  );
const icon = (round) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="${round}" fill="#1f6b4d"/><g transform="translate(9 9) scale(.625)">${lamp}</g></svg>`;

await mkdir('src/app', { recursive: true });
await writeFile('src/app/icon.svg', icon(10));
const png = (size, file) =>
  sharp(Buffer.from(icon(0)), { density: 1200 })
    .resize(size, size)
    .png()
    .toFile(file);
await Promise.all([
  png(192, 'public/icon-192.png'),
  png(512, 'public/icon-512.png'),
  png(180, 'src/app/apple-icon.png'),
]);

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.setContent(
  `<style>*{margin:0}svg{display:block}</style><svg width="1600" height="900" viewBox="0 0 1600 900" xmlns="http://www.w3.org/2000/svg">${defs()}${whole}</svg>`,
);
const scene = await page.screenshot();
await browser.close();
const words = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="Hind, Trebuchet MS, sans-serif" fill="#4a1c0c">
<g transform="translate(56 48) scale(1.5)">${lamp}</g><text x="142" y="104" font-size="52" font-weight="700">Kithlight</text>
<text font-size="58" font-weight="700"><tspan x="56" y="206">Memory games</tspan><tspan x="56" y="274">in a voice they love</tspan></text></svg>`;
await sharp(scene)
  .resize(1200, 630, { position: 'bottom' })
  .composite([{ input: Buffer.from(words) }])
  .jpeg({ quality: 82 })
  .toFile('public/share.jpg');
