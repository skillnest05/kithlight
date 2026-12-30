import { expect, test } from 'vitest';
import {
  average,
  bestLevel,
  choicesAt,
  expected,
  isTired,
  learn,
  learnAll,
  nextLevel,
  reasonFor,
  startAbilities,
  startCurve,
} from '../src/core/adapt.ts';
import type { Round } from '../src/core/events.ts';
import { random } from '../src/core/random.ts';
import { playVisit } from '../src/core/simulate.ts';
import { dueNow, isSettled, memories, PAUSES, remember, soonest } from '../src/core/spaced.ts';

const round = (over: Partial<Round> = {}): Round => ({
  skill: 'pattern',
  level: 3,
  ok: true,
  took: 5,
  at: 0,
  ...over,
});

test('more help in daily life means an easier start', () => {
  const levels = [0, 1, 2, 9].map((help) => bestLevel(startCurve(help), 'pattern'));
  expect(levels[0]).toBeGreaterThan(levels[1]!);
  expect(levels[1]).toBeGreaterThan(levels[2]!);
  expect(levels[3]).toBe(levels[1]);
  expect(levels[2]).toBeLessThanOrEqual(2);
});

test('right answers raise the curve, misses lower it, and other activities follow a little', () => {
  const start = startAbilities(1);
  const up = learn(start, round({ level: 6 }));
  const down = learn(start, round({ level: 1, ok: false }));
  const rise = average(up.pattern) - average(start.pattern);
  const side = average(up.faces) - average(start.faces);
  expect(rise).toBeGreaterThan(0.2);
  expect(side).toBeGreaterThan(0);
  expect(side).toBeLessThan(rise / 2);
  expect(average(down.pattern)).toBeLessThan(average(start.pattern));
});

test('a harder level is never more likely to go well', () => {
  const curve = startCurve(1);
  for (const skill of ['pattern', 'pairs'] as const)
    for (let level = 2; level <= 8; level++)
      expect(expected(curve, skill, level)).toBeLessThanOrEqual(expected(curve, skill, level - 1));
  expect(choicesAt(9)).toBe(2);
});

test('after a long pause the model is less sure and moves faster', () => {
  const settled = learnAll(1, [{ rounds: Array.from({ length: 30 }, () => round()) }]);
  const soon = average(learn(settled, round({ ok: false })).pattern);
  const late = average(learn(settled, round({ ok: false }), 40).pattern);
  expect(late).toBeLessThan(soon);
});

test('the level moves one step at a time, and down after two misses', () => {
  const curve = startCurve(0);
  expect(nextLevel(curve, 'pattern', [])).toBe(bestLevel(curve, 'pattern'));
  expect(nextLevel(curve, 'pattern', [round({ level: 1 })])).toBe(2);
  expect(nextLevel(curve, 'pattern', [round({ level: 1, ok: false })])).toBe(1);
  const misses = [round({ level: 3, ok: false }), round({ level: 3, ok: false })];
  expect(nextLevel(curve, 'pattern', misses)).toBeLessThanOrEqual(2);
  expect(nextLevel(startCurve(2), 'pattern', [round({ level: 6 })])).toBe(5);
});

test('unexpected misses or much slower answers count as tired', () => {
  const abilities = startAbilities(0);
  const easy = (ok: boolean, took = 5) => round({ level: 1, ok, took });
  expect(isTired(abilities, [easy(false), easy(false)])).toBe(false);
  expect(isTired(abilities, [easy(true), easy(true), easy(false), easy(false), easy(false)])).toBe(
    true,
  );
  expect(
    isTired(
      abilities,
      Array.from({ length: 8 }, () => easy(true)),
    ),
  ).toBe(false);
  expect(
    isTired(abilities, [
      ...Array.from({ length: 5 }, () => easy(true)),
      ...Array.from({ length: 4 }, () => easy(true, 30)),
    ]),
  ).toBe(true);
  expect(
    isTired(
      abilities,
      Array.from({ length: 6 }, () => easy(true, 40)),
    ),
  ).toBe(false);
});

test('the reason for a level is told in numbers', () => {
  const play = (level: number, ok: boolean, n: number) => ({
    rounds: Array.from({ length: n }, () => round({ level, ok })),
  });
  expect(reasonFor('pattern', 1, []).change).toBe('new');
  expect(reasonFor('pattern', 1, [play(5, false, 10)])).toMatchObject({
    change: 'easier',
    good: 0,
    of: 10,
  });
  expect(reasonFor('pattern', 1, [play(2, true, 12)])).toMatchObject({
    change: 'harder',
    good: 10,
    of: 10,
  });
  const steady = playVisit(
    { ability: 0, pace: 5, tires: 0 },
    { skill: 'pattern', start: 0, help: 1, history: [], people: [] },
    random(3),
  ).session;
  const reason = reasonFor('pattern', 1, [steady]);
  expect(['easier', 'same', 'harder']).toContain(reason.change);
});

test('a visit of a made-up player asks for people in turn', () => {
  const people = ['a', 'b', 'c'];
  const { session } = playVisit(
    { ability: 2, pace: 4, tires: 0 },
    { skill: 'faces', start: 0, help: 1, history: [], people },
    random(5),
  );
  const asked = session.rounds.map((r) => r.item!);
  expect(asked.every((item, i) => people.includes(item) && item !== asked[i - 1])).toBe(true);
  const worn = playVisit(
    { ability: -5, pace: 4, tires: 2 },
    { skill: 'pattern', start: 0, help: 0, history: [], people: [] },
    random(8),
  );
  expect(['tired', 'finished']).toContain(worn.session.ended);
});

test('pauses grow with every right answer and shrink after a miss', () => {
  let memory = memories(['a'], []).get('a')!;
  let now = 1_000_000;
  for (let i = 0; i < 7; i++) {
    memory = remember(memory, true, now);
    expect(memory.due - now).toBe(PAUSES[i]);
    now = memory.due;
  }
  expect(isSettled(memory)).toBe(true);
  const early = remember(memory, true, now - 60_000);
  expect([early.step, early.due]).toEqual([memory.step, memory.due]);
  const missed = remember(memory, false, now);
  expect(missed.due - now).toBe(PAUSES[0]);
  expect(isSettled(missed)).toBe(false);
  expect(missed.step).toBeGreaterThan(0);
  expect(remember(memories(['b'], []).get('b')!, false, 0).step).toBe(0);
});

test('who is due comes first, and new faces come two at a time', () => {
  const at = 10_000_000;
  const asked = (item: string, ok: boolean, when: number) =>
    round({ skill: 'faces', item, ok, at: when });
  const all = memories(
    ['a', 'b', 'c', 'd'],
    [asked('a', true, at - 90_000), asked('b', true, at - 1000), asked('zz', true, at), round()],
  );
  expect(dueNow(all, at)).toBe('a');
  expect(dueNow(all, at, 'a')).toBeNull();
  expect(soonest(all, 'a')).toBe('b');
  expect(dueNow(memories(['a', 'b'], []), at)).toBe('a');
  expect(soonest(memories(['a'], []))).toBe('a');
  expect(soonest(new Map())).toBeNull();
});
