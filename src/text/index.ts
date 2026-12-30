import { LANGUAGES, type Language } from '../core/languages.ts';
import calendar from './calendar.json';
import family from './family.json';
import person from './person.json';
import spoken from './spoken.json';

type Lines = Record<string, string[]>;
export type PersonKey = keyof typeof person;
export type FamilyKey = keyof typeof family;

const fill = (text: string, values: Record<string, string | number>) =>
  text.replaceAll(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
const at = (language: Language) => LANGUAGES.indexOf(language);

/** Words of the screens. `p` is for the person's screens and `f` for the family's. */
export const words = (language: Language) => {
  const i = at(language);
  return {
    language,
    p: (key: PersonKey, values: Record<string, string | number> = {}) =>
      fill(person[key][i]!, values),
    f: (key: FamilyKey, values: Record<string, string | number> = {}) =>
      fill(family[key][i]!, values),
    /** What the voice says, by the name of its recording. */
    say: (key: string) => spokenText(key, language) ?? '',
  };
};
export type Words = ReturnType<typeof words>;

const { phrases, ...groups } = spoken as Record<string, Lines>;
export const PHRASES = Object.keys(phrases!);
export const spokenText = (key: string, language: Language): string | null => {
  const dot = key.indexOf('.');
  const lines = dot < 0 ? phrases : groups[key.slice(0, dot)];
  return lines?.[dot < 0 ? key : key.slice(dot + 1)]?.[at(language)] ?? null;
};
/** Every ready-made recording, so that a device can keep all of them for days without internet. */
export const RECORDINGS = [
  ...PHRASES,
  ...Object.entries(groups).flatMap(([group, lines]) =>
    Object.keys(lines).map((key) => `${group}.${key}`),
  ),
];

const pad = (n: number) => String(n).padStart(2, '0');
/**
 * Days and months from our own lists, because browsers do not know them in Assamese and Nepali.
 * Then every device shows the same.
 */
export const dates = (language: Language) => {
  const { weekdays, letters, months, shorts } = calendar[language];
  const from =
    (write: (date: Date) => string) =>
    (at: number | Date): string =>
      write(new Date(at));
  const day = (names: string[]) => (date: Date) => `${date.getDate()} ${names[date.getMonth()]!}`;
  const time = (date: Date) =>
    `${date.getHours() % 12 || 12}:${pad(date.getMinutes())}\u00a0${date.getHours() < 12 ? 'am' : 'pm'}`;
  return {
    time: from(time),
    long: from((date) => `${weekdays[date.getDay()]!}, ${day(months)(date)}`),
    weekday: from((date) => weekdays[date.getDay()]!),
    short: from(day(shorts)),
    letter: from((date) => letters[date.getDay()]!),
    both: from((date) => `${day(shorts)(date)}, ${time(date)}`),
  };
};
