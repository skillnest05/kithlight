'use client';
import { useEffect, useState } from 'react';
import { setRole } from '../../client/circle.ts';
import { printPart, saveFile } from '../../client/photo.ts';
import { hasPush, turnOnPush } from '../../client/push.ts';
import { post } from '../../client/sync.ts';
import type { DataOf } from '../../core/events.ts';
import { makeShare, writeCode } from '../../core/keys.ts';
import { LANGUAGES, languageNames, type Language } from '../../core/languages.ts';
import { words } from '../../text/index.ts';
import { Icon } from '../icons.tsx';
import { useCircle } from '../use-circle.tsx';

export const ProfileFields = ({
  profile,
  onChange,
}: {
  profile: DataOf<'profile'>;
  onChange: (profile: DataOf<'profile'>) => void;
}) => {
  const { f } = words(profile.language);
  const set = (change: Partial<DataOf<'profile'>>) => onChange({ ...profile, ...change });
  const own = profile.ownLanguage !== undefined;
  return (
    <>
      <label>
        {f('personName')}
        <input
          value={profile.name}
          maxLength={60}
          required
          onChange={(event) => set({ name: event.target.value })}
        />
      </label>
      <label>
        {f('language')}
        <select
          value={profile.language}
          onChange={(event) => set({ language: event.target.value as Language })}
        >
          {LANGUAGES.map((language) => (
            <option key={language} value={language} lang={language}>
              {languageNames[language]}
            </option>
          ))}
        </select>
      </label>
      <label className="tick">
        <input
          type="checkbox"
          checked={own}
          onChange={(event) => {
            const { ownLanguage: _, ...rest } = profile;
            onChange(event.target.checked ? { ...rest, ownLanguage: '' } : rest);
          }}
        />
        {f('otherLanguage')}
      </label>
      {own && (
        <>
          <p className="soft">{f('otherLanguageWhy')}</p>
          <label>
            {f('languageName')}
            <input
              value={profile.ownLanguage}
              maxLength={60}
              required
              onChange={(event) => set({ ownLanguage: event.target.value })}
            />
          </label>
        </>
      )}
      <fieldset className="row">
        <legend>{f('helpLevel')}</legend>
        {([0, 1, 2] as const).map((help) => (
          <label key={help} className="day">
            <input
              type="radio"
              name="help"
              checked={profile.help === help}
              onChange={() => set({ help })}
            />
            {f(`help${help}`)}
          </label>
        ))}
      </fieldset>
      <p className="soft">{f('helpLevelWhy')}</p>
    </>
  );
};
const Profile = () => {
  const { circle, state, f, name } = useCircle();
  const [profile, setProfile] = useState(state.profile!);
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="sheet pad stack"
      onSubmit={(event) => {
        event.preventDefault();
        void circle
          .add('profile', { ...profile, name: profile.name.trim() })
          .then(() => setSaved(true));
      }}
    >
      <h3>{f('about', { name })}</h3>
      <ProfileFields
        profile={profile}
        onChange={(next) => {
          setSaved(false);
          setProfile(next);
        }}
      />
      <button className="button green">{f('save')}</button>
      <p role="status">{saved && f('saved')}</p>
    </form>
  );
};

const FamilyKey = () => {
  const { circle, f, name } = useCircle();
  const [open, setOpen] = useState(false);
  const code = circle.familyKey ? writeCode(circle.familyKey) : f('demoOnly');
  return (
    <section className="sheet pad stack" data-part="key">
      <h3>{f('devices')}</h3>
      <p>{f('devicesWhy')}</p>
      <p className="print-only">Kithlight, {name}</p>
      {open ? (
        <>
          <p className="code">{code}</p>
          <p className="strong">{f('keepKey')}</p>
          {circle.familyKey && (
            <button className="button pale no-print" onClick={() => printPart('key')}>
              <Icon name="print" /> {f('printKey')}
            </button>
          )}
        </>
      ) : (
        <button className="button gold" onClick={() => setOpen(true)}>
          <Icon name="key" /> {f('showKey')}
        </button>
      )}
    </section>
  );
};

const Shares = () => {
  const { circle, f, dates } = useCircle();
  const [list, setList] = useState<{ id: string; until: number }[]>([]);
  const [days, setDays] = useState(30);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState(false);
  const load = async () => {
    const answer = await circle.ask('/share', { method: 'GET' });
    setList(((await answer.json()) as { shares: typeof list }).shares);
  };
  useEffect(() => {
    if (!circle.demo)
      void Promise.resolve()
        .then(load)
        .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Once when the page opens.
  }, [circle]);
  const make = async () => {
    setProblem(false);
    if (!circle.familyKey) return setCode(f('demoOnly'));
    try {
      const share = await makeShare(circle.familyKey);
      // The family must be on the server before somebody can visit it there.
      await circle.syncNow();
      await circle.ask('/share', post({ id: share.id, pass: share.pass, box: share.box, days }));
      setCode(share.code);
      await load();
    } catch {
      setProblem(true);
    }
  };
  return (
    <section className="sheet pad stack">
      <h3>{f('shareTitle')}</h3>
      <p>{f('shareWhy')}</p>
      <div className="row">
        <select
          aria-label={f('days')}
          value={days}
          onChange={(event) => setDays(Number(event.target.value))}
        >
          {[1, 7, 30, 90].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <button className="button" onClick={() => void make()}>
          {f('makeCode', { n: days })}
        </button>
      </div>
      {problem && (
        <p className="problem" role="alert">
          {f('syncOffline')}
        </p>
      )}
      {code && (
        <>
          <p className="code">{code}</p>
          {circle.familyKey && <p>{f('giveCode')}</p>}
        </>
      )}
      <ul className="ranks">
        {list.map((share) => (
          <li key={share.id}>
            <span>{f('codeEnds', { when: dates.short(share.until) })}</span>
            <button
              className="button pale small"
              onClick={() =>
                void circle
                  .ask(`/share/${share.id}`, { method: 'DELETE' })
                  .then(load, () => setProblem(true))
              }
            >
              {f('endCode')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

const Push = () => {
  const { circle, f, language } = useCircle();
  const [state, setState] = useState<'' | 'on' | 'no'>('');
  useEffect(() => {
    void hasPush().then((on) => on && !circle.demo && setState('on'));
  }, [circle]);
  const turnOn = () => {
    if (circle.demo) return setState('no');
    void turnOnPush(circle, language).then(
      (on) => setState(on ? 'on' : 'no'),
      () => setState('no'),
    );
  };
  return (
    <section className="sheet pad stack">
      <h3>{f('pushTitle')}</h3>
      <p>{f('pushWhy')}</p>
      {state === 'on' ? (
        <p className="strong">
          <Icon name="check" /> {f('pushOk')}
        </p>
      ) : (
        <button className="button green" onClick={turnOn}>
          <Icon name="bell" /> {f('pushOn')}
        </button>
      )}
      <p role="status">{state === 'no' && f(circle.demo ? 'demoOnly' : 'pushNo')}</p>
    </section>
  );
};

const Device = () => {
  const { circle, f, name } = useCircle();
  const [typed, setTyped] = useState('');
  const [asking, setAsking] = useState<'' | 'here' | 'all'>('');
  const [problem, setProblem] = useState(false);
  const remove = async () => {
    try {
      if (asking === 'all') await circle.ask('', { method: 'DELETE' });
      await circle.forget();
      location.assign('/');
    } catch {
      setProblem(true);
    }
  };
  return (
    <section className="sheet pad stack">
      {!circle.demo && (
        <fieldset className="row">
          <legend>{f('role')}</legend>
          {(['person', 'family'] as const).map((role) => (
            <label key={role} className="day">
              <input
                type="radio"
                name="role"
                checked={circle.role === role}
                onChange={() => void setRole(role).then(() => location.reload())}
              />
              {role === 'person' ? name : f('roleFamily')}
            </label>
          ))}
        </fieldset>
      )}
      <button
        className="button pale"
        onClick={() => saveFile('kithlight.json', circle.everything(), 'application/json')}
      >
        {f('exportData')}
      </button>
      {asking ? (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (typed.trim() === name) void remove();
          }}
        >
          <label>
            {f('deleteAsk', { name })}
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
            />
          </label>
          <div className="row">
            <button className="button" disabled={typed.trim() !== name}>
              {f(asking === 'all' ? 'deleteAll' : 'deleteHere')}
            </button>
            <button type="button" className="button pale" onClick={() => setAsking('')}>
              {f('cancel')}
            </button>
          </div>
          {problem && (
            <p className="problem" role="alert">
              {f('syncServer')}
            </p>
          )}
        </form>
      ) : circle.demo ? (
        <p className="soft">{f('demoOnly')}</p>
      ) : (
        <div className="row">
          <button className="button pale" onClick={() => setAsking('here')}>
            {f('deleteHere')}
          </button>
          <button className="button pale" onClick={() => setAsking('all')}>
            {f('deleteAll')}
          </button>
        </div>
      )}
    </section>
  );
};

export const Settings = () => {
  const { f } = useCircle();
  return (
    <div className="stack">
      <h2>{f('settings')}</h2>
      <div className="two">
        <Profile />
        <div className="stack">
          <FamilyKey />
          <Shares />
          <Push />
          <Device />
        </div>
      </div>
    </div>
  );
};
