/**
 * How well the learning model fits the games to a person, with made-up people.
 * node scripts/measure-play.ts
 *
 * Every made-up person has another ability in each activity, gets tired at another speed and
 * plays for six weeks. They answer by the same kind of curve that the model assumes, so real
 * people will fit less well. This shows that the method works as meant, not that it helps anyone.
 */
import { LEVELS } from '../src/core/adapt.ts';
import { addDays, dayOf, slotTime } from '../src/core/dates.ts';
import { makeEvent, SKILLS, type DataOf } from '../src/core/events.ts';
import { compareWeek } from '../src/core/insight.ts';
import { ROUNDS } from '../src/core/play/rounds.ts';
import { random } from '../src/core/random.ts';
import { playVisit, trueChance } from '../src/core/simulate.ts';
import { readState } from '../src/core/state.ts';

const PEOPLE = 300;
const NOW = slotTime('2027-02-15T20:00');
const FACES = ['a', 'b', 'c', 'd', 'e', 'f'];

const live = (seed: number, turn: number) => {
  const next = random(seed);
  const base = -2 + next() * 4;
  const ability = Object.fromEntries(SKILLS.map((skill) => [skill, base + (next() - 0.5) * 1.6]));
  const pace = 4 + next() * 5;
  const tires = next() * 0.08;
  // What the family says about daily help fits only roughly.
  const help = Math.max(0, Math.min(2, Math.round(1 - base / 2 + (next() - 0.5))));
  const sessions: DataOf<'session'>[] = [];
  const others = { fixed: 0, rule: 0, rounds: 0 };
  const steps = new Map(SKILLS.map((skill) => [skill, 3]));
  let abilities;
  for (let back = 41; back >= 0; back--) {
    if (next() < 0.2) continue;
    for (let visit = 0; visit < 2; visit++) {
      const skill = SKILLS[Math.floor(next() * SKILLS.length)]!;
      const player = { ability: ability[skill]! + (back < 7 ? turn : 0), pace, tires };
      const start = slotTime(`${addDays(dayOf(NOW), -back)}T10:00`) + visit * 900_000;
      const played = playVisit(
        player,
        {
          skill,
          start,
          help,
          history: sessions,
          people: FACES,
          ...(abilities ? { abilities } : {}),
        },
        next,
      );
      sessions.push(played.session);
      abilities = played.abilities;
      // The same visit with the same step for everyone, and with the usual rule: one up after three right, one down after a miss.
      let streak = 0;
      for (let i = 0; i < ROUNDS[skill]; i++) {
        others.rounds++;
        if (next() < trueChance(player, skill, 4, i)) others.fixed++;
        const level = steps.get(skill)!;
        const ok = next() < trueChance(player, skill, level, i);
        if (ok) others.rule++;
        streak = ok ? streak + 1 : 0;
        if (!ok) steps.set(skill, Math.max(1, level - 1));
        else if (streak === 3) {
          streak = 0;
          steps.set(skill, Math.min(LEVELS, level + 1));
        }
      }
    }
  }
  const events = [
    makeEvent('profile', { name: 'x', language: 'en', help, listens: false }, 1),
    ...sessions.map((session) => makeEvent('session', session, session.end)),
  ];
  const rounds = sessions.flatMap((session) => session.rounds);
  return {
    model: rounds.filter((round) => round.ok).length / rounds.length,
    fixed: others.fixed / others.rounds,
    rule: others.rule / others.rounds,
    change: compareWeek(readState(events), NOW),
  };
};

const percent = (part: number) => `${(100 * part).toFixed(1)}%`;
const steady = Array.from({ length: PEOPLE }, (_, i) => live(1000 + i, 0));
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const near = (values: number[]) => mean(values.map((v) => Number(v >= 0.7 && v <= 0.9)));
console.log(`${PEOPLE} made-up people, six weeks each`);
for (const way of ['model', 'rule', 'fixed'] as const) {
  const values = steady.map((one) => one[way]);
  console.log(
    `${way.padEnd(6)} went well ${percent(mean(values))}, people between 7 and 9 of 10: ${percent(near(values))}`,
  );
}
const alarms = (list: ReturnType<typeof live>[]) => {
  const compared = list.filter((one) => one.change);
  return `${percent(mean(compared.map((one) => Number(one.change!.clear))))} of ${compared.length}`;
};
console.log(`week called "clearly less" although nothing changed: ${alarms(steady)}`);
for (const turn of [-1, -2, -3])
  console.log(
    `week called "clearly less" after a drop of ${-turn / 0.8} steps: ${alarms(Array.from({ length: PEOPLE }, (_, i) => live(5000 + i, turn)))}`,
  );
