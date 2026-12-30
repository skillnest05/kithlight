import { fromBase64, toBase64 } from '../bytes.ts';
import { WIDTH, type Shape, type Take } from './features.ts';

/**
 * Knows a few words in any language, from a few recordings of the person's own voice. It
 * stretches two shapes over each other (dynamic time warping) and measures what is left.
 */
export const distance = (a: Shape, b: Shape): number => {
  if (a.length === 0 || b.length === 0) return Infinity;
  // One word may be spoken up to about twice as slowly as the other.
  if (a.length > b.length * 2.2 || b.length > a.length * 2.2) return Infinity;
  const band =
    Math.max(Math.abs(a.length - b.length), Math.ceil(Math.max(a.length, b.length) * 0.2)) + 2;
  let before = new Float64Array(b.length + 1).fill(Infinity);
  before[0] = 0;
  for (let i = 1; i <= a.length; i++) {
    const now = new Float64Array(b.length + 1).fill(Infinity);
    const middle = Math.round((i * b.length) / a.length);
    const row = a[i - 1]!;
    for (let j = Math.max(1, middle - band); j <= Math.min(b.length, middle + band); j++) {
      const other = b[j - 1]!;
      let sum = 0;
      for (let k = 0; k < WIDTH; k++) sum += (row[k]! - other[k]!) ** 2;
      const step = Math.sqrt(sum);
      now[j] = Math.min(before[j - 1]! + 2 * step, before[j]! + step, now[j - 1]! + step);
    }
    before = now;
  }
  return before[b.length]! / (a.length + b.length);
};

export interface Ears<W extends string = string> {
  words: { word: W; shapes: Shape[]; limit: number }[];
}

/** How much further than the person's own recordings a word may be. Set in the listening test. */
export const SLACK = 1.2;
/** How much nearer the best word must be than the second. */
export const MARGIN = 0.93;

/** The gap between two recordings of one word by one person, when there is only one to learn from. */
const USUAL = 3.4;

const nearest = (shape: Shape, shapes: readonly Shape[]): number => {
  const all = shapes.map((other) => distance(shape, other)).sort((a, b) => a - b);
  // The mean of the two best is steadier than the best alone.
  return all.length > 1 && all[1] !== Infinity ? (all[0]! + all[1]!) / 2 : (all[0] ?? Infinity);
};

/** Learns the words, and from the recordings themselves how alike two of them usually are. */
export const learnWords = <W extends string>(
  recordings: Iterable<readonly [W, readonly Take[]]>,
): Ears<W> => {
  const list = [...recordings].filter(([, takes]) => takes.length > 0);
  const own = list.map(([, takes]) =>
    takes.flatMap(({ clean }, i) => {
      const gap = nearest(
        clean,
        takes.flatMap((take, j) => (j === i ? [] : [take.clean, take.noisy])),
      );
      return Number.isFinite(gap) ? [gap] : [];
    }),
  );
  const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const every = own.flat();
  const usual = every.length > 0 ? mean(every) : USUAL;
  return {
    words: list.map(([word, takes], i) => ({
      word,
      shapes: takes.flatMap(({ clean, noisy }) => [clean, noisy]),
      limit: (((own[i]!.length > 0 ? mean(own[i]!) : usual) + usual) / 2) * SLACK,
    })),
  };
};

export interface Heard<W extends string = string> {
  word: W | null;
  /** From 0 to 1: how clearly the best word won. */
  sure: number;
}

/** The word that was said, or null when it could be something else. A question is asked again rather than guessed. */
export const hear = <W extends string>(
  ears: Ears<W>,
  shape: Shape,
  only?: readonly W[],
): Heard<W> => {
  const scores = ears.words
    .filter(({ word }) => !only || only.includes(word))
    .map(({ word, shapes, limit }) => ({ word, score: nearest(shape, shapes) / limit }))
    .sort((a, b) => a.score - b.score);
  const [best, second] = scores;
  if (!best || best.score > 1) return { word: null, sure: 0 };
  if (second && best.score > second.score * MARGIN) return { word: null, sure: 0 };
  return { word: best.word, sure: Math.min(1, 1.5 - best.score) };
};

/** Small enough to lock and send: one byte for each number. */
export const packShape = (shape: Shape): string => {
  const out = new Uint8Array(shape.length * WIDTH);
  shape.forEach((row, t) =>
    row.forEach(
      (value, k) => (out[t * WIDTH + k] = Math.max(0, Math.min(255, Math.round(value * 28 + 128)))),
    ),
  );
  return toBase64(out);
};

export const unpackShape = (text: string): Shape => {
  const bytes = fromBase64(text);
  return Array.from({ length: Math.floor(bytes.length / WIDTH) }, (_, t) =>
    Float32Array.from(bytes.subarray(t * WIDTH, (t + 1) * WIDTH), (value) => (value - 128) / 28),
  );
};

export const packTake = ({ clean, noisy }: Take): string =>
  `${packShape(clean)}.${packShape(noisy)}`;
export const unpackTake = (text: string): Take => {
  const [clean = '', noisy = ''] = text.split('.');
  return { clean: unpackShape(clean), noisy: unpackShape(noisy) };
};
