import { LANGUAGES, type Language } from '../core/languages.ts';
import site from './site.json';

export type SiteKey = keyof typeof site;
/** Words of the public pages, apart from the others so that the first page stays small. */
export const siteWords = (language: Language) => {
  const i = LANGUAGES.indexOf(language);
  return (key: SiteKey, name = '') => site[key][i]!.replace('{name}', name);
};
export const pathOf = (language: Language) => (language === 'en' ? '/' : `/${language}`);
