import { preload } from 'react-dom';
import type { Language } from '../../core/languages.ts';
import { fontFiles } from '../../text/fonts.ts';

/** Asks for the letters early, so that they are there when the page is first shown. */
export const preloadFonts = (language: Language) => {
  for (const file of fontFiles(language))
    preload(file, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
};
