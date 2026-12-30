'use client';
import { useEffect, useState } from 'react';
import type { Circle } from '../client/circle.ts';
import { forgetPerson, openPerson, savedCodes, type SharedPerson } from '../client/shared.ts';
import { newId } from '../core/bytes.ts';
import type { DataOf } from '../core/events.ts';
import { compareWeek } from '../core/insight.ts';
import { bestLanguage, LANGUAGES, languageNames, type Language } from '../core/languages.ts';
import { dates, words } from '../text/index.ts';
import { siteWords } from '../text/site.ts';
import { Notes, Progress } from './family/progress.tsx';
import { Icon, Lamp } from './icons.tsx';
import { CircleProvider } from './use-circle.tsx';

export interface Visited {
  code: string;
  circle: Circle;
  until?: number;
  fresh?: boolean;
  note: (data: DataOf<'note'>) => Promise<void>;
}

/** One list and one report. Works on a phone in a village as well as on a desk. */
export const People = ({
  people,
  language,
  worker,
  onForget,
}: {
  people: Visited[];
  language: Language;
  worker: string;
  onForget?: (code: string) => void;
}) => {
  const [open, setOpen] = useState(people[0]?.code ?? '');
  const [now] = useState(() => Date.now());
  const { f } = words(language);
  const s = siteWords(language);
  const date = dates(language);
  const person = people.find((one) => one.code === open) ?? people[0];
  return (
    <div className="worker">
      <ul className="people-list">
        {people.map(({ code, circle, until }) => {
          const change = compareWeek(circle.state, now);
          const seen = circle.state.sessions.at(-1)?.end;
          return (
            <li key={code}>
              <button
                className="sheet"
                aria-pressed={person?.code === code}
                onClick={() => setOpen(code)}
              >
                <strong>{circle.state.profile?.name}</strong>
                <span className={change?.clear ? 'warn' : ''}>
                  {change?.clear && <Icon name="alert" />}
                  {f(!change ? 'weekFew' : change.clear ? 'weekLess' : 'weekUsual')}
                </span>
                <small>
                  {f('lastPlayed', { when: seen ? date.both(seen) : f('never') })}
                  {until && ` · ${f('codeEnds', { when: date.short(until) })}`}
                </small>
              </button>
            </li>
          );
        })}
      </ul>
      {person && (
        <CircleProvider circle={person.circle} language={language} key={person.code}>
          <div className="stack">
            {person.fresh === false && <p className="sheet pad care">{s('workerOffline')}</p>}
            <Progress worker />
            <Notes
              onNote={(text) => person.note({ id: newId(), text, from: worker, role: 'worker' })}
            />
            {onForget && (
              <button className="button pale small no-print" onClick={() => onForget(person.code)}>
                {f('deleteHere')}
              </button>
            )}
          </div>
        </CircleProvider>
      )}
    </div>
  );
};

export const WorkerApp = () => {
  const [language, setLanguage] = useState<Language | null>(null);
  const [people, setPeople] = useState<SharedPerson[]>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<'' | 'workerWrong' | 'offline'>('');
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let gone = false;
    void (async () => {
      const kept = localStorage.getItem('kithlight-worker-language');
      setLanguage(bestLanguage(kept ? [kept] : navigator.languages));
      setName(localStorage.getItem('kithlight-worker') ?? '');
      const found = await Promise.all(savedCodes().map((one) => openPerson(one).catch(() => null)));
      if (gone) return;
      setPeople(found.filter((one) => one !== null));
      setBusy(false);
    })();
    return () => {
      gone = true;
    };
  }, []);
  if (!language) return null;
  const s = siteWords(language);
  const { f } = words(language);
  const open = async () => {
    setBusy(true);
    setProblem('');
    localStorage.setItem('kithlight-worker', name.trim());
    try {
      const found = await openPerson(code);
      if (!found) setProblem('workerWrong');
      else {
        setPeople((old) => [...old.filter((one) => one.code !== found.code), found]);
        setCode('');
      }
    } catch {
      setProblem('offline');
    }
    setBusy(false);
  };
  return (
    <div className="family" lang={language}>
      <header className="bar sheet no-print">
        <a className="logo" href="/">
          <Lamp /> Kithlight
        </a>
        <select
          className="language"
          aria-label={f('language')}
          value={language}
          onChange={(event) => {
            localStorage.setItem('kithlight-worker-language', event.target.value);
            setLanguage(event.target.value as Language);
          }}
        >
          {LANGUAGES.map((one) => (
            <option key={one} value={one} lang={one}>
              {languageNames[one]}
            </option>
          ))}
        </select>
      </header>
      <main id="main" className="wrap stack">
        <h1 className="no-print">{s('workerTitle')}</h1>
        <form
          className="sheet pad stack no-print"
          onSubmit={(event) => {
            event.preventDefault();
            void open();
          }}
        >
          <p>{f('shareWhy')}</p>
          <div className="row">
            <label>
              {f('yourName')}
              <input
                value={name}
                required
                maxLength={60}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="grow">
              {s('workerCode')}
              <input
                value={code}
                required
                maxLength={80}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
          </div>
          <button className="button green" disabled={busy}>
            {s('workerOpen')}
          </button>
          {problem && (
            <p className="problem" role="alert">
              {problem === 'offline' ? f('syncServer').split(/[.।]/)[0] + '.' : s(problem)}
            </p>
          )}
          <p className="soft">
            {s('workerNeed')} <a href={`/demo?show=worker&lang=${language}`}>{s('try')}</a>
          </p>
        </form>
        {people.length > 0 && (
          <People
            people={people}
            language={language}
            worker={name.trim() || s('demoWorker')}
            onForget={(one) => {
              setPeople(people.filter((other) => other.code !== one));
              void forgetPerson(one);
            }}
          />
        )}
      </main>
    </div>
  );
};
