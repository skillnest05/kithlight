import { choicesAt } from '../adapt.ts';
import { pick, shuffle } from '../random.ts';
import { groupOf, SOUNDS, THINGS, type Sound, type Thing } from './things.ts';

/** Every maker takes a level from 1 to 8 and a source of random numbers, and nothing else decides. */
type Next = () => number;

/** Some of the others, near ones first when the level is high. */
const others = (
  thing: Thing,
  count: number,
  level: number,
  pool: readonly Thing[],
  next: Next,
): Thing[] => {
  const rest = pool.filter((other) => other !== thing);
  const near = shuffle(
    rest.filter((other) => groupOf(thing).includes(other)),
    next,
  );
  const far = shuffle(
    rest.filter((other) => !groupOf(thing).includes(other)),
    next,
  );
  const wanted = level >= 7 ? count : level >= 5 ? Math.ceil(count / 2) : 0;
  return [...near.slice(0, wanted), ...far, ...near.slice(wanted)].slice(0, count);
};

export interface FacesRound {
  person: string;
  options: string[];
}
export const facesRound = (
  level: number,
  person: string,
  everyone: readonly string[],
  next: Next,
): FacesRound => {
  const rest = shuffle(
    everyone.filter((id) => id !== person),
    next,
  ).slice(0, choicesAt(level) - 1);
  return { person, options: shuffle([person, ...rest], next) };
};

export interface PairsRound {
  cards: { key: number; thing: Thing }[];
  /** The first levels show all cards. Later ones turn them over. */
  open: boolean;
  /** So many wrong pairs still count as going well. */
  allowed: number;
}
const PAIRS = [2, 3, 2, 3, 4, 5, 6, 8];
export const pairsRound = (level: number, pool: readonly Thing[], next: Next): PairsRound => {
  const count = PAIRS[level - 1]!;
  const things = shuffle(pool, next).slice(0, count);
  const cards = shuffle([...things, ...things], next).map((thing, key) => ({ key, thing }));
  const open = level <= 2;
  return { cards, open, allowed: open ? 1 : Math.ceil(count * 1.4) };
};

export interface FindRound {
  wanted: Thing;
  cells: Thing[];
  count: number;
  allowed: number;
}
const CELLS = [4, 6, 6, 9, 9, 12, 12, 16];
const WANTED = [1, 2, 2, 3, 3, 4, 4, 5];
export const findRound = (level: number, pool: readonly Thing[], next: Next): FindRound => {
  const wanted = pick(pool, next);
  const count = WANTED[level - 1]!;
  const size = CELLS[level - 1]!;
  const kinds = others(wanted, level < 4 ? size : 4, level, pool, next);
  const rest = Array.from({ length: size - count }, (_, i) => kinds[i % kinds.length]!);
  const cells = shuffle([...Array.from({ length: count }, () => wanted), ...rest], next);
  return { wanted, cells, count, allowed: level < 3 ? 0 : 1 };
};

export interface MorningRound {
  /** Places in the routine, in the right order. */
  order: number[];
  shown: number[];
  allowed: number;
}
const STEPS_AT = [2, 2, 3, 3, 4, 5, 6, 7];
export const morningRound = (level: number, steps: number, next: Next): MorningRound => {
  const count = Math.min(STEPS_AT[level - 1]!, steps);
  // Low levels take steps that lie far apart. High ones take neighbours, which is harder.
  const all = Array.from({ length: steps }, (_, i) => i);
  const start = Math.floor(next() * (steps - count + 1));
  const order =
    level % 2 === 1 && count < steps
      ? shuffle(all, next)
          .slice(0, count)
          .sort((a, b) => a - b)
      : all.slice(start, start + count);
  let shown = shuffle(order, next);
  if (shown.every((step, i) => step === order[i])) shown = [...shown.slice(1), shown[0]!];
  return { order, shown, allowed: count < 4 ? 0 : 1 };
};

export const MOTIFS = ['diamond', 'flower', 'star', 'bird', 'tree', 'comb'] as const;
export type Motif = (typeof MOTIFS)[number];
export const COLOURS = ['red', 'gold', 'green', 'blue'] as const;
export interface Weave {
  motif: Motif;
  colour: (typeof COLOURS)[number];
}
export interface PatternRound {
  row: Weave[];
  answer: Weave;
  options: Weave[];
}
const UNITS = ['AB', 'AB', 'AAB', 'ABB', 'ABC', 'AABB', 'ABAC', 'ABCB'];
const SHOWN = [5, 5, 7, 7, 7, 7, 7, 7];
const same = (a: Weave, b: Weave) => a.motif === b.motif && a.colour === b.colour;
/** What comes next in a woven border. */
export const patternRound = (level: number, next: Next): PatternRound => {
  const motifs = shuffle(MOTIFS, next);
  const colours = shuffle(COLOURS, next);
  const letters: Record<string, Weave> = Object.fromEntries(
    ['A', 'B', 'C', 'D'].map((letter, i) => [
      letter,
      // From level six on, colour alone or shape alone is not enough.
      {
        motif: level >= 6 ? motifs[i % 2]! : motifs[i]!,
        colour: level >= 6 ? colours[i >> 1 ? 1 : 0]! : colours[i]!,
      },
    ]),
  );
  const unit = UNITS[level - 1]!;
  const from = Math.floor(next() * (level < 3 ? 1 : unit.length));
  const at = (i: number) => letters[unit[(i + from) % unit.length]!]!;
  const length = SHOWN[level - 1]!;
  const answer = at(length);
  const every = MOTIFS.flatMap((motif) => COLOURS.map((colour) => ({ motif, colour })));
  const wrong = [...Object.values(letters), ...shuffle(every, next)]
    .filter((weave, i, all) => !same(weave, answer) && all.findIndex((w) => same(w, weave)) === i)
    .slice(0, choicesAt(level) - 1);
  return {
    row: Array.from({ length }, (_, i) => at(i)),
    answer,
    options: shuffle([answer, ...wrong], next),
  };
};

export interface WhichRound {
  thing: Thing;
  /** The round plays this sound in place of the name. */
  sound: Sound | null;
  options: Thing[];
}
/** `named` are the things that have a name in the language of the person. */
export const whichRound = (level: number, named: readonly Thing[], next: Next): WhichRound => {
  const bySound = named.length < 6 || next() < 0.4;
  const thing = bySound ? pick(SOUNDS, next) : pick(named, next);
  const pool = bySound ? THINGS.filter((t) => !SOUNDS.includes(t as Sound)) : THINGS;
  const wrong = others(
    thing,
    choicesAt(level) - 1,
    bySound ? Math.min(level, 4) : level,
    pool,
    next,
  );
  return {
    thing,
    sound: bySound ? (thing as Sound) : null,
    options: shuffle([thing, ...wrong], next),
  };
};

/** How many rounds one visit to an activity has. */
export const ROUNDS = {
  faces: 7,
  pairs: 3,
  find: 5,
  morning: 3,
  pattern: 6,
  which: 7,
  talk: 4,
} as const;
