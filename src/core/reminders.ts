import { addDays, dayOf, slotTime, weekday } from './dates.ts';
import type { Reminder } from './events.ts';
import type { FamilyState } from './state.ts';

const MINUTE = 60_000;
/** Reminded again every ten minutes, and after an hour the family hears about it. */
export const AGAIN = 10 * MINUTE;
export const MISSED = 60 * MINUTE;

export interface Slot {
  reminder: FamilyState['reminders'][number];
  /** The day and time, such as "2027-01-04T08:00". */
  slot: string;
  at: number;
  done: boolean;
  status: 'done' | 'later' | 'now' | 'missed';
}

export const happensOn = (reminder: Reminder, day: string): boolean =>
  reminder.kind === 'appointment' && reminder.date
    ? reminder.date === day
    : day >= reminder.from && (reminder.days.length === 0 || reminder.days.includes(weekday(day)));

/** Everything planned for one day, in the order of the clock. */
export const slotsOn = (state: FamilyState, day: string, now: number): Slot[] =>
  state.reminders
    .filter((reminder) => happensOn(reminder, day))
    .flatMap((reminder) =>
      reminder.times.map((time): Slot => {
        const slot = `${day}T${time}`;
        const at = slotTime(slot);
        const done = state.answers.get(`${reminder.id} ${slot}`)?.done ?? false;
        const status = done ? 'done' : now < at ? 'later' : now < at + MISSED ? 'now' : 'missed';
        return { reminder, slot, at, done, status };
      }),
    )
    // A reminder that was made at noon did not miss its morning.
    .filter(({ reminder, at, done }) => done || at + MINUTE >= reminder.at)
    .sort((a, b) => a.at - b.at);

/** The reminder to show now. "Not yet" hides it for ten minutes. */
export const dueReminder = (state: FamilyState, now: number): Slot | null =>
  slotsOn(state, dayOf(now), now).find(({ reminder, slot, status }) => {
    if (status !== 'now') return false;
    const answer = state.answers.get(`${reminder.id} ${slot}`);
    return !answer || now - answer.at >= AGAIN;
  }) ?? null;

/** Medicines and appointments that nobody confirmed, today and yesterday. */
export const missedSlots = (state: FamilyState, now: number): Slot[] =>
  [addDays(dayOf(now), -1), dayOf(now)]
    .flatMap((day) => slotsOn(state, day, now))
    .filter(({ reminder, status }) => reminder.alert && status === 'missed');

/** How many planned things of the last days were confirmed. */
export const confirmed = (
  state: FamilyState,
  now: number,
  days = 7,
): { done: number; of: number } => {
  let done = 0;
  let of = 0;
  for (let back = 0; back < days; back++)
    for (const slot of slotsOn(state, addDays(dayOf(now), -back), now)) {
      if (slot.status === 'later' || slot.status === 'now') continue;
      of++;
      if (slot.done) done++;
    }
  return { done, of };
};
