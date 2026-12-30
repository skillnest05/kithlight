import { z } from 'zod';
import { newId } from './bytes.ts';
import type { Room } from './keys.ts';
import { LANGUAGES } from './languages.ts';

// Without this, zod tries to build code while the page runs, which our own rules forbid.
z.config({ jitless: true });

const id = z.string().min(1).max(64);
const short = z.string().max(120);
const blob = z.string().regex(/^[\w-]{8,40}$/);
/** A ready-made picture ("thing:cup", "face:rohan") or a locked picture of the family. */
const picture = z.union([z.string().regex(/^(thing|face):[a-z]+$/), blob]);
/** A ready-made recording ("voice:rohan.hello") or a locked recording of the family. */
const sound = z.union([z.string().regex(/^voice:[a-z0-9.]+$/), blob]);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const day = z.string().regex(/^\d{4}-\d\d-\d\d$/);

export const ACTIVITIES = [
  'faces',
  'pairs',
  'find',
  'morning',
  'pattern',
  'which',
  'talk',
] as const;
export type Activity = (typeof ACTIVITIES)[number];
/** The six activities with a right answer. Talking has none. */
export const SKILLS = ['faces', 'pairs', 'find', 'morning', 'pattern', 'which'] as const;
export type Skill = (typeof SKILLS)[number];

const round = z.object({
  skill: z.enum(SKILLS),
  level: z.int().min(1).max(8),
  ok: z.boolean(),
  /** Seconds until the first answer. */
  took: z.number().min(0).max(3600),
  /** Whom or what the round asked for. */
  item: id.optional(),
  at: z.number(),
});
export type Round = z.infer<typeof round>;

export const REMINDER_KINDS = [
  'medicine',
  'water',
  'meal',
  'games',
  'walk',
  'appointment',
] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];
const reminder = z.object({
  id,
  kind: z.enum(REMINDER_KINDS),
  title: short,
  times: z.array(time).min(1).max(12),
  /** 0 is Sunday. An empty list means every day. */
  days: z.array(z.int().min(0).max(6)).max(7),
  /** For an appointment, which happens once. */
  date: day.optional(),
  from: day,
  /** Tell the family when nobody confirms it. */
  alert: z.boolean(),
});
export type Reminder = z.infer<typeof reminder>;

const care = {
  profile: z.object({
    name: short,
    language: z.enum(LANGUAGES),
    /** The words of the family replace the ready-made ones, for a language that is not in the list. */
    ownLanguage: short.optional(),
    /** How much help daily life takes: 0 little, 1 some, 2 much. */
    help: z.int().min(0).max(2),
    listens: z.boolean(),
  }),
  session: z.object({
    id,
    activity: z.enum(ACTIVITIES),
    start: z.number(),
    end: z.number(),
    rounds: z.array(round).max(200),
    ended: z.enum(['finished', 'tired', 'stopped']),
  }),
  reminder,
  'reminder.off': z.object({ id }),
  answer: z.object({ reminder: id, slot: z.string().max(20), done: z.boolean() }),
  help: z.object({}),
  helped: z.object({ until: z.number() }),
  note: z.object({
    id,
    text: z.string().min(1).max(2000),
    from: short,
    role: z.enum(['family', 'worker']),
  }),
};
const home = {
  person: z.object({
    id,
    name: short,
    relation: short,
    picture,
    /** The person says their own name. */
    hello: sound.optional(),
    sayName: sound.optional(),
    phone: z
      .string()
      .regex(/^[+0-9 ()-]{0,24}$/)
      .optional(),
  }),
  'person.off': z.object({ id }),
  routine: z.object({
    steps: z.array(z.object({ id, label: short, picture, sound: sound.optional() })).max(12),
  }),
  phrase: z.object({ key: id, text: z.string().max(200).optional(), sound: sound.optional() }),
  word: z.object({
    word: z.enum(['yes', 'no', 'again', 'stop', 'help']),
    /** The shape of the sound, not the sound itself. */
    samples: z.array(z.string().max(60_000)).max(8),
  }),
  message: z.object({
    id,
    from: short,
    /** Who sent it. The person can answer with their voice. */
    by: z.enum(['person', 'family']),
    text: z.string().max(600),
    sound: sound.optional(),
    picture: picture.optional(),
  }),
  seen: z.object({ id }),
  talk: z.object({
    id,
    title: short,
    text: z.string().max(400),
    sound: sound.optional(),
    picture: picture.optional(),
  }),
  'talk.off': z.object({ id }),
};
const kinds = { ...care, ...home };
export type Kind = keyof typeof kinds;
export type DataOf<K extends Kind> = z.infer<(typeof kinds)[K]>;
export type FamilyEvent = {
  [K in Kind]: { id: string; at: number; kind: K; data: DataOf<K> };
}[Kind];

export const roomOf = (kind: Kind): Room => (kind in care ? 'care' : 'home');

export const makeEvent = <K extends Kind>(kind: K, data: DataOf<K>, at = Date.now()): FamilyEvent =>
  ({ id: newId(), at, kind, data: kinds[kind].parse(data) }) as FamilyEvent;

const frame = z.object({ id, at: z.number(), kind: z.string(), data: z.unknown() });

/** Reads an event from another device. Anything that does not fit is left out, never guessed. */
export const readEvent = (value: unknown, room: Room): FamilyEvent | null => {
  const event = frame.safeParse(value);
  if (!event.success || !Object.hasOwn(kinds, event.data.kind)) return null;
  const kind = event.data.kind as Kind;
  if (roomOf(kind) !== room) return null;
  const data = kinds[kind].safeParse(event.data.data);
  return data.success ? ({ ...event.data, kind, data: data.data } as FamilyEvent) : null;
};
