import {
  choicesAt,
  difficulty,
  isTired,
  learn,
  learnAll,
  nextLevel,
  type Abilities,
} from './adapt.ts';
import { newId } from './bytes.ts';
import type { DataOf, Round, Skill } from './events.ts';
import { ROUNDS } from './play/rounds.ts';
import { dueNow, memories, remember, soonest } from './spaced.ts';

/** A made-up person, for the demo and for measuring. No real person is behind the numbers. */
export interface Player {
  ability: number;
  /** Seconds for an ordinary answer. */
  pace: number;
  /** How much gets lost within one visit, in steps of ability for each round. */
  tires: number;
}
type Session = DataOf<'session'>;

const guess = (skill: Skill, level: number) =>
  skill === 'pairs' || skill === 'find' ? 0.05 : 1 / choicesAt(level);
export const trueChance = (player: Player, skill: Skill, level: number, played: number): number => {
  const luck = guess(skill, level);
  const ability = player.ability - player.tires * played;
  return luck + (0.98 - luck) / (1 + Math.exp(difficulty(level) - ability));
};

const bell = (next: () => number) =>
  Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(2 * Math.PI * next());

export interface VisitPlan {
  skill: Skill;
  start: number;
  help: number;
  history: readonly Session[];
  people: readonly string[];
  /** Kept between visits, so that nothing is counted twice. */
  abilities?: Abilities;
}

/** One visit, played with the same model that chooses the levels in the app. */
export const playVisit = (
  player: Player,
  plan: VisitPlan,
  next: () => number,
): { session: Session; abilities: Abilities } => {
  let abilities = plan.abilities ?? learnAll(plan.help, plan.history);
  const last = plan.history.at(-1)?.end ?? plan.start;
  const rounds: Round[] = [];
  // Only the game with faces needs what is known about each face.
  const played = plan.skill === 'faces' ? plan.history : [];
  const known = memories(
    plan.people,
    played.flatMap((session) => session.rounds),
  );
  let now = plan.start;
  let ended: Session['ended'] = 'finished';
  let before: string | undefined;
  for (let i = 0; i < ROUNDS[plan.skill]; i++) {
    const level = nextLevel(abilities[plan.skill], plan.skill, rounds);
    const ok = next() < trueChance(player, plan.skill, level, i);
    const took = Math.max(
      1,
      player.pace * Math.exp(0.3 * bell(next)) * (1 + player.tires * i * 0.4) * (ok ? 1 : 1.3),
    );
    now += (took + 6) * 1000;
    const round: Round = {
      skill: plan.skill,
      level,
      ok,
      took: Math.round(took * 10) / 10,
      at: now,
    };
    if (plan.skill === 'faces') {
      const item = dueNow(known, now, before) ?? soonest(known, before);
      if (item) {
        round.item = item;
        before = item;
        known.set(item, remember(known.get(item)!, ok, now));
      }
    }
    rounds.push(round);
    abilities = learn(abilities, round, i === 0 ? Math.max(0, (now - last) / 86_400_000) : 0);
    if (isTired(abilities, rounds)) {
      ended = 'tired';
      break;
    }
  }
  const session = { id: newId(), activity: plan.skill, start: plan.start, end: now, rounds, ended };
  return { session, abilities };
};
