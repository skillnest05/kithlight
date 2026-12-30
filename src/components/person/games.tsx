'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { signal } from '../../client/audio.ts';
import { random } from '../../core/random.ts';
import {
  facesRound,
  findRound,
  morningRound,
  pairsRound,
  patternRound,
  whichRound,
  type Weave as Shape,
} from '../../core/play/rounds.ts';
import { THINGS, type Thing } from '../../core/play/things.ts';
import { Icon } from '../icons.tsx';
import { Picture, useCircle } from '../use-circle.tsx';
import { Weave } from '../weave.tsx';
import { useWord } from './ears.tsx';

export interface GameProps {
  level: number;
  seed: number;
  /** Whom to ask for, in the game with faces. */
  person?: string;
  onDone: (result: { ok: boolean; took: number; item?: string }) => void;
}
const PRAISE = ['right', 'welldone', 'nice'] as const;

/** Asks aloud, measures the time until the first answer, and repeats the question on "again". */
const useQuestion = (seed: number, ask: () => Promise<boolean>) => {
  const start = useRef(0);
  const took = useRef<number | null>(null);
  const asking = useRef(ask);
  useEffect(() => {
    asking.current = ask;
  });
  useEffect(() => {
    start.current = Date.now();
    took.current = null;
    void asking.current();
  }, [seed]);
  useWord((word) => {
    if (word !== 'again') return false;
    void asking.current();
    return true;
  });
  return {
    answered: () => (took.current ??= (Date.now() - start.current) / 1000),
  };
};

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * One question with some answers. Nothing is ever called wrong: after a miss the right answer
 * lights up, is said aloud, and the person touches it. So every question ends well.
 */
const useChoice = <T,>(
  props: GameProps,
  answer: T,
  ask: () => Promise<boolean>,
  tell: () => Promise<boolean>,
  item?: string,
) => {
  const { speak } = useCircle();
  const [state, setState] = useState<'open' | 'shown' | 'done'>('open');
  const [missed, setMissed] = useState<T | null>(null);
  const { answered } = useQuestion(props.seed, ask);
  const end = async (ok: boolean) => {
    const took = answered();
    setState('done');
    void signal('chime');
    if (ok) await speak(PRAISE[props.seed % 3]!);
    else await speak('nice');
    await pause(700);
    props.onDone({ ok, took, ...(item ? { item } : {}) });
  };
  const show = () => {
    answered();
    setState('shown');
    void tell();
  };
  const choose = (value: T) => {
    if (state === 'done') return;
    if (value === answer) void end(state === 'open');
    else if (state === 'open') {
      setMissed(value);
      show();
    }
  };
  const look = (value: T) =>
    value === answer
      ? state === 'open'
        ? ''
        : 'right'
      : state !== 'open' || value === missed
        ? 'dim'
        : '';
  return { state, choose, look, show, ask };
};

const Hint = ({
  game,
}: {
  game: { state: string; show: () => void; ask: () => Promise<boolean> };
}) => {
  const { p } = useCircle();
  return (
    <div className="row center hint">
      <button className="button pale" onClick={() => void game.ask()}>
        <Icon name="speaker" /> {p('again')}
      </button>
      {game.state === 'open' && (
        <button className="button pale" onClick={game.show}>
          {p('show')}
        </button>
      )}
    </div>
  );
};

export const Faces = (props: GameProps) => {
  const { circle, state, speak, p } = useCircle();
  const { people } = state;
  const round = useMemo(
    () =>
      facesRound(
        props.level,
        props.person!,
        people.map((one) => one.id),
        random(props.seed),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- One round stays the same while it is played.
    [props.seed],
  );
  const person = people.find((one) => one.id === round.person) ?? people[0]!;
  const nameOf = (one = person) => circle.spoken(one.name, one.sayName);
  const game = useChoice(
    props,
    person.id,
    () => speak('who'),
    () => speak('thisone', person.hello ? circle.sound(person.hello) : nameOf()),
    person.id,
  );
  return (
    <div className="game">
      <h1>{p('faces')}</h1>
      <Picture of={person.picture} className="photo" alt="" />
      <div className="options">
        {round.options.map((id) => {
          const one = people.find((other) => other.id === id);
          return (
            one && (
              <button
                key={id}
                className={`option name sheet ${game.look(id)}`}
                onClick={() => game.choose(id)}
              >
                {one.name}
                {game.state !== 'open' && id === person.id && one.relation && (
                  <small className="relation">{one.relation}</small>
                )}
              </button>
            )
          );
        })}
      </div>
      <Hint game={game} />
    </div>
  );
};

export const Pattern = (props: GameProps) => {
  const { speak, p } = useCircle();
  const round = useMemo(
    () => patternRound(props.level, random(props.seed)),
    [props.level, props.seed],
  );
  const id = (weave: Shape) => `${weave.colour} ${weave.motif}`;
  const game = useChoice(
    props,
    id(round.answer),
    () => speak('row'),
    () => speak('thisone'),
  );
  return (
    <div className="game">
      <h1>{p('pattern')}</h1>
      <div className="woven sheet">
        {round.row.map((weave, i) => (
          <div key={i}>
            <Weave {...weave} label={id(weave)} />
          </div>
        ))}
        <div className={game.state === 'open' ? 'gap' : ''}>
          {game.state === 'open' ? '?' : <Weave {...round.answer} />}
        </div>
      </div>
      <div className="options">
        {round.options.map((weave) => (
          <button
            key={id(weave)}
            className={`option weaving sheet ${game.look(id(weave))}`}
            onClick={() => game.choose(id(weave))}
          >
            <Weave {...weave} label={id(weave)} />
          </button>
        ))}
      </div>
      <Hint game={game} />
    </div>
  );
};

export const Which = (props: GameProps) => {
  const { circle, speak, p } = useCircle();
  const round = useMemo(() => {
    const own = circle.state.profile?.ownLanguage;
    const named = own
      ? THINGS.filter((thing) => circle.state.phrases.get(`things.${thing}`)?.sound)
      : THINGS;
    return whichRound(props.level, named, random(props.seed));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- One round stays the same while it is played.
  }, [props.seed]);
  const name = (thing: Thing) =>
    round.sound === 'umbrella' && thing === 'umbrella' ? 'sounds.rain' : `things.${thing}`;
  const sound = [{ url: `/sound/${round.sound}.mp3` }];
  const game = useChoice(
    props,
    round.thing,
    () => (round.sound ? speak('sound', sound) : speak('which', name(round.thing))),
    () => speak('thisone', name(round.thing)),
    round.thing,
  );
  return (
    <div className="game">
      <h1>{round.sound ? circle.text('sound') : circle.text(name(round.thing))}</h1>
      {round.sound && game.state === 'open' && (
        <button
          className="button gold sound-button"
          onClick={() => void speak(sound)}
          aria-label={p('listen')}
        >
          <Icon name="speaker" />
        </button>
      )}
      <div className="options">
        {round.options.map((thing) => (
          <button
            key={thing}
            className={`option thing sheet ${game.look(thing)}`}
            onClick={() => game.choose(thing)}
          >
            <Picture of={`thing:${thing}`} alt={round.sound ? circle.text(name(thing)) : ''} />
            <span className={round.sound || game.state !== 'open' ? '' : 'quiet'}>
              {circle.text(name(thing))}
            </span>
          </button>
        ))}
      </div>
      <Hint game={game} />
    </div>
  );
};

/** So many in a row that the pictures become as large as possible: on a wide screen, on a tall one. */
const ROWS: Record<number, [number, number]> = {
  2: [2, 2],
  3: [3, 2],
  4: [4, 2],
  5: [5, 2],
  6: [3, 2],
  7: [4, 2],
  8: [4, 2],
  9: [3, 3],
  10: [5, 2],
  12: [4, 3],
  16: [8, 4],
};
const columns = (cells: number) => {
  const [wide, tall] = ROWS[cells]!;
  const n = innerWidth > innerHeight ? wide : tall;
  return { '--columns': n, '--shape': n / Math.ceil(cells / n) } as CSSProperties;
};

export const Pairs = (props: GameProps) => {
  const { speak, p, say } = useCircle();
  const round = useMemo(
    () => pairsRound(props.level, THINGS, random(props.seed)),
    [props.level, props.seed],
  );
  const [turned, setTurned] = useState<number[]>([]);
  const [found, setFound] = useState<Thing[]>([]);
  const [misses, setMisses] = useState(0);
  const locked = useRef(false);
  const { answered } = useQuestion(props.seed, () => speak('pairs'));
  const first = turned.length === 1 ? round.cards[turned[0]!] : undefined;
  // After some misses the second card lights up, so that the game always ends well.
  const helps = misses > round.allowed && first;
  const touch = async (key: number) => {
    const { thing } = round.cards[key]!;
    if (locked.current || turned.includes(key) || found.includes(thing)) return;
    answered();
    if (!first) {
      setTurned([key]);
      void speak(`things.${thing}`);
      return;
    }
    locked.current = true;
    setTurned([...turned, key]);
    if (first.thing === thing) {
      void signal('chime');
      const all = [...found, thing];
      setFound(all);
      setTurned([]);
      if (all.length * 2 === round.cards.length) {
        await speak('found');
        await pause(700);
        props.onDone({ ok: misses <= round.allowed, took: answered() });
        return;
      }
      void speak('pair');
    } else {
      setMisses(misses + 1);
      await speak(`things.${thing}`);
      await pause(1100);
      setTurned([]);
    }
    locked.current = false;
  };
  return (
    <div className="game">
      <h1>{p('pairs')}</h1>
      <div className="board" style={columns(round.cards.length)}>
        {round.cards.map(({ key, thing }) => {
          const isFound = found.includes(thing);
          const isOpen = round.open || isFound || turned.includes(key);
          const light = isFound || turned.includes(key) || (helps && helps.thing === thing);
          return isOpen ? (
            <button
              key={key}
              className={`cell sheet ${light ? 'right' : ''} ${isFound ? 'dim' : ''}`}
              disabled={isFound}
              onClick={() => void touch(key)}
            >
              <Picture of={`thing:${thing}`} alt={say(`things.${thing}`)} />
            </button>
          ) : (
            <button
              key={key}
              className={`cell sheet turned ${light ? 'right' : ''}`}
              aria-label={`${key + 1}`}
              onClick={() => void touch(key)}
            >
              <Weave motif="diamond" colour="gold" />
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const Find = (props: GameProps) => {
  const { speak, p, say } = useCircle();
  const round = useMemo(
    () => findRound(props.level, THINGS, random(props.seed)),
    [props.level, props.seed],
  );
  const [marked, setMarked] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const over = useRef(false);
  const { answered } = useQuestion(props.seed, () => speak('find', `things.${round.wanted}`));
  const touch = async (cell: number) => {
    if (over.current || marked.includes(cell)) return;
    answered();
    if (round.cells[cell] !== round.wanted) {
      setMisses(misses + 1);
      void speak(misses >= round.allowed ? 'together' : 'look');
      return;
    }
    void signal('chime');
    const all = [...marked, cell];
    setMarked(all);
    if (all.length < round.count) return;
    over.current = true;
    await speak('found');
    await pause(700);
    props.onDone({ ok: misses <= round.allowed, took: answered(), item: round.wanted });
  };
  return (
    <div className="game">
      <h1>{p('find')}</h1>
      <Picture
        of={`thing:${round.wanted}`}
        className="wanted"
        alt={say(`things.${round.wanted}`)}
      />
      <div className="board" style={columns(round.cells.length)}>
        {round.cells.map((thing, i) => {
          const right = marked.includes(i) || (misses > round.allowed && thing === round.wanted);
          return (
            <button
              key={i}
              className={`cell sheet ${right ? 'right' : ''}`}
              aria-pressed={marked.includes(i)}
              onClick={() => void touch(i)}
            >
              <Picture of={`thing:${thing}`} alt={say(`things.${thing}`)} />
              {marked.includes(i) && (
                <span className="mark">
                  <Icon name="check" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const Morning = (props: GameProps) => {
  const { circle, state, speak } = useCircle();
  const steps = state.routine;
  const round = useMemo(
    () => morningRound(props.level, steps.length, random(props.seed)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- One round stays the same while it is played.
    [props.seed],
  );
  const [placed, setPlaced] = useState(0);
  const [misses, setMisses] = useState(0);
  const [shown, setShown] = useState(false);
  const over = useRef(false);
  const question = placed === 0 ? 'first' : 'next';
  const { answered } = useQuestion(props.seed, () => speak(question));
  const voiceOf = (step: number) => circle.spoken(steps[step]!.label, steps[step]!.sound);
  const touch = async (step: number) => {
    const at = round.order.indexOf(step);
    if (over.current || at < placed) return;
    answered();
    if (at !== placed) {
      setMisses(misses + (shown ? 0 : 1));
      setShown(true);
      void speak('thisone', voiceOf(round.order[placed]!));
      return;
    }
    setShown(false);
    setPlaced(at + 1);
    void signal('chime');
    if (at + 1 < round.order.length) return void speak(voiceOf(step), 'next');
    over.current = true;
    await speak(voiceOf(step), PRAISE[props.seed % 3]!);
    await pause(900);
    props.onDone({ ok: misses <= round.allowed, took: answered() });
  };
  return (
    <div className="game steps">
      <h1>{circle.text(question)}</h1>
      <div className="board" style={columns(round.shown.length)}>
        {round.shown.map((step) => {
          const at = round.order.indexOf(step);
          const isPlaced = at < placed;
          return (
            <button
              key={step}
              className={`cell sheet ${shown && at === placed ? 'right' : ''} ${isPlaced ? 'placed' : ''}`}
              aria-disabled={isPlaced}
              onClick={() => void touch(step)}
            >
              <Picture of={steps[step]!.picture} />
              {isPlaced && <span className="number">{at + 1}</span>}
              {steps[step]!.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
