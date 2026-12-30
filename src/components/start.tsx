'use client';
import { useEffect, useState } from 'react';
import { beginDevice, openDevice, tryKey, type Role } from '../client/circle.ts';
import { readCode } from '../core/keys.ts';
import { makeEvent, type DataOf } from '../core/events.ts';
import { bestLanguage, isLanguage } from '../core/languages.ts';
import { words } from '../text/index.ts';
import { pathOf, siteWords } from '../text/site.ts';
import { ProfileFields } from './family/settings.tsx';
import { Lamp } from './icons.tsx';

/** No e-mail and no password: a name, a language and the consent of the person. */
export const Start = () => {
  const [profile, setProfile] = useState<DataOf<'profile'> | null>(null);
  const [mode, setMode] = useState<'new' | 'join'>('new');
  const [taken, setTaken] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [role, setRole] = useState<Role>('family');
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const asked = new URLSearchParams(location.search).get('lang');
    const language = isLanguage(asked) ? asked : bestLanguage(navigator.languages);
    void openDevice()
      .catch(() => null)
      .then((circle) => {
        setTaken(!!circle);
        setProfile({ name: '', language, help: 1, listens: false });
      });
  }, []);
  if (!profile)
    return (
      <main id="main" className="waiting">
        <Lamp />
      </main>
    );
  const { language } = profile;
  const s = siteWords(language);
  const { f } = words(language);
  const begin = async () => {
    setBusy(true);
    setProblem('');
    try {
      if (mode === 'new') {
        await beginDevice('family', null, [
          makeEvent('profile', { ...profile, name: profile.name.trim() }),
        ]);
      } else {
        const key = readCode(code);
        const answer = key ? await tryKey(key) : 'refused';
        if (answer !== 'ok') {
          setProblem(answer === 'refused' ? s('keyWrong') : f('syncServer').split(/[.।]/)[0] + '.');
          return setBusy(false);
        }
        await beginDevice(role, key);
      }
      location.assign('/app');
    } catch {
      setProblem(f('syncServer').split(/[.।]/)[0] + '.');
      setBusy(false);
    }
  };
  return (
    <div className="family" lang={language}>
      <header className="bar sheet">
        <a className="logo" href={pathOf(language)}>
          <Lamp /> Kithlight
        </a>
      </header>
      <main id="main" className="wrap narrow stack">
        <h1>{s('startTitle')}</h1>
        {taken ? (
          <div className="sheet pad stack">
            <p>{s('already')}</p>
            <a className="button" href="/app">
              {s('openIt')}
            </a>
          </div>
        ) : (
          <>
            <div className="row" role="group">
              <button
                className={`button small ${mode === 'new' ? 'green' : 'pale'}`}
                aria-pressed={mode === 'new'}
                onClick={() => setMode('new')}
              >
                {s('startNew')}
              </button>
              <button
                className={`button small ${mode === 'join' ? 'green' : 'pale'}`}
                aria-pressed={mode === 'join'}
                onClick={() => setMode('join')}
              >
                {s('startJoin')}
              </button>
            </div>
            <form
              className="sheet pad stack"
              onSubmit={(event) => {
                event.preventDefault();
                void begin();
              }}
            >
              {mode === 'new' ? (
                <>
                  <ProfileFields profile={profile} onChange={setProfile} />
                  <label className="tick">
                    <input
                      type="checkbox"
                      required
                      checked={agreed}
                      onChange={(event) => setAgreed(event.target.checked)}
                    />
                    {s('agree')}
                  </label>
                </>
              ) : (
                <>
                  <label>
                    {s('keyLabel')}
                    <input
                      value={code}
                      required
                      maxLength={100}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      onChange={(event) => setCode(event.target.value)}
                    />
                  </label>
                  <fieldset className="row">
                    <legend>{s('whose')}</legend>
                    {(['person', 'family'] as const).map((one) => (
                      <label key={one} className="day">
                        <input
                          type="radio"
                          name="role"
                          checked={role === one}
                          onChange={() => setRole(one)}
                        />
                        {s(one === 'person' ? 'whosePerson' : 'whoseFamily')}
                      </label>
                    ))}
                  </fieldset>
                </>
              )}
              <button className="button" disabled={busy}>
                {s('startButton')}
              </button>
              {problem && (
                <p className="problem" role="alert">
                  {problem}
                </p>
              )}
              <p className="soft">{s('privateText')}</p>
            </form>
          </>
        )}
      </main>
    </div>
  );
};
