import { expected, learnAll } from './adapt.ts';
import { addDays, dayOf } from './dates.ts';
import { ACTIVITIES, SKILLS, type Activity, type Skill } from './events.ts';
import { missedSlots, type Slot } from './reminders.ts';
import type { FamilyState } from './state.ts';

const DAY = 86_400_000;

export interface Change {
  /** Below zero: less went well than usual. In steps of ordinary chance. */
  score: number;
  /** How the time for an answer changed: 1.5 is half as long again. */
  slower: number;
  clear: boolean;
}

/** From this score on, chance is an unlikely reason. Checked with made-up players. */
export const CLEAR = -3;

/**
 * Compares the last week with the person's own weeks before, never with other people. The level
 * is taken into account, so an easier week does not hide a change.
 */
export const compareWeek = (state: FamilyState, now: number): Change | null => {
  const from = now - 7 * DAY;
  const before = state.sessions.filter((s) => s.start < from && s.start > from - 42 * DAY);
  const week = state.sessions.filter((s) => s.start >= from && s.start <= now);
  const old = before.flatMap((s) => s.rounds);
  const fresh = week.flatMap((s) => s.rounds);
  if (old.length < 40 || fresh.length < 15) return null;
  const abilities = learnAll(state.profile?.help ?? 1, before);
  let more = 0;
  let chance = 0;
  for (const round of fresh) {
    const p = expected(abilities[round.skill], round.skill, round.level);
    more += Number(round.ok) - p;
    chance += p * (1 - p);
  }
  const speed = (rounds: typeof old) => {
    const each = SKILLS.flatMap((skill) => {
      const took = rounds.filter((r) => r.skill === skill && r.ok).map((r) => Math.log(r.took + 1));
      return took.length < 3
        ? []
        : [[skill, took.reduce((a, b) => a + b, 0) / took.length] as const];
    });
    return new Map<Skill, number>(each);
  };
  const usual = speed(old);
  const gaps = [...speed(fresh)].flatMap(([skill, value]) =>
    usual.has(skill) ? [value - usual.get(skill)!] : [],
  );
  const slower = gaps.length > 0 ? Math.exp(gaps.reduce((a, b) => a + b, 0) / gaps.length) : 1;
  // What is known about earlier weeks is itself a little uncertain.
  const score = more / Math.sqrt(chance * (1 + fresh.length / old.length) + 1);
  return { score, slower, clear: score <= CLEAR };
};

export type Alert =
  | { kind: 'help'; at: number; id: string }
  | { kind: 'missed'; at: number; slot: Slot }
  | { kind: 'quiet'; at: number; days: number }
  | { kind: 'change'; at: number; change: Change };

/** The last sign of life: a game, an answer to a reminder, or a call for help. */
export const lastSeen = (state: FamilyState): number =>
  Math.max(
    0,
    ...state.sessions.map((s) => s.end),
    ...[...state.answers.values()].map((a) => a.at),
    ...state.helps.map((h) => h.at),
  );

/** What the family should know now, most urgent first. */
export const alertsFor = (state: FamilyState, now: number): Alert[] => {
  const alerts: Alert[] = state.helps
    .filter((help) => !help.helped && now - help.at < 3 * DAY)
    .map(({ id, at }) => ({ kind: 'help', at, id }));
  for (const slot of missedSlots(state, now)) alerts.push({ kind: 'missed', at: slot.at, slot });
  const last = lastSeen(state);
  if (last > 0 && now - last > 2 * DAY)
    alerts.push({ kind: 'quiet', at: last, days: Math.floor((now - last) / DAY) });
  const change = compareWeek(state, now);
  if (change?.clear) alerts.push({ kind: 'change', at: now, change });
  return alerts;
};

export interface DaySummary {
  day: string;
  minutes: number;
  rounds: number;
  good: number;
}

/** Minutes and answers for each day, with empty days kept. */
export const byDay = (state: FamilyState, now: number, days: number): DaySummary[] => {
  const list = Array.from({ length: days }, (_, i) => ({
    day: addDays(dayOf(now), i - days + 1),
    minutes: 0,
    rounds: 0,
    good: 0,
  }));
  const found = new Map(list.map((entry) => [entry.day, entry]));
  for (const session of state.sessions) {
    const entry = found.get(dayOf(session.start));
    if (!entry) continue;
    entry.minutes += Math.max(0, session.end - session.start) / 60_000;
    entry.rounds += session.rounds.length;
    entry.good += session.rounds.filter((round) => round.ok).length;
  }
  return list;
};

/** The level of one activity over time: one point for each day it was played. */
export const levelLine = (
  state: FamilyState,
  skill: Skill,
): { day: string; level: number; good: number }[] => {
  const days = new Map<string, { levels: number[]; good: number }>();
  for (const round of state.sessions.flatMap((s) => s.rounds)) {
    if (round.skill !== skill) continue;
    const entry = days.get(dayOf(round.at)) ?? { levels: [], good: 0 };
    entry.levels.push(round.level);
    entry.good += Number(round.ok);
    days.set(dayOf(round.at), entry);
  }
  return [...days].map(([day, { levels, good }]) => ({
    day,
    level: levels.reduce((a, b) => a + b, 0) / levels.length,
    good: good / levels.length,
  }));
};

export const favourites = (state: FamilyState): { activity: Activity; times: number }[] =>
  ACTIVITIES.map((activity) => ({
    activity,
    times: state.sessions.filter((session) => session.activity === activity).length,
  })).sort((a, b) => b.times - a.times);
