'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import type { Circle } from '../client/circle.ts';
import { openDemo } from '../client/demo.ts';
import { hush } from '../client/audio.ts';
import { dayOf, timeOf } from '../core/dates.ts';
import {
  bestLanguage,
  isLanguage,
  LANGUAGES,
  languageNames,
  type Language,
} from '../core/languages.ts';
import type { Slot } from '../core/reminders.ts';
import { words } from '../text/index.ts';
import { siteWords } from '../text/site.ts';
import { Icon, Lamp } from './icons.tsx';
import { PersonApp } from './person/app.tsx';
import { CircleProvider } from './use-circle.tsx';

// Most visitors begin with the screen of the person, so the two others are loaded when they are opened.
const FamilyApp = dynamic(() => import('./family/app.tsx').then((all) => all.FamilyApp));
const People = dynamic(() => import('./worker.tsx').then((all) => all.People));

const SHOWS = ['person', 'family', 'worker'] as const;
type Show = (typeof SHOWS)[number];
type Family = Awaited<ReturnType<typeof openDemo>>;

/** The whole product with a made-up family. All three sides look at the same data. */
export const Demo = () => {
  const [language, setLanguage] = useState<Language | null>(null);
  const [show, setShow] = useState<Show>('person');
  const [all, setAll] = useState<Family | null>(null);
  const [others, setOthers] = useState<Circle[]>([]);
  const [trial, setTrial] = useState<Slot | null>(null);
  useEffect(() => {
    const wanted = new URLSearchParams(location.search);
    const asked = wanted.get('lang');
    const view = wanted.get('show') as Show;
    void Promise.resolve().then(() => {
      setLanguage(isLanguage(asked) ? asked : bestLanguage(navigator.languages));
      if (SHOWS.includes(view)) setShow(view);
    });
  }, []);
  useEffect(() => {
    if (!language) return;
    let gone = false;
    void openDemo(language).then((family) => !gone && setAll(family));
    history.replaceState(null, '', `?show=${show}&lang=${language}`);
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- A new family only for a new language.
  }, [language]);
  useEffect(() => {
    if (show !== 'worker' || !all) return;
    let gone = false;
    void all.others().then((circles) => !gone && setOthers(circles));
    return () => {
      gone = true;
    };
  }, [show, all]);
  const go = (next: Show) => {
    hush();
    setTrial(null);
    setShow(next);
    history.replaceState(null, '', `?show=${next}&lang=${language}`);
    scrollTo({ top: 0 });
  };
  const tryReminder = () => {
    const at = Date.now();
    const reminder = all!.family.state.reminders.find((one) => one.kind === 'medicine')!;
    setTrial({ reminder, slot: `${dayOf(at)}T${timeOf(at)}`, at, status: 'now', done: false });
  };
  if (!language || !all)
    return (
      <main id="main" className="waiting">
        <Lamp />
      </main>
    );
  const s = siteWords(language);
  const { say } = words(language);
  const labels: Record<Show, string> = {
    person: s('demoPerson', say('demo.person')),
    family: s('demoFamily', say('demo.mitali')),
    worker: s('demoWorker'),
  };
  const people = [all.family, ...others].map((circle: Circle, i) => ({
    code: String(i),
    circle,
    note: (data: Parameters<typeof circle.add<'note'>>[1]) => circle.add('note', data),
  }));
  return (
    <div className="demo" lang={language}>
      <div className="demo-bar dark no-print">
        <a className="logo" href={language === 'en' ? '/' : `/${language}`} aria-label="Kithlight">
          <Lamp />
        </a>
        <div className="demo-tabs" role="group" aria-label={s('demoNote')}>
          {SHOWS.map((one) => (
            <button key={one} aria-pressed={show === one} onClick={() => go(one)}>
              {labels[one]}
            </button>
          ))}
        </div>
      </div>
      <div className={`demo-note no-print for-${show}`}>
        <span>{s('demoNote')}</span>
        {show === 'person' && (
          <button onClick={tryReminder}>
            <Icon name="bell" /> {s('demoReminder')}
          </button>
        )}
        <a href={`/start?lang=${language}`}>{s('begin')}</a>
        <select
          aria-label="Language"
          value={language}
          onChange={(event) => setLanguage(event.target.value as Language)}
        >
          {LANGUAGES.map((one) => (
            <option key={one} value={one} lang={one}>
              {languageNames[one]}
            </option>
          ))}
        </select>
      </div>
      {show === 'worker' ? (
        <div className="family">
          <main id="main" className="wrap stack">
            <h1 className="no-print">{s('workerTitle')}</h1>
            <People key={language} people={people} language={language} worker={all.worker} />
          </main>
        </div>
      ) : (
        <CircleProvider circle={all.family} key={language}>
          {show === 'person' ? (
            <PersonApp
              onFamily={() => go('family')}
              trial={trial}
              onTrialEnd={() => setTrial(null)}
            />
          ) : (
            <FamilyApp onPerson={() => go('person')} />
          )}
        </CircleProvider>
      )}
    </div>
  );
};
