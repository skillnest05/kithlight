'use client';
import { useEffect, useState } from 'react';
import { hush, signal } from '../../client/audio.ts';
import { newId, type Bytes } from '../../core/bytes.ts';
import { dayOf, partOfDay, timeOf } from '../../core/dates.ts';
import type { ReminderKind } from '../../core/events.ts';
import { slotsOn, type Slot } from '../../core/reminders.ts';
import { Icon } from '../icons.tsx';
import { PlayButton, Recorder } from '../recorder.tsx';
import { Picture, useCircle, useNow } from '../use-circle.tsx';
import { useWord } from './ears.tsx';
import { Land } from './land.tsx';

export const REMINDER_PICTURES: Record<ReminderKind, string> = {
  medicine: 'thing:medicine',
  water: 'thing:water',
  meal: 'thing:rice',
  games: 'thing:drum',
  walk: 'thing:sandals',
  appointment: 'thing:clock',
};
export const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

const Back = ({ onHome }: { onHome: () => void }) => {
  const { p } = useCircle();
  useWord((word) => {
    if (word !== 'stop') return false;
    onHome();
    return true;
  });
  return (
    <div className="p-bar">
      <button className="button pale" onClick={onHome}>
        <Icon name="back" /> {p('back')}
      </button>
    </div>
  );
};

export const Messages = ({ onHome }: { onHome: () => void }) => {
  const { circle, state, p, speak, name, dates } = useCircle();
  const [list] = useState(() => {
    const mine = state.messages.filter((message) => message.by === 'family');
    // New ones first, the oldest of them at the top. Then the last ones that were heard before.
    return [
      ...mine.filter((m) => m.seen === null),
      ...mine
        .filter((m) => m.seen !== null)
        .reverse()
        .slice(0, 5),
    ];
  });
  const [at, setAt] = useState(0);
  const [answer, setAnswer] = useState<'' | 'open' | 'sent'>('');
  const [voice, setVoice] = useState<Bytes | null>(null);
  const message = list[at];
  const play = () =>
    void (message ? speak(circle.spoken(message.text, message.sound)) : speak('nomessage'));
  useEffect(() => {
    play();
    if (message && message.seen === null) void circle.add('seen', { id: message.id });
    return hush;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Plays once for each message.
  }, [message]);
  useWord((word) => {
    if (word !== 'again') return false;
    play();
    return true;
  });
  const send = async () => {
    const sound = await circle.keep(voice!);
    await circle.add('message', { id: newId(), from: name, by: 'person', text: '', sound });
    setVoice(null);
    setAnswer('sent');
  };
  return (
    <div className="p-page">
      <Back onHome={onHome} />
      <div className="p-focus">
        {answer === 'open' ? (
          <>
            <h1>{p('record')}</h1>
            <Recorder big onSound={setVoice} label={voice ? p('again') : p('record')} />
            {voice && (
              <div className="row center">
                <PlayButton bytes={voice} label={p('listen')} />
                <button className="button big" onClick={() => void send()}>
                  {p('send')}
                </button>
              </div>
            )}
          </>
        ) : answer === 'sent' ? (
          <h1 role="status">{p('sent')}</h1>
        ) : message ? (
          <>
            {message.picture && <Picture of={message.picture} />}
            <h1>{p('from', { name: message.from })}</h1>
            <p>{message.text}</p>
            <small>{dates.both(message.at)}</small>
          </>
        ) : (
          <h1>{circle.text('nomessage')}</h1>
        )}
        <div className="row center">
          {message && answer === '' && (
            <button className="button big pale" onClick={play}>
              <Icon name="speaker" /> {p('again')}
            </button>
          )}
          {answer === '' && (
            <button
              className="button big gold"
              onClick={() => {
                hush();
                setAnswer('open');
              }}
            >
              <Icon name="mic" /> {p('record')}
            </button>
          )}
          {at + 1 < list.length && answer !== 'open' && (
            <button
              className="button big green"
              onClick={() => {
                setAnswer('');
                setAt(at + 1);
              }}
            >
              {p('next')} <Icon name="next" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const useSlotName = () => {
  const { p } = useCircle();
  return ({ reminder }: Slot) => reminder.title || p(reminder.kind);
};

export const MyDay = ({ onHome }: { onHome: () => void }) => {
  const { state, p, speak, dates } = useCircle();
  const now = useNow();
  const nameOf = useSlotName();
  const slots = slotsOn(state, dayOf(now), now);
  useEffect(() => {
    void speak(WEEKDAYS[new Date().getDay()]!);
    return hush;
  }, [speak]);
  return (
    <div className="p-page">
      <Back onHome={onHome} />
      <h1>{dates.long(now)}</h1>
      {slots.length === 0 && <p className="center">{p('nothing')}</p>}
      <ul className="slots">
        {slots.map((slot) => (
          <li key={`${slot.reminder.id} ${slot.slot}`} className="slot sheet">
            <Picture of={REMINDER_PICTURES[slot.reminder.kind]} />
            <div>
              <strong>{nameOf(slot)}</strong>
              <span>{dates.time(slot.at)}</span>
            </div>
            <span className="state">
              {slot.done && <Icon name="check" />}
              {slot.done && <span className="quiet">{p('done')}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const Help = ({ onHome }: { onHome: () => void }) => {
  const { circle, state, p, speak } = useCircle();
  const [told, setTold] = useState<'ask' | 'telling' | 'yes' | 'later'>('ask');
  const callable = state.people.filter((one) => one.phone);
  useEffect(() => {
    void speak('helpask');
    return hush;
  }, [speak]);
  const yes = async () => {
    setTold('telling');
    void speak('helptold', 'safe');
    setTold((await circle.callForHelp()) ? 'yes' : 'later');
  };
  useWord((word) => {
    if (told !== 'ask') return false;
    if (word === 'yes' || word === 'help') void yes();
    else if (word === 'no') onHome();
    else return false;
    return true;
  });
  return (
    <div className="p-page">
      <Back onHome={onHome} />
      <div className="p-focus">
        <h1>{circle.text(told === 'ask' ? 'helpask' : 'safe')}</h1>
        {told === 'ask' ? (
          <div className="row center">
            <button className="button big" onClick={() => void yes()}>
              {p('yes')}
            </button>
            <button className="button big pale" onClick={onHome}>
              {p('no')}
            </button>
          </div>
        ) : (
          <p role="status">
            {told === 'yes'
              ? p('told')
              : told === 'later'
                ? p('willtell')
                : circle.text('helptold')}
          </p>
        )}
        <div className="row center">
          {callable.map((one) => (
            <a
              key={one.id}
              className="button big green"
              href={`tel:${one.phone!.replaceAll(/[^+0-9]/g, '')}`}
            >
              <Icon name="phone" /> {p('call', { name: one.name })}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};

/** Fills the screen when something is due, until it is done or put off for ten minutes. */
export const ReminderScreen = ({ slot, onClose }: { slot: Slot; onClose?: () => void }) => {
  const { circle, speak, p, dates } = useCircle();
  const { reminder } = slot;
  const nameOf = useSlotName();
  const ask = () =>
    speak(
      reminder.kind,
      ...(reminder.title && !circle.state.profile?.ownLanguage
        ? [circle.spoken(reminder.title)]
        : []),
      'doneask',
    );
  useEffect(() => {
    let gone = false;
    const call = () =>
      void signal('gentle').then(async () => {
        await new Promise((done) => setTimeout(done, 1200));
        if (!gone) await ask();
      });
    call();
    // Said again each two minutes while nobody answers.
    const timer = setInterval(call, 120_000);
    return () => {
      gone = true;
      clearInterval(timer);
      hush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Once for each reminder.
  }, [slot.slot, reminder.id]);
  const answer = async (done: boolean) => {
    onClose?.();
    await circle.add('answer', { reminder: reminder.id, slot: slot.slot, done });
    void speak(done ? 'noted' : 'later');
  };
  useWord((word) => {
    // A word can be misheard. Medicine therefore only counts as taken after a touch.
    if (word === 'yes' && reminder.kind === 'medicine') void speak('touch');
    else if (word === 'yes') void answer(true);
    else if (word === 'no') void answer(false);
    else if (word === 'again') void ask();
    else return false;
    return true;
  });
  return (
    <div className="over" role="dialog" aria-modal="true" aria-label={nameOf(slot)}>
      <div className="p-focus">
        <Picture of={REMINDER_PICTURES[reminder.kind]} />
        <h1>{circle.text(reminder.kind)}</h1>
        <p>
          {reminder.title ? `${reminder.title}, ` : ''}
          {dates.time(slot.at)}
        </p>
        <div className="row center">
          <button className="button big green" onClick={() => void answer(true)}>
            <Icon name="check" /> {p('done')}
          </button>
          <button className="button big pale" onClick={() => void answer(false)}>
            {p('notyet')}
          </button>
        </div>
      </div>
    </div>
  );
};

/** What the tablet shows while nobody uses it: the day, the part of the day and the time. */
export const DayClock = ({ onWake }: { onWake: () => void }) => {
  const { state, p, dates } = useCircle();
  const now = useNow(1000);
  const part = partOfDay(now);
  const nameOf = useSlotName();
  const next = slotsOn(state, dayOf(now), now).find((slot) => slot.status === 'later');
  return (
    <div className={`over ${part === 'night' ? 'at-night' : ''}`}>
      <button className="day-clock" onClick={onWake}>
        <Land part={part} round={new Date(now).getHours()} />
        <span className="part">{dates.weekday(now)}</span>
        <time className="time" dateTime={timeOf(now)}>
          {dates.time(now).replace(/\s?[^\d:]+$/, '')}
        </time>
        <span className="when sheet">
          <span className="part">{p(`${part}time`)}</span>
          <span className="date">{dates.long(now)}</span>
        </span>
        {next && (
          <span className="coming sheet">
            {p('nextup', { what: nameOf(next), time: dates.time(next.at) })}
          </span>
        )}
      </button>
    </div>
  );
};
