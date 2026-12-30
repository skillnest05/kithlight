import { expect, test } from 'vitest';
import { makeCalendar } from '../src/core/calendar.ts';
import { addDays, dayOf, partOfDay, slotTime, timeOf, weekday } from '../src/core/dates.ts';
import { demoFamily, demoOthers, type DemoWords } from '../src/core/demo.ts';
import { makeEvent, type FamilyEvent, type Reminder } from '../src/core/events.ts';
import {
  alertsFor,
  byDay,
  compareWeek,
  favourites,
  lastSeen,
  levelLine,
} from '../src/core/insight.ts';
import {
  AGAIN,
  confirmed,
  dueReminder,
  MISSED,
  missedSlots,
  slotsOn,
} from '../src/core/reminders.ts';
import { readState } from '../src/core/state.ts';

const pill: Reminder = {
  id: 'pill',
  kind: 'medicine',
  title: 'Blue; pill, after food',
  times: ['08:00', '20:00'],
  days: [],
  from: '2027-01-01',
  alert: true,
};
const made = slotTime('2027-01-01T07:00');
const at = (text: string) => slotTime(text);
const family = (...more: FamilyEvent[]) => readState([makeEvent('reminder', pill, made), ...more]);

test('days and parts of the day follow the clock of the person', () => {
  expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  expect(weekday('2027-01-03')).toBe(0);
  expect([timeOf(at('2027-01-04T08:05')), dayOf(at('2027-01-04T23:59'))]).toEqual([
    '08:05',
    '2027-01-04',
  ]);
  const parts = ['04:59', '05:00', '12:00', '17:00', '21:00'].map((time) =>
    partOfDay(at(`2027-01-04T${time}`)),
  );
  expect(parts).toEqual(['night', 'morning', 'day', 'evening', 'night']);
});

test('a reminder shows at its time, again ten minutes after "not yet", and never after "done"', () => {
  const time = at('2027-01-04T08:00');
  const answer = (done: boolean, when: number) =>
    makeEvent('answer', { reminder: 'pill', slot: '2027-01-04T08:00', done }, when);
  expect(dueReminder(family(), time - 1)).toBeNull();
  expect(dueReminder(family(), time)?.slot).toBe('2027-01-04T08:00');
  const later = family(answer(false, time + 1000));
  expect(dueReminder(later, time + 2000)).toBeNull();
  expect(dueReminder(later, time + 1000 + AGAIN)).not.toBeNull();
  const done = family(answer(true, time + 1000));
  expect(dueReminder(done, time + AGAIN * 2)).toBeNull();
  expect(missedSlots(done, time + MISSED * 2)).toHaveLength(2); // Only the day before.
});

test('an hour without an answer counts as missed, and the family hears about it', () => {
  const time = at('2027-01-04T08:00');
  expect(missedSlots(family(), time + MISSED).map((s) => s.slot)).toEqual([
    '2027-01-03T08:00',
    '2027-01-03T20:00',
    '2027-01-04T08:00',
  ]);
  expect(alertsFor(family(), time + MISSED).filter((a) => a.kind === 'missed')).toHaveLength(3);
  const quiet = readState([makeEvent('reminder', { ...pill, alert: false }, made)]);
  expect(alertsFor(quiet, time + MISSED)).toEqual([]);
});

test('reminders keep to their days, their first day and their one date', () => {
  const state = readState([
    makeEvent('reminder', { ...pill, id: 'mon', times: ['09:00'], days: [1] }, made),
    makeEvent(
      'reminder',
      { ...pill, id: 'doc', kind: 'appointment', times: ['11:00'], date: '2027-01-06' },
      made,
    ),
    makeEvent(
      'reminder',
      { ...pill, id: 'new', times: ['06:00', '18:00'], from: '2027-01-04' },
      at('2027-01-04T12:00'),
    ),
  ]);
  const ids = (day: string) =>
    slotsOn(state, day, at('2027-01-10T00:00')).map((s) => s.reminder.id);
  expect(ids('2027-01-04')).toEqual(['mon', 'new']);
  expect(ids('2027-01-05')).toEqual(['new', 'new']);
  expect(ids('2027-01-06')).toEqual(['new', 'doc', 'new']);
  expect(confirmed(state, at('2027-01-06T12:30')).of).toBe(6);
});

test('the calendar file repeats daily reminders and folds long lines', () => {
  const list: Reminder[] = [
    pill,
    { ...pill, id: 'mon', times: ['09:00'], days: [1, 4] },
    {
      ...pill,
      id: 'doc',
      kind: 'appointment',
      title: "ডাক্তৰ বৰুৱাৰ ওচৰলৈ যাব লাগিব, চশমা আৰু ৰিপৰ্ট লগত ল'ব",
      times: ['11:00'],
      date: '2027-01-06',
    },
  ];
  const text = makeCalendar(list, (r) => r.title, new Date('2027-01-01T00:00:00.000Z'));
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(4);
  expect(text).toContain('RRULE:FREQ=DAILY\r\n');
  expect(text).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,TH\r\n');
  expect(text).toContain('DTSTART:20270106T110000');
  expect(text).toContain('SUMMARY:Blue\\; pill\\, after food');
  expect(text).toContain('DTSTAMP:20270101T000000Z');
  for (const line of text.split('\r\n'))
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(text.replaceAll('\r\n ', '')).toContain('চশমা আৰু ৰিপৰ্ট');
});

const words: DemoWords = {
  language: 'en',
  say: (key) => key,
  relations: { rohan: 'grandson' },
  texts: {
    doctor: 'd',
    pressure: 'p',
    noteFamily: 'n',
    noteWorker: 'w',
    songTitle: 's',
    songText: 't',
    worker: 'Lily',
  },
};
const now = at('2027-01-04T15:30');

test('the demo family has weeks of games, one missed medicine and new messages', () => {
  const state = readState(demoFamily(words, now));
  expect(state.sessions.length).toBeGreaterThan(60);
  expect(state.people).toHaveLength(6);
  expect(state.messages.filter((m) => m.seen === null)).toHaveLength(2);
  expect(alertsFor(state, now).map((alert) => alert.kind)).toEqual(['missed']);
  expect(dueReminder(state, now)).toBeNull();
  const days = byDay(state, now, 28);
  expect(days).toHaveLength(28);
  expect(days.reduce((sum, d) => sum + d.minutes, 0)).toBeGreaterThan(60);
  expect(levelLine(state, 'faces').length).toBeGreaterThan(5);
  expect(favourites(state)[0]!.times).toBeGreaterThan(0);
  const rounds = state.sessions.flatMap((s) => s.rounds);
  const good = rounds.filter((r) => r.ok).length / rounds.length;
  expect(good).toBeGreaterThan(0.68);
  expect(good).toBeLessThan(0.92);
});

test('a clear change of a person is found, and an ordinary week is not one', () => {
  const [steady, changed] = demoOthers('en', now, ['A', 'B']).map(readState);
  expect(compareWeek(steady!, now)?.clear).toBe(false);
  const change = compareWeek(changed!, now)!;
  expect(change.clear).toBe(true);
  expect(change.slower).toBeGreaterThan(1.2);
  expect(alertsFor(changed!, now).map((a) => a.kind)).toEqual(['change']);
  expect(compareWeek(readState([]), now)).toBeNull();
});

test('calls for help and silence reach the family, until somebody has seen to it', () => {
  const help = makeEvent('help', {}, now - 1000);
  expect(alertsFor(readState([help]), now).map((a) => a.kind)).toEqual(['help']);
  expect(alertsFor(readState([help, makeEvent('helped', { until: now }, now)]), now)).toEqual([]);
  const old = readState([
    makeEvent(
      'session',
      {
        id: 's',
        activity: 'talk',
        start: 0,
        end: now - 3.5 * 86_400_000,
        rounds: [],
        ended: 'finished',
      },
      0,
    ),
  ]);
  expect(alertsFor(old, now)).toMatchObject([{ kind: 'quiet', days: 3 }]);
  expect(lastSeen(readState([]))).toBe(0);
});
