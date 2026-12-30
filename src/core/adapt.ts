import { SKILLS, type Round, type Skill } from './events.ts';

/**
 * The learning model. For every activity it keeps a curve of how able the person may be, and
 * bends the curve after each answer (a Rasch model with guessing, on a grid). It then picks the
 * level where about eight of ten answers go well: enough to feel good, and still practice.
 */
export const LEVELS = 8;
export const TARGET = 0.8;
const GRID = Array.from({ length: 101 }, (_, i) => -5 + i * 0.1);
const SHARE = 0.25;
const DRIFT_PER_DAY = 0.012;
const DRIFT_PER_ROUND = 0.003;

/** How hard each level is. A step up is a real step, but never a jump. */
export const difficulty = (level: number): number => -3.6 + (level - 1) * 0.8;

/** The chance to be right by luck, from the number of choices that the level shows. */
const luck = (skill: Skill, level: number): number =>
  skill === 'pairs' || skill === 'find' ? 0.05 : 1 / choicesAt(level);

/** How many answers a level shows: two at first, and never more than six. */
export const choicesAt = (level: number): number => [2, 2, 3, 3, 4, 4, 5, 6][level - 1] ?? 2;

const chance = (ability: number, skill: Skill, level: number): number => {
  const guess = luck(skill, level);
  // The best day still has a slip now and then.
  return guess + (0.98 - guess) / (1 + Math.exp(difficulty(level) - ability));
};

/** The same chances for the whole grid, worked out once for each step. */
const tables = new Map<string, readonly number[]>();
const chances = (skill: Skill, level: number): readonly number[] => {
  const id = `${luck(skill, level)} ${level}`;
  let table = tables.get(id);
  if (!table) tables.set(id, (table = GRID.map((ability) => chance(ability, skill, level))));
  return table;
};

export type Curve = readonly number[];
export type Abilities = Record<Skill, Curve>;
const bySkill = (make: (skill: Skill) => Curve): Abilities =>
  Object.fromEntries(SKILLS.map((skill) => [skill, make(skill)])) as unknown as Abilities;

const scaled = (curve: number[]): number[] => {
  const sum = curve.reduce((a, b) => a + b, 0);
  return curve.map((value) => value / sum);
};

const spread = (curve: Curve, variance: number): Curve => {
  if (variance < 1e-6) return curve;
  // A spread in steps of one cell. The ends keep what would fall off.
  const steps = Math.ceil(variance / 0.004);
  const part = variance / steps / 0.02;
  let now = [...curve];
  for (let s = 0; s < steps; s++) {
    const next = new Array<number>(now.length);
    for (let i = 0; i < now.length; i++) {
      const v = now[i]!;
      next[i] = v + part * ((now[i - 1] ?? v) + (now[i + 1] ?? v) - 2 * v);
    }
    now = next;
  }
  return now;
};

/** Where to begin, from what the family says about daily help: 0 little, 1 some, 2 much. */
export const startCurve = (help: number): Curve => {
  const middle = [0.6, -0.7, -2][help] ?? -0.7;
  return scaled(GRID.map((x) => Math.exp(-((x - middle) ** 2) / (2 * 1.2 ** 2))));
};

export const startAbilities = (help: number): Abilities => bySkill(() => startCurve(help));

/** Bends all curves after one answer. Other activities learn a little from it too. */
export const learn = (abilities: Abilities, round: Round, daysSince = 0): Abilities => {
  const drift = DRIFT_PER_ROUND + Math.min(daysSince, 60) * DRIFT_PER_DAY;
  const table = chances(round.skill, round.level);
  return bySkill((skill) => {
    const weight = skill === round.skill ? 1 : SHARE;
    const bent = spread(abilities[skill], drift * weight).map((value, i) => {
      const p = round.ok ? table[i]! : 1 - table[i]!;
      return value * (weight === 1 ? p : p ** weight);
    });
    return scaled(bent);
  });
};

/** The curves after everything that was played, always the same for the same history. */
export const learnAll = (
  help: number,
  sessions: readonly { rounds: readonly Round[] }[],
): Abilities => {
  let abilities = startAbilities(help);
  let last: number | null = null;
  for (const { rounds } of sessions)
    for (const round of rounds) {
      const days = last === null ? 0 : Math.max(0, (round.at - last) / 86_400_000);
      abilities = learn(abilities, round, days);
      last = round.at;
    }
  return abilities;
};

export const expected = (curve: Curve, skill: Skill, level: number): number => {
  const table = chances(skill, level);
  return curve.reduce((sum, value, i) => sum + value * table[i]!, 0);
};

export const average = (curve: Curve): number =>
  curve.reduce((sum, value, i) => sum + value * GRID[i]!, 0);

/** The level with a chance of success nearest to eight in ten. */
export const bestLevel = (curve: Curve, skill: Skill): number => {
  let best = 1;
  let gap = Infinity;
  for (let level = 1; level <= LEVELS; level++) {
    const off = Math.abs(expected(curve, skill, level) - TARGET);
    if (off < gap) [best, gap] = [level, off];
  }
  return best;
};

/** The level for the next round. It moves one step at a time, and down at once after two misses. */
export const nextLevel = (curve: Curve, skill: Skill, rounds: readonly Round[]): number => {
  const mine = rounds.filter((round) => round.skill === skill);
  const best = bestLevel(curve, skill);
  const last = mine.at(-1);
  if (!last) return best;
  if (!last.ok && mine.at(-2)?.ok === false) return Math.max(1, Math.min(best, last.level - 1));
  if (!last.ok) return Math.min(best, last.level);
  return Math.max(last.level - 1, Math.min(last.level + 1, best));
};

const median = (list: number[]): number => {
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

/** Signs of tiredness: several misses that were not expected, or answers that take far longer. */
export const isTired = (abilities: Abilities, rounds: readonly Round[]): boolean => {
  if (rounds.length < 5) return false;
  const recent = rounds.slice(-5);
  const surprises = recent.filter(
    (round) => !round.ok && expected(abilities[round.skill], round.skill, round.level) > 0.6,
  ).length;
  if (surprises >= 3) return true;
  const before = rounds.slice(0, -4).map((round) => round.took);
  if (before.length < 4) return false;
  const slow = median(rounds.slice(-4).map((round) => round.took));
  return slow > 12 && slow > 2.5 * median(before);
};

export interface Reason {
  change: 'easier' | 'same' | 'harder' | 'new';
  skill: Skill;
  level: number;
  good: number;
  of: number;
}

/** Why the level is what it is, in numbers that a sentence can hold. */
export const reasonFor = (
  skill: Skill,
  help: number,
  sessions: readonly { rounds: readonly Round[] }[],
): Reason => {
  const mine = sessions
    .flatMap((session) => session.rounds)
    .filter((round) => round.skill === skill);
  const level = bestLevel(learnAll(help, sessions)[skill], skill);
  const recent = mine.slice(-10);
  const good = recent.filter((round) => round.ok).length;
  if (recent.length < 4) return { change: 'new', skill, level, good, of: recent.length };
  const before = median(recent.map((round) => round.level));
  const change = level < before ? 'easier' : level > before ? 'harder' : 'same';
  return { change, skill, level, good, of: recent.length };
};
