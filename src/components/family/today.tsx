'use client';
import { useState } from 'react';
import { speak } from '../../client/audio.ts';
import { shrinkPhoto } from '../../client/photo.ts';
import { newId, type Bytes } from '../../core/bytes.ts';
import { dayOf } from '../../core/dates.ts';
import { alertsFor, type Alert } from '../../core/insight.ts';
import { slotsOn } from '../../core/reminders.ts';
import { Icon } from '../icons.tsx';
import { REMINDER_PICTURES, useSlotName } from '../person/screens.tsx';
import { PlayButton, Recorder } from '../recorder.tsx';
import { Picture, useCircle, useNow } from '../use-circle.tsx';
import { Notes, WeekNumbers } from './progress.tsx';

/** Who writes from this phone. Kept here only, so nobody has to type it twice. */
export const useSender = () => {
  const { circle } = useCircle();
  const key = circle.demo ? '' : 'kithlight-sender';
  const [name, setName] = useState(() =>
    key
      ? (localStorage.getItem(key) ?? '')
      : (circle.state.people.find((one) => one.id === 'mitali')?.name ?? ''),
  );
  return [
    name,
    (value: string) => {
      setName(value);
      if (key) localStorage.setItem(key, value);
    },
  ] as const;
};

const AlertCard = ({ alert }: { alert: Alert }) => {
  const { circle, f, name, dates } = useCircle();
  const nameOf = useSlotName();
  const [title, more] =
    alert.kind === 'help'
      ? [f('alertHelp', { name, time: dates.both(alert.at) }), f('alertHelpMore')]
      : alert.kind === 'missed'
        ? [
            f('alertMissed', { what: nameOf(alert.slot), time: dates.both(alert.at) }),
            f('alertMissedMore'),
          ]
        : alert.kind === 'quiet'
          ? [f('alertQuiet', { name, days: alert.days }), f('alertQuietMore')]
          : [f('alertChange'), f('alertChangeMore')];
  return (
    <div className={`sheet pad alert ${alert.kind}`}>
      <Icon name={alert.kind === 'help' ? 'bell' : 'alert'} />
      <div className="stack">
        <h3>{title}</h3>
        <p>{more}</p>
        {alert.kind === 'help' && (
          <button
            className="button small"
            onClick={() => void circle.add('helped', { until: alert.at })}
          >
            {f('seen')}
          </button>
        )}
        {alert.kind === 'missed' && (
          <button
            className="button small green"
            onClick={() =>
              void circle.add('answer', {
                reminder: alert.slot.reminder.id,
                slot: alert.slot.slot,
                done: true,
              })
            }
          >
            <Icon name="check" /> {f('markDone')}
          </button>
        )}
      </div>
    </div>
  );
};

const SendMessage = () => {
  const { circle, f, p } = useCircle();
  const [from, setFrom] = useSender();
  const [text, setText] = useState('');
  const [voice, setVoice] = useState<Bytes | null>(null);
  const [photo, setPhoto] = useState<Bytes | null>(null);
  const [sent, setSent] = useState(false);
  const send = async () => {
    await circle.add('message', {
      id: newId(),
      from: from.trim(),
      by: 'family',
      text: text.trim(),
      ...(voice ? { sound: await circle.keep(voice) } : {}),
      ...(photo ? { picture: await circle.keep(photo) } : {}),
    });
    setText('');
    setVoice(null);
    setPhoto(null);
    setSent(true);
  };
  return (
    <form
      className="sheet pad stack"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      onChange={() => setSent(false)}
    >
      <h3>{f('sendMessage')}</h3>
      <label>
        {f('yourName')}
        <input
          value={from}
          maxLength={60}
          required
          onChange={(event) => setFrom(event.target.value)}
        />
      </label>
      <label>
        {f('messageText')}
        <textarea
          rows={3}
          maxLength={600}
          value={text}
          required={!voice}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <div className="row">
        <Recorder onSound={setVoice} label={voice ? f('recordAgain') : f('record')} />
        {voice && <PlayButton bytes={voice} label={f('listen')} />}
        <label className="button pale file">
          {photo ? <Icon name="check" /> : <Icon name="plus" />}{' '}
          {photo ? f('photoReady') : f('addPhoto')}
          <input
            type="file"
            accept="image/*"
            className="quiet"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void shrinkPhoto(file).then(setPhoto, () => setPhoto(null));
            }}
          />
        </label>
      </div>
      <button className="button">{f('send')}</button>
      <p role="status">{sent && f('sentOk')}</p>
      <MessageList />
      <span className="quiet">{p('messages')}</span>
    </form>
  );
};

const MessageList = () => {
  const { circle, state, f, p, dates } = useCircle();
  const list = state.messages.slice(-5).reverse();
  return (
    <ul className="notes">
      {list.map((message) => (
        <li key={message.id}>
          <p>
            <b>{message.from}:</b> {message.text}
          </p>
          {message.sound && (
            <button
              type="button"
              className="button pale small"
              onClick={() => void speak(circle.sound(message.sound!))}
            >
              <Icon name="play" /> {p('listen')}
            </button>
          )}
          <small>
            {dates.both(message.at)}
            {message.by === 'family' &&
              `, ${message.seen ? f('heardAt', { when: dates.both(message.seen) }) : f('notHeard')}`}
          </small>
        </li>
      ))}
    </ul>
  );
};

export const Today = () => {
  const { circle, state, f, dates, p } = useCircle();
  const now = useNow(20_000);
  const nameOf = useSlotName();
  const [from] = useSender();
  const alerts = alertsFor(state, now);
  const slots = slotsOn(state, dayOf(now), now);
  const last = state.sessions.at(-1);
  const status = { done: 'stDone', later: 'stLater', now: 'stNow', missed: 'stMissed' } as const;
  return (
    <div className="stack">
      <h2>{dates.long(now)}</h2>
      {alerts.length === 0 && (
        <p className="sheet pad fine">
          <Icon name="check" /> {f('allwell')}
        </p>
      )}
      {alerts.map((alert) => (
        <AlertCard
          key={`${alert.kind} ${alert.kind === 'missed' ? alert.slot.reminder.id + alert.slot.slot : alert.at}`}
          alert={alert}
        />
      ))}
      <WeekNumbers now={now} />
      <div className="two">
        <section className="sheet pad stack">
          <h3>{f('dayPlan')}</h3>
          {slots.length === 0 && <p>{f('noReminders')}</p>}
          <ul className="plan">
            {slots.map((slot) => (
              <li key={`${slot.reminder.id} ${slot.slot}`} className={slot.status}>
                <Picture of={REMINDER_PICTURES[slot.reminder.kind]} />
                <span>
                  <b>{nameOf(slot)}</b>
                  {dates.time(slot.at)}
                </span>
                <em>{f(status[slot.status])}</em>
              </li>
            ))}
          </ul>
          <p className="soft">
            {f('lastPlayed', {
              when: last ? `${p(last.activity)}, ${dates.both(last.end)}` : f('never'),
            })}
          </p>
        </section>
        <SendMessage />
      </div>
      <Notes
        onNote={(text) =>
          circle.add('note', { id: newId(), text, from: from || f('roleFamily'), role: 'family' })
        }
      />
    </div>
  );
};
