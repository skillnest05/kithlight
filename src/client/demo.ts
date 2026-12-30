import { demoFamily, demoOthers, type DemoWords } from '../core/demo.ts';
import type { Language } from '../core/languages.ts';
import { LANGUAGES } from '../core/languages.ts';
import demo from '../text/demo.json';
import { words } from '../text/index.ts';
import { demoCircle } from './circle.ts';

export const demoWords = (language: Language) => {
  const i = LANGUAGES.indexOf(language);
  const pick = (lines: Record<string, string[]>) =>
    Object.fromEntries(Object.entries(lines).map(([key, line]) => [key, line[i]!]));
  const texts = pick(demo.texts);
  const all: DemoWords = {
    language,
    say: words(language).say,
    relations: pick(demo.relations),
    texts: texts as DemoWords['texts'],
  };
  return { ...all, others: [texts.other1!, texts.other2!] as const };
};

/** Lets the browser draw and react between two longer steps. */
const pause = () => new Promise((done) => setTimeout(done));

/** The made-up family, and two more people for the page of the health worker. */
export const openDemo = async (language: Language) => {
  const now = Date.now();
  const all = demoWords(language);
  await pause();
  const events = demoFamily(all, now);
  await pause();
  return {
    family: await demoCircle(events),
    // The others are only needed on the page of the health worker.
    others: () => Promise.all(demoOthers(language, now, all.others).map(demoCircle)),
    worker: all.texts.worker,
  };
};
