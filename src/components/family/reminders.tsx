'use client';
import { useState } from 'react';
import { saveFile } from '../../client/photo.ts';
import { newId } from '../../core/bytes.ts';
import { makeCalendar } from '../../core/calendar.ts';
import { dayOf } from '../../core/dates.ts';
import { REMINDER_KINDS, type Reminder } from '../../core/events.ts';
import { Icon } from '../icons.tsx';
import { REMINDER_PICTURES } from '../person/screens.tsx';
import { Picture, useCircle } from '../use-circle.tsx';

const fresh = (): Reminder => ({
  id: newId(),
  kind: 'medicine',
  title: '',
  times: ['08:00'],
  days: [],
  from: dayOf(Date.now()),
  alert: true,
});
/** 3 January 2027 is a Sunday. */
const dayName = (day: number) => new Date(2027, 0, 3 + day, 12);

const Form = ({ start, onEnd }: { start: Reminder; onEnd: () => void }) => {
  const { circle, f, p, dates } = useCircle();
  const [reminder, setReminder] = useState(start);
  const set = (change: Partial<Reminder>) => setReminder({ ...reminder, ...change });
  const [today] = useState(() => dayOf(Date.now()));
  const once = reminder.kind === 'appointment';
  const save = async () => {
    const { date, ...rest } = reminder;
    const times = [...new Set(reminder.times)].sort();
    await circle.add('reminder', {
      ...rest,
      times,
      ...(once ? { date: date ?? dayOf(Date.now()), days: [] } : {}),
    });
    onEnd();
  };
  return (
    <form
      className="sheet pad stack"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <fieldset className="choices">
        <legend>{f('kind')}</legend>
        {REMINDER_KINDS.map((kind) => (
          <label key={kind} className="choice sheet">
            <input
              type="radio"
              name="kind"
              checked={reminder.kind === kind}
              onChange={() => set({ kind, alert: kind === 'medicine' || kind === 'appointment' })}
            />
            <Picture of={REMINDER_PICTURES[kind]} />
            {p(kind)}
          </label>
        ))}
      </fieldset>
      <label>
        {f('title')}
        <input
          value={reminder.title}
          maxLength={80}
          onChange={(event) => set({ title: event.target.value })}
        />
      </label>
      {once && (
        <label>
          {f('date')}
          <input
            type="date"
            required
            min={today}
            value={reminder.date ?? ''}
            onChange={(event) => set({ date: event.target.value })}
          />
        </label>
      )}
      <div className="row">
        {reminder.times.map((time, i) => (
          <label key={i} className="time-field">
            {f('time')}
            <input
              type="time"
              required
              value={time}
              onChange={(event) => set({ times: reminder.times.with(i, event.target.value) })}
            />
            {i > 0 && (
              <button
                type="button"
                className="button pale small"
                aria-label={f('remove')}
                onClick={() => set({ times: reminder.times.filter((_, n) => n !== i) })}
              >
                <Icon name="stop" />
              </button>
            )}
          </label>
        ))}
        {!once && reminder.times.length < 8 && (
          <button
            type="button"
            className="button pale small"
            onClick={() => set({ times: [...reminder.times, '20:00'] })}
          >
            <Icon name="plus" /> {f('addTime')}
          </button>
        )}
      </div>
      {!once && (
        <fieldset className="row days">
          <legend>{f('days')}</legend>
          <label className="day">
            <input
              type="checkbox"
              checked={reminder.days.length === 0}
              onChange={() => set({ days: [] })}
            />
            {f('everyday')}
          </label>
          {[1, 2, 3, 4, 5, 6, 0].map((day) => (
            <label key={day} className="day">
              <input
                type="checkbox"
                checked={reminder.days.includes(day)}
                onChange={(event) =>
                  set({
                    days: event.target.checked
                      ? [...reminder.days, day]
                      : reminder.days.filter((d) => d !== day),
                  })
                }
              />
              {dates.letter(dayName(day))}
            </label>
          ))}
        </fieldset>
      )}
      <label className="tick">
        <input
          type="checkbox"
          checked={reminder.alert}
          onChange={(event) => set({ alert: event.target.checked })}
        />
        {f('alertMe')}
      </label>
      <div className="row">
        <button className="button green">{f('save')}</button>
        <button type="button" className="button pale" onClick={onEnd}>
          {f('cancel')}
        </button>
      </div>
    </form>
  );
};

export const Reminders = () => {
  const { circle, state, f, p, dates } = useCircle();
  const [open, setOpen] = useState<Reminder | null>(null);
  const titleOf = (reminder: Reminder) =>
    reminder.title ? `${p(reminder.kind)}: ${reminder.title}` : p(reminder.kind);
  const clock = (time: string) => dates.time(new Date(`2027-01-03T${time}:00`));
  const when = (reminder: Reminder) =>
    [
      reminder.date
        ? dates.short(new Date(`${reminder.date}T12:00:00`))
        : reminder.days.length === 0
          ? f('everyday')
          : reminder.days.map((day) => dates.letter(dayName(day))).join(' '),
      reminder.times.map(clock).join(', '),
    ].join(' · ');
  if (open) return <Form key={open.id} start={open} onEnd={() => setOpen(null)} />;
  return (
    <div className="stack">
      <div className="heading">
        <h2>{f('reminders')}</h2>
        <button className="button green" onClick={() => setOpen(fresh())}>
          <Icon name="plus" /> {f('newReminder')}
        </button>
      </div>
      {state.reminders.length === 0 && <p>{f('noReminders')}</p>}
      <ul className="cards">
        {state.reminders.map((reminder) => (
          <li key={reminder.id} className="sheet pad">
            <Picture of={REMINDER_PICTURES[reminder.kind]} />
            <div className="stack">
              <strong>{titleOf(reminder)}</strong>
              <span>{when(reminder)}</span>
              <div className="row">
                <button
                  className="button pale small"
                  onClick={() => {
                    const { at: _, ...rest } = reminder;
                    setOpen(rest);
                  }}
                >
                  {f('edit')}
                </button>
                <button
                  className="button pale small"
                  onClick={() => void circle.add('reminder.off', { id: reminder.id })}
                >
                  {f('remove')}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {state.reminders.length > 0 && (
        <div className="sheet pad stack">
          <p>{f('calendarWhy')}</p>
          <button
            className="button gold"
            onClick={() =>
              saveFile('kithlight.ics', makeCalendar(state.reminders, titleOf), 'text/calendar')
            }
          >
            <Icon name="clock" /> {f('calendar')}
          </button>
        </div>
      )}
    </div>
  );
};
