import type { Language } from '../core/languages.ts';

const latin = [400, 600, 700].map((weight) => `/fonts/hind-latin-${weight}.woff2`);
const devanagari = [400, 600].map((weight) => `/fonts/hind-devanagari-${weight}.woff2`);
const bengali = ['bengali', 'latin'].flatMap((letters) =>
  [400, 600].map((weight) => `/fonts/hind-siliguri-${letters}-${weight}.woff2`),
);
const own: Record<Language, string[]> = {
  en: [],
  hi: devanagari,
  ne: devanagari,
  as: bengali,
  bn: bengali,
};
/** The files with the letters that a language needs. */
export const fontFiles = (language: Language): string[] => [...latin, ...own[language]];
