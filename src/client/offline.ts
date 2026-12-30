import { LANGUAGES, type Language } from '../core/languages.ts';
import { SOUNDS, THINGS } from '../core/play/things.ts';
import { fontFiles } from '../text/fonts.ts';
import { RECORDINGS } from '../text/index.ts';

const PEOPLE = ['rohan', 'mitali', 'biren', 'anu', 'kamal', 'fatima'];
/** Everything the screens of the person can need, so that a tablet works for months without internet. */
export const offlineFiles = (language: Language): string[] => [
  ...RECORDINGS.filter((key) => !key.startsWith('demo.')).map(
    (key) => `/voice/${language}/${key}.mp3`,
  ),
  ...[...SOUNDS, 'chime', 'gentle'].map((name) => `/sound/${name}.mp3`),
  ...THINGS.map((name) => `/things/${name}.webp`),
  ...PEOPLE.map((name) => `/people/${name}.webp`),
  ...['morning', 'day', 'evening', 'night'].flatMap((part) => [
    `/scenes/land-${part}.webp`,
    `/scenes/cloud-${part}.webp`,
  ]),
  '/scenes/star.webp',
  '/scenes/evening.webp',
  '/scenes/grain.webp',
  ...fontFiles(language),
  '/ear.js',
];

export const keepOffline = async (language: Language): Promise<void> => {
  if (!('serviceWorker' in navigator)) return;
  await navigator.serviceWorker.register('/sw.js');
  const { active } = await navigator.serviceWorker.ready;
  const page = [
    ...document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>(
      'script[src], link[rel=stylesheet]',
    ),
  ].map((tag) => ('src' in tag ? tag.src : tag.href));
  const parts = performance
    .getEntriesByType('resource')
    .map((entry) => entry.name)
    .filter((name) => name.startsWith(location.origin) && name.includes('/_next/static/'));
  active?.postMessage({
    keep: ['/app', ...new Set([...page, ...parts]), ...offlineFiles(language)],
    // Voices of languages that are not used any more make room.
    drop: LANGUAGES.filter((other) => other !== language).map((other) => `/voice/${other}/`),
  });
};
