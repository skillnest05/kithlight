import type { Round } from './events.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DAY = 24 * 60 * MINUTE;
/** Asked again after longer and longer pauses, first within the visit and then over days. */
export const PAUSES = [
  30 * SECOND,
  MINUTE,
  2 * MINUTE,
  4 * MINUTE,
  8 * MINUTE,
  DAY,
  2 * DAY,
  4 * DAY,
  7 * DAY,
  15 * DAY,
];
const FIRST_DAY_STEP = 5;

export interface Memory {
  item: string;
  /** How many pauses were bridged. */
  step: number;
  due: number;
  asked: number;
  known: number;
}

const fresh = (item: string): Memory => ({ item, step: 0, due: 0, asked: 0, known: 0 });

export const remember = (memory: Memory, ok: boolean, at: number): Memory => {
  const { item, asked, known } = memory;
  if (!ok) {
    // One pause back, and asked again soon. Nothing is ever lost completely.
    const step = Math.max(0, Math.min(memory.step - 1, FIRST_DAY_STEP));
    return { item, step, due: at + PAUSES[0]!, asked: asked + 1, known };
  }
  // An answer before its time is nice, but does not lengthen the pause.
  if (asked > 0 && at < memory.due - 5 * SECOND)
    return { ...memory, asked: asked + 1, known: known + 1 };
  const pause = PAUSES[Math.min(memory.step, PAUSES.length - 1)]!;
  return { item, step: memory.step + 1, due: at + pause, asked: asked + 1, known: known + 1 };
};

/** What is known about each person, from all rounds that asked for them. */
export const memories = (
  items: readonly string[],
  rounds: readonly Round[],
): Map<string, Memory> => {
  const all = new Map(items.map((item) => [item, fresh(item)]));
  for (const round of rounds) {
    const memory = round.item === undefined ? undefined : all.get(round.item);
    if (memory && round.skill === 'faces')
      all.set(memory.item, remember(memory, round.ok, round.at));
  }
  return all;
};

/** How many new people one visit may bring in. */
const NEW_AT_ONCE = 2;

/** Whom to ask now: whoever waited longest over their time, then someone new, else nobody. */
export const dueNow = (
  all: ReadonlyMap<string, Memory>,
  now: number,
  notThis?: string,
): string | null => {
  const list = [...all.values()].filter((memory) => memory.item !== notThis);
  const due = list.filter((m) => m.asked > 0 && m.due <= now).sort((a, b) => a.due - b.due);
  if (due[0]) return due[0].item;
  const learning = [...all.values()].filter((m) => m.asked > 0 && m.step < 3).length;
  const next = list.find((memory) => memory.asked === 0);
  return next && learning < NEW_AT_ONCE ? next.item : null;
};

/** The person who comes up soonest, when the visit goes on and nobody is due. */
export const soonest = (all: ReadonlyMap<string, Memory>, notThis?: string): string | null =>
  [...all.values()]
    .filter((memory) => memory.item !== notThis)
    // People who were asked before come first. A new face only if there is nobody else.
    .sort((a, b) => Number(a.asked === 0) - Number(b.asked === 0) || a.due - b.due)[0]?.item ??
  null;

/** Known for a day or longer. */
export const isSettled = (memory: Memory): boolean => memory.step > FIRST_DAY_STEP;
