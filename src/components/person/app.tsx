'use client';
import { useEffect, useRef, useState } from 'react';
import { hush, isAwake, isSpeaking, wakeAudio } from '../../client/audio.ts';
import { partOfDay } from '../../core/dates.ts';
import { ACTIVITIES, type Activity } from '../../core/events.ts';
import { dueReminder, type Slot } from '../../core/reminders.ts';
import type { FamilyState } from '../../core/state.ts';
import { Icon, Lamp } from '../icons.tsx';
import { Picture, useCircle, useNow } from '../use-circle.tsx';
import { Ears, useWord } from './ears.tsx';
import { DayClock, Help, Messages, MyDay, ReminderScreen } from './screens.tsx';
import { COVERS } from './covers.ts';
import { canPlay, Visit } from './visit.tsx';

type Screen = 'home' | 'play' | 'messages' | 'day' | 'help' | { visit: Activity; n: number };
const IDLE = 150_000;

/** The activity that was not played for the longest time. */
export const suggestion = (state: FamilyState): Activity => {
  const last = (activity: Activity) =>
    state.sessions.findLast((session) => session.activity === activity)?.start ?? 0;
  return ACTIVITIES.filter((activity) => canPlay(state, activity)).sort(
    (a, b) => last(a) - last(b),
  )[0]!;
};

/** For the family only: a short touch does nothing, so nobody ends up there by accident. */
const Gate = ({ onOpen }: { onOpen: () => void }) => {
  const { p } = useCircle();
  const [held, setHeld] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const press = () => {
    clearTimeout(timer.current);
    setHeld(true);
    timer.current = setTimeout(onOpen, 1600);
  };
  const release = () => {
    clearTimeout(timer.current);
    setHeld(false);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      className={`button pale gate ${held ? 'held' : ''}`}
      aria-label={p('hold')}
      title={p('hold')}
      onPointerDown={press}
      onPointerUp={release}
      onPointerLeave={release}
      onKeyDown={(event) => {
        if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) press();
      }}
      onKeyUp={release}
      onBlur={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Icon name="family" />
    </button>
  );
};

const Home = ({
  go,
  onFamily,
  onClock,
}: {
  go: (screen: Screen) => void;
  onFamily: () => void;
  onClock: () => void;
}) => {
  const { circle, state, name, p, speak, dates } = useCircle();
  const now = useNow();
  const part = partOfDay(now);
  const greeting = part === 'day' ? 'afternoon' : part;
  const fresh = state.messages.filter(
    (message) => message.by === 'family' && message.seen === null,
  ).length;
  useWord((word) => {
    if (word === 'again') void speak(greeting, 'choose');
    else if (word === 'yes') go('play');
    else return false;
    return true;
  });
  const cards: { screen: Screen; picture: string; label: string }[] = [
    { screen: 'play', picture: COVERS[suggestion(state)], label: p('play') },
    {
      screen: 'messages',
      picture:
        state.people.find((one) => one.name === state.messages.at(-1)?.from)?.picture ??
        state.people[0]?.picture ??
        'thing:phone',
      label: p('messages'),
    },
    { screen: 'day', picture: 'thing:clock', label: p('myday') },
    { screen: 'help', picture: 'thing:bell', label: p('help') },
  ];
  return (
    <div className={`p-home ${part === 'night' ? 'at-night' : ''}`}>
      <img src={`/scenes/land-${part}.webp`} alt="" className="land" />
      <div className="p-top">
        <div className="hello">
          <h1>
            {greeting === 'night' || greeting === 'afternoon'
              ? name
              : `${circle.text(greeting)}, ${name}`}
          </h1>
          <p>
            {dates.long(now)}, {dates.time(now)}
          </p>
        </div>
        <Gate onOpen={onFamily} />
      </div>
      <div className="row">
        <button className="button pale" onClick={() => void speak(greeting, 'choose')}>
          <Icon name="speaker" /> {p('listen')}
        </button>
        <button
          className="button pale"
          onClick={onClock}
          aria-label={p('clock')}
          title={p('clock')}
        >
          <Icon name="clock" />
        </button>
      </div>
      <nav className="p-menu" aria-label={p('home')}>
        {cards.map(({ screen, picture, label }) => (
          <button key={label} className="p-card sheet" onClick={() => go(screen)}>
            <Picture of={picture} />
            {label}
            {screen === 'messages' && fresh > 0 && <span className="badge">{fresh}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
};

const PlayMenu = ({ go }: { go: (screen: Screen) => void }) => {
  const { circle, state, p, speak } = useCircle();
  const today = suggestion(state);
  useEffect(() => {
    void speak('choose');
    return hush;
  }, [speak]);
  useWord((word) => {
    if (word === 'stop') go('home');
    else if (word === 'yes') go({ visit: today, n: 0 });
    else return false;
    return true;
  });
  const rest = ACTIVITIES.filter((activity) => activity !== today && canPlay(state, activity));
  return (
    <div className="p-page">
      <div className="p-bar">
        <button className="button pale" onClick={() => go('home')}>
          <Icon name="back" /> {p('back')}
        </button>
      </div>
      <h1>{circle.text('choose')}</h1>
      <div className="p-list">
        <button className="p-card sheet first" onClick={() => go({ visit: today, n: 0 })}>
          <Picture of={COVERS[today]} />
          <span>
            <small>{p('today')}</small>
            {p(today)}
          </span>
        </button>
        {rest.map((activity) => (
          <button
            key={activity}
            className="p-card sheet"
            onClick={() => go({ visit: activity, n: 0 })}
          >
            <Picture
              of={
                activity === 'faces' ? (state.people[0]?.picture ?? COVERS.faces) : COVERS[activity]
              }
            />
            {p(activity)}
          </button>
        ))}
      </div>
    </div>
  );
};

/** Keeps the screen on, so that the tablet can be a clock on the shelf. */
const useAwake = () => {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const hold = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock?.request('screen').then(
        (now) => (lock = now),
        () => {},
      );
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, []);
};

const Screens = ({
  onFamily,
  trial,
  onTrialEnd,
}: {
  onFamily: () => void;
  trial: Slot | null;
  onTrialEnd?: () => void;
}) => {
  const { circle, state, speak, p } = useCircle();
  const [screen, setScreen] = useState<Screen>('home');
  const [awake, setAwake] = useState(isAwake);
  const [resting, setResting] = useState(false);
  const last = useRef(0);
  const now = useNow();
  useAwake();
  const go = (next: Screen) => {
    setScreen(next);
    scrollTo({ top: 0 });
  };
  useEffect(() => {
    last.current = Date.now();
    const touched = () => (last.current = Date.now());
    const timer = setInterval(() => {
      if (isSpeaking()) touched();
      else if (Date.now() - last.current > IDLE) {
        setResting(true);
        setScreen((old) => (typeof old === 'object' ? old : 'home'));
      }
    }, 5000);
    addEventListener('pointerdown', touched);
    addEventListener('keydown', touched);
    return () => {
      clearInterval(timer);
      removeEventListener('pointerdown', touched);
      removeEventListener('keydown', touched);
    };
  }, []);
  useWord((word) => {
    if (word !== 'help') return false;
    setResting(false);
    go('help');
    return true;
  });
  const begin = () => {
    wakeAudio();
    setAwake(true);
    const part = partOfDay(Date.now());
    void speak(part === 'day' ? 'afternoon' : part, 'choose');
  };
  // During a game a reminder waits until the visit is over.
  const due = trial ?? (typeof screen === 'object' ? null : dueReminder(state, now));
  if (!awake && !due)
    return (
      <button className="plain p-focus begin" onClick={begin}>
        <img src={`/scenes/land-${partOfDay(now)}.webp`} alt="" className="land" />
        <Lamp />
        <span className="button big">{p('wake')}</span>
      </button>
    );
  const home = () => go('home');
  return (
    <>
      <div className="screens" inert={resting || !!due}>
        {screen === 'home' ? (
          <Home go={go} onFamily={onFamily} onClock={() => setResting(true)} />
        ) : screen === 'play' ? (
          <PlayMenu go={go} />
        ) : screen === 'messages' ? (
          <Messages onHome={home} />
        ) : screen === 'day' ? (
          <MyDay onHome={home} />
        ) : screen === 'help' ? (
          <Help onHome={home} />
        ) : (
          <Visit
            key={`${screen.visit} ${screen.n}`}
            activity={screen.visit}
            onHome={home}
            onAgain={() => setScreen({ ...screen, n: screen.n + 1 })}
          />
        )}
      </div>
      {resting && !due && (
        <DayClock
          onWake={() => {
            last.current = Date.now();
            setResting(false);
            void speak(
              circle.voice(partOfDay(Date.now()) === 'day' ? 'afternoon' : partOfDay(Date.now())),
              'choose',
            );
          }}
        />
      )}
      {due && (
        <ReminderScreen
          slot={due}
          onClose={() => {
            setAwake(true);
            onTrialEnd?.();
          }}
        />
      )}
    </>
  );
};

export const PersonApp = ({
  onFamily,
  trial = null,
  onTrialEnd,
}: {
  onFamily: () => void;
  trial?: Slot | null;
  onTrialEnd?: () => void;
}) => {
  const { language } = useCircle();
  return (
    <main className="person" lang={language} id="main">
      <Ears>
        <Screens onFamily={onFamily} trial={trial} {...(onTrialEnd ? { onTrialEnd } : {})} />
      </Ears>
    </main>
  );
};
