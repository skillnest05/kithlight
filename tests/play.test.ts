import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { choicesAt } from '../src/core/adapt.ts';
import { random } from '../src/core/random.ts';
import {
  facesRound,
  findRound,
  morningRound,
  pairsRound,
  patternRound,
  whichRound,
} from '../src/core/play/rounds.ts';
import { groupOf, SOUNDS, STEPS, THINGS } from '../src/core/play/things.ts';

const levels = fc.integer({ min: 1, max: 8 });
const each = (check: (level: number, next: () => number) => void) =>
  fc.assert(
    fc.property(levels, fc.integer(), (level, seed) => check(level, random(seed))),
    { numRuns: 300 },
  );
const unique = <T>(list: readonly T[]) =>
  new Set(list.map((x) => JSON.stringify(x))).size === list.length;

test('every picture is in one family of things, and every step has a picture', () => {
  expect(unique(THINGS)).toBe(true);
  for (const thing of THINGS) expect(groupOf(thing)).toContain(thing);
  for (const thing of [...Object.values(STEPS), ...SOUNDS]) expect(THINGS).toContain(thing);
});

test('faces: the right name is there once', () => {
  const people = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  each((level, next) => {
    const { options } = facesRound(level, 'c', people, next);
    expect(options.filter((id) => id === 'c')).toHaveLength(1);
    expect(options).toHaveLength(choicesAt(level));
    expect(unique(options)).toBe(true);
    expect(facesRound(level, 'c', ['c', 'd'], next).options).toHaveLength(2);
  });
});

test('pairs: every picture is there exactly twice', () => {
  each((level, next) => {
    const { cards, open } = pairsRound(level, THINGS, next);
    for (const { thing } of cards)
      expect(cards.filter((card) => card.thing === thing)).toHaveLength(2);
    expect(open).toBe(level <= 2);
  });
});

test('find: the promised number of pictures is hidden, and others are different', () => {
  each((level, next) => {
    const { wanted, cells, count } = findRound(level, THINGS, next);
    expect(cells.filter((cell) => cell === wanted)).toHaveLength(count);
    expect(cells.every(Boolean)).toBe(true);
    expect(cells.length).toBeGreaterThan(count);
  });
});

test('morning: steps are mixed up, but their order is known', () => {
  each((level, next) => {
    for (const steps of [2, 3, 8, 12]) {
      const { order, shown } = morningRound(level, steps, next);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      expect([...shown].sort((a, b) => a - b)).toEqual(order);
      expect(shown).not.toEqual(order);
      expect(unique(order)).toBe(true);
    }
  });
});

test('pattern: one answer continues the row, and it has been seen before', () => {
  each((level, next) => {
    const { row, answer, options } = patternRound(level, next);
    expect(options).toHaveLength(choicesAt(level));
    expect(unique(options)).toBe(true);
    expect(options).toContainEqual(answer);
    expect(row).toContainEqual(answer);
  });
});

test('which: one right picture, and sounds when names are missing', () => {
  each((level, next) => {
    for (const named of [THINGS, []]) {
      const { thing, sound, options } = whichRound(level, named, next);
      expect(options.filter((option) => option === thing)).toHaveLength(1);
      expect(unique(options)).toBe(true);
      if (sound)
        expect(options.filter((o) => (SOUNDS as readonly string[]).includes(o))).toEqual([thing]);
      if (named.length === 0) expect(sound).toBe(thing);
    }
  });
});
