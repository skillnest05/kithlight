export const LANGUAGES = ['en', 'hi', 'as', 'bn', 'ne'] as const;
export type Language = (typeof LANGUAGES)[number];

export const languageNames: Record<Language, string> = {
  en: 'English',
  hi: 'हिन्दी',
  as: 'অসমীয়া',
  bn: 'বাংলা',
  ne: 'नेपाली',
};

export const isLanguage = (text: unknown): text is Language => LANGUAGES.includes(text as Language);

/** The language that fits the list of a browser best. */
export const bestLanguage = (wanted: readonly string[]): Language =>
  wanted.map((tag) => tag.slice(0, 2).toLowerCase()).find(isLanguage) ?? 'en';

/** The name that voices and date tools use. */
export const locale = (language: Language): string =>
  ({ en: 'en-IN', hi: 'hi-IN', as: 'as-IN', bn: 'bn-IN', ne: 'ne-NP' })[language];
