'use client';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { hush } from '../../client/audio.ts';
import { isTired, learn, learnAll, nextLevel, type Abilities } from '../../core/adapt.ts';
import { newId } from '../../core/bytes.ts';
import type { Activity, DataOf, Round, Skill } from '../../core/events.ts';
import { ROUNDS } from '../../core/play/rounds.ts';
import { random, shuffle } from '../../core/random.ts';
import { dueNow, memories, remember, soonest } from '../../core/spaced.ts';
import type { FamilyState } from '../../core/state.ts';
import { Icon } from '../icons.tsx';
import { Picture, useCircle } from '../use-circle.tsx';
import { useWord } from './ears.tsx';
import { Faces, Find, Morning, Pairs, Pattern, Which, type GameProps } from './games.tsx';

/** What can be played with what the family has added so far. */
export const canPlay = (state: FamilyState, activity: Activity): boolean =>
  activity === 'faces'
    ? state.people.length >= 2
    : activity === 'morning'
      ? state.routine.length >= 3
      : true;

const GAMES: Record<Skill, ComponentType<GameProps>> = {
  faces: Faces,
  pairs: Pairs,
  find: Find,
  morning: Morning,
  pattern: Pattern,
  which: Which,
};
type Ending = DataOf<'session'>['ended'];

/** One visit to one activity. It ends by itself, sooner when the person gets tired. */
export const Visit = ({
  activity,
  onHome,
  onAgain,
}: {
  activity: Activity;
  onHome: () => void;
  onAgain: () => void;
}) => {
  const { circle, p, speak } = useCircle();
  const [start] = useState(() => Date.now());
  const [ended, setEnded] = useState<Ending | null>(null);
  const saved = useRef(false);
  const save = (rounds: Round[], how: Ending) => {
    if (saved.current) return;
    saved.current = true;
    const end = Date.now();
    // Opening and closing at once is not a visit.
    if (rounds.length === 0 && end - start < 20_000) return;
    void circle.add('session', { id: newId(), activity, start, end, rounds, ended: how });
  };
  const rounds = useRef<Round[]>([]);
  const finish = (how: 'finished' | 'tired') => {
    save(rounds.current, how);
    setEnded(how);
    void speak(how === 'tired' ? 'rest' : 'finish');
  };
  const leave = () => {
    save(rounds.current, 'stopped');
    hush();
    onHome();
  };
  useWord((word) => {
    if (word !== 'stop') return false;
    leave();
    return true;
  });
  if (ended)
    return (
      <div className="p-page">
        <div className="p-focus">
          <div className="ending">
            <img src="/scenes/evening.webp" alt="" width={1200} height={700} />
            <span className="ending-glow" />
          </div>
          <h1>{circle.text(ended === 'tired' ? 'rest' : 'finish')}</h1>
          <div className="row center">
            <button className="button big green" onClick={onHome}>
              {p('home')}
            </button>
            {ended === 'finished' && (
              <button className="button big pale" onClick={onAgain}>
                {p('again')}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  return (
    <div className="p-page">
      <div className="p-bar">
        <button className="button pale" onClick={leave}>
          <Icon name="stop" /> {p('stop')}
        </button>
      </div>
      {activity === 'talk' ? (
        <Talk onEnd={() => finish('finished')} />
      ) : (
        <Rounds skill={activity} onRound={(round) => rounds.current.push(round)} onEnd={finish} />
      )}
    </div>
  );
};

interface Model {
  abilities: Abilities;
  known: ReturnType<typeof memories>;
  last: number;
}
/** The model learns from everything before this visit once, and then from each answer. */
const startModel = (state: FamilyState): Model => ({
  abilities: learnAll(state.profile?.help ?? 1, state.sessions),
  known: memories(
    state.people.map((one) => one.id),
    state.sessions.flatMap((session) => session.rounds),
  ),
  last: state.sessions.at(-1)?.end ?? Date.now(),
});
const planRound = (skill: Skill, { abilities, known }: Model, played: Round[], not?: string) => {
  const person =
    skill === 'faces' ? (dueNow(known, Date.now(), not) ?? soonest(known, not)) : undefined;
  return {
    level: nextLevel(abilities[skill], skill, played),
    seed: Math.floor(Math.random() * 2 ** 31),
    ...(person ? { person } : {}),
  };
};

const Rounds = ({
  skill,
  onRound,
  onEnd,
}: {
  skill: Skill;
  onRound: (round: Round) => void;
  onEnd: (how: 'finished' | 'tired') => void;
}) => {
  const { state } = useCircle();
  const [first] = useState(() => startModel(state));
  const model = useRef(first);
  const played = useRef<Round[]>([]);
  const [round, setRound] = useState(() => planRound(skill, first, []));
  const done: GameProps['onDone'] = ({ ok, took, item }) => {
    const now = Date.now();
    const result: Round = {
      skill,
      level: round.level,
      ok,
      took: Math.round(took * 10) / 10,
      at: now,
      ...(item ? { item } : {}),
    };
    const { abilities, known, last } = model.current;
    const days = played.current.length === 0 ? Math.max(0, now - last) / 86_400_000 : 0;
    played.current = [...played.current, result];
    onRound(result);
    const memory = item && known.get(item);
    model.current = {
      abilities: learn(abilities, result, days),
      known: memory ? new Map(known).set(item, remember(memory, ok, now)) : known,
      last: now,
    };
    if (played.current.length >= ROUNDS[skill]) return onEnd('finished');
    if (isTired(model.current.abilities, played.current)) return onEnd('tired');
    setRound(planRound(skill, model.current, played.current, item));
  };
  useEffect(() => hush, []);
  const Game = GAMES[skill];
  return <Game key={round.seed} {...round} onDone={done} />;
};

type Card = {
  picture?: string;
  title: string;
  more?: string;
  first: () => void;
  then?: () => void;
};
const QUESTIONS = {
  rain: 'umbrella',
  market: 'basket',
  river: 'boat',
  cook: 'pot',
  festival: 'drum',
  school: 'book',
};

/** Songs, sayings and memories. There are no points here and no right answer. */
const Talk = ({ onEnd }: { onEnd: () => void }) => {
  const { circle, state, p, speak } = useCircle();
  const [cards] = useState((): Card[] => {
    const next = random(Date.now());
    const own: Card[] = state.talks.map((talk) => ({
      title: talk.title,
      more: talk.text,
      ...(talk.picture ? { picture: talk.picture } : {}),
      first: () =>
        void (talk.sound
          ? speak('song', circle.sound(talk.sound))
          : speak(circle.spoken(talk.title), 'tell')),
    }));
    if (state.profile?.ownLanguage) return shuffle(own, next);
    const sayings: Card[] = [1, 2, 3].map((n) => ({
      title: `${circle.text(`talk.saying${n}a`)} …`,
      more: `${circle.text(`talk.saying${n}a`)} ${circle.text(`talk.saying${n}b`)}`,
      first: () => void speak('saying', `talk.saying${n}a`),
      then: () => void speak(`talk.saying${n}a`, `talk.saying${n}b`),
    }));
    const questions: Card[] = Object.entries(QUESTIONS).map(([key, thing]) => ({
      title: circle.text(`talk.${key}`),
      picture: `thing:${thing}`,
      first: () => void speak(`talk.${key}`),
    }));
    return shuffle(
      [
        ...shuffle(own, next).slice(0, 2),
        ...shuffle(sayings, next).slice(0, 1),
        ...shuffle(questions, next).slice(0, 2),
      ],
      next,
    );
  });
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const card = cards[at];
  useEffect(() => {
    card?.first();
    return hush;
  }, [card]);
  const forward = () => {
    if (at + 1 >= cards.length) return onEnd();
    setOpen(false);
    setAt(at + 1);
  };
  useWord((word) => {
    if (word === 'again') card?.first();
    else if (word === 'yes') forward();
    else return false;
    return true;
  });
  if (!card)
    return (
      <div className="p-focus">
        <h1>{p('talk')}</h1>
        <button className="button big green" onClick={onEnd}>
          {p('home')}
        </button>
      </div>
    );
  return (
    <div className="p-focus">
      {card.picture && <Picture of={card.picture} />}
      <h1>{open && card.then ? card.more : card.title}</h1>
      {!card.then && card.more && <p>{card.more}</p>}
      <div className="row center">
        <button className="button big pale" onClick={card.first}>
          <Icon name="speaker" /> {p('again')}
        </button>
        {card.then && !open ? (
          <button
            className="button big gold"
            onClick={() => {
              setOpen(true);
              card.then!();
            }}
          >
            {p('endOfSaying')}
          </button>
        ) : (
          <button className="button big green" onClick={forward}>
            {p('next')} <Icon name="next" />
          </button>
        )}
      </div>
    </div>
  );
};
