'use client';
import { useMemo, useState } from 'react';
import { printPart } from '../../client/photo.ts';
import { LEVELS, reasonFor } from '../../core/adapt.ts';
import { SKILLS } from '../../core/events.ts';
import { byDay, compareWeek, favourites, levelLine } from '../../core/insight.ts';
import { confirmed } from '../../core/reminders.ts';
import { isSettled, memories } from '../../core/spaced.ts';
import { Icon } from '../icons.tsx';
import { Picture, useCircle } from '../use-circle.tsx';
import { COVERS } from '../person/covers.ts';
import { LevelLine, Minutes } from './charts.tsx';

/** Three numbers of the last week. */
export const WeekNumbers = ({ now }: { now: number }) => {
  const { state, f } = useCircle();
  const week = useMemo(() => {
    const days = byDay(state, now, 7);
    const sum = (key: 'minutes' | 'rounds' | 'good') =>
      days.reduce((total, day) => total + day[key], 0);
    return {
      minutes: Math.round(sum('minutes')),
      rounds: sum('rounds'),
      good: sum('good'),
      ...confirmed(state, now),
    };
  }, [state, now]);
  const share = (part: number, all: number) =>
    all > 0 ? `${Math.round((100 * part) / all)}%` : '–';
  return (
    <dl className="numbers">
      <div className="sheet">
        <dt>{f('minutesWeek')}</dt>
        <dd>{week.minutes}</dd>
      </div>
      <div className="sheet">
        <dt>{f('wentWell')}</dt>
        <dd>{share(week.good, week.rounds)}</dd>
      </div>
      <div className="sheet">
        <dt>{f('confirmedWeek')}</dt>
        <dd>{share(week.done, week.of)}</dd>
      </div>
    </dl>
  );
};

/** Everything about progress. The family and the health worker see the same page. */
export const Progress = ({ worker = false }: { worker?: boolean }) => {
  const { state, f, p, name, dates } = useCircle();
  const [now] = useState(() => Date.now());
  const help = state.profile?.help ?? 1;
  const change = useMemo(() => compareWeek(state, now), [state, now]);
  const reasons = useMemo(
    () => SKILLS.map((skill) => reasonFor(skill, help, state.sessions)),
    [help, state.sessions],
  );
  const known = memories(
    state.people.map((one) => one.id),
    state.sessions.flatMap((s) => s.rounds),
  );
  const why = { easier: 'whyEasier', harder: 'whyHarder', same: 'whySame', new: 'whyNew' } as const;
  return (
    <section className="stack" data-part="report">
      <div className="heading">
        <h2>{worker ? name : f('progress')}</h2>
        <button className="button pale small no-print" onClick={() => printPart('report')}>
          <Icon name="print" /> {f('print')}
        </button>
      </div>
      <p className="print-only">
        {name}, {dates.long(now)}
      </p>
      <WeekNumbers now={now} />
      <div className={`sheet pad verdict ${change?.clear ? 'clear' : ''}`}>
        <h3>{f('weekCompared', { name })}</h3>
        <p className="strong">
          {change?.clear && <Icon name="alert" />}{' '}
          {f(!change ? 'weekFew' : change.clear ? 'weekLess' : 'weekUsual')}
        </p>
        {change?.clear && <p>{f('alertChangeMore')}</p>}
        <p className="soft">{f('notMedical')}</p>
      </div>
      <div className="sheet pad">
        <Minutes days={byDay(state, now, 28)} />
      </div>
      <div className="sheet pad">
        <h3>{f('levels')}</h3>
        <p className="soft">{f('howChosen')}</p>
        <ul className="levels">
          {reasons.map(({ skill, level, change: how, good, of }) => (
            <li key={skill}>
              <Picture of={COVERS[skill]} />
              <div>
                <strong>{p(skill)}</strong>
                <span className="meter" role="img" aria-label={f('levelOf', { n: level })}>
                  {Array.from({ length: LEVELS }, (_, i) => (
                    <i key={i} className={i < level ? 'on' : ''} />
                  ))}
                </span>
                <span>{f('levelOf', { n: level })}</span>
                <p>{f(why[how], { good, of })}</p>
              </div>
              <LevelLine
                points={levelLine(state, skill)}
                label={`${p(skill)}: ${f('levelOf', { n: level })}`}
              />
            </li>
          ))}
        </ul>
      </div>
      <div className="two">
        <div className="sheet pad">
          <h3>{f('favourites')}</h3>
          <ol className="ranks">
            {favourites(state)
              .slice(0, 4)
              .map(({ activity, times }) => (
                <li key={activity}>
                  <span>{p(activity)}</span> <b>{f('times', { n: times })}</b>
                </li>
              ))}
          </ol>
        </div>
        {state.people.length > 0 && (
          <div className="sheet pad">
            <h3>{f('facesKnown')}</h3>
            <ul className="ranks">
              {state.people.map((one) => {
                const memory = known.get(one.id)!;
                return (
                  <li key={one.id}>
                    <span>{one.name}</span>
                    <b>
                      {f(
                        memory.asked === 0
                          ? 'faceNew'
                          : isSettled(memory)
                            ? 'faceSettled'
                            : 'facePractice',
                      )}
                    </b>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};

export const Notes = ({ onNote }: { onNote: (text: string) => Promise<void> }) => {
  const { state, f, dates } = useCircle();
  const [text, setText] = useState('');
  return (
    <section className="sheet pad stack" data-part="report">
      <h3>{f('notes')}</h3>
      <ul className="notes">
        {[...state.notes]
          .sort((a, b) => b.at - a.at)
          .map((note) => (
            <li key={note.id}>
              <p>{note.text}</p>
              <small>
                {note.from}
                {note.role === 'worker' ? ` (${f('fromWorker')})` : ''}, {dates.both(note.at)}
              </small>
            </li>
          ))}
      </ul>
      <form
        className="stack no-print"
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim()) void onNote(text.trim()).then(() => setText(''));
        }}
      >
        <label>
          {f('addNote')}
          <textarea
            rows={2}
            maxLength={2000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            required
          />
        </label>
        <button className="button small green">{f('save')}</button>
      </form>
    </section>
  );
};
