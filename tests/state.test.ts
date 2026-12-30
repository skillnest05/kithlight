import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { makeEvent, readEvent, roomOf, type FamilyEvent } from '../src/core/events.ts';
import { bestLanguage, isLanguage, LANGUAGES, locale } from '../src/core/languages.ts';
import { shuffle, random } from '../src/core/random.ts';
import { readState } from '../src/core/state.ts';

const reminder = {
  id: 'r',
  kind: 'medicine' as const,
  title: 'Blue pill',
  times: ['08:00'],
  days: [],
  from: '2027-01-01',
  alert: true,
};
const events: FamilyEvent[] = [
  makeEvent('profile', { name: 'Aita', language: 'as', help: 1, listens: true }, 1),
  makeEvent('person', { id: 'p', name: 'Rohan', relation: 'grandson', picture: 'face:rohan' }, 2),
  makeEvent('person', { id: 'q', name: 'Anu', relation: '', picture: 'face:anu' }, 3),
  makeEvent(
    'person',
    { id: 'p', name: 'Rohan', relation: 'youngest grandson', picture: 'face:rohan' },
    4,
  ),
  makeEvent('person.off', { id: 'q' }, 5),
  makeEvent('reminder', reminder, 6),
  makeEvent('reminder', { ...reminder, id: 's' }, 7),
  makeEvent('reminder.off', { id: 's' }, 8),
  makeEvent('answer', { reminder: 'r', slot: '2027-01-04T08:00', done: true }, 9),
  makeEvent('answer', { reminder: 'r', slot: '2027-01-04T08:00', done: false }, 10),
  makeEvent('help', {}, 11),
  makeEvent('helped', { until: 11 }, 12),
  makeEvent('help', {}, 13),
  makeEvent('note', { id: 'n', text: 'Slept well', from: 'Mitali', role: 'family' }, 14),
  makeEvent('routine', { steps: [{ id: 'tea', label: 'Tea', picture: 'thing:cup' }] }, 15),
  makeEvent('phrase', { key: 'morning', text: 'Suprabhat' }, 16),
  makeEvent('word', { word: 'yes', samples: ['AAAA'] }, 17),
  makeEvent('message', { id: 'm', from: 'Rohan', text: 'Hello', by: 'family' }, 18),
  makeEvent('message', { id: 'k', from: 'Anu', text: 'Hi', by: 'person' }, 19),
  makeEvent('seen', { id: 'm' }, 20),
  makeEvent('seen', { id: 'm' }, 25),
  makeEvent('talk', { id: 't', title: 'A song', text: '' }, 21),
  makeEvent('talk', { id: 'u', title: 'Old', text: '' }, 22),
  makeEvent('talk.off', { id: 'u' }, 23),
  makeEvent(
    'session',
    { id: 'g', activity: 'pairs', start: 1, end: 2, rounds: [], ended: 'stopped' },
    24,
  ),
];

test('all events together tell what the family knows', () => {
  const state = readState(events);
  expect(state.profile?.name).toBe('Aita');
  expect(state.people.map((p) => p.relation)).toEqual(['youngest grandson']);
  expect(state.reminders.map((r) => r.id)).toEqual(['r']);
  expect(state.answers.get('r 2027-01-04T08:00')?.done).toBe(true);
  expect(state.helps.map((h) => h.helped)).toEqual([true, false]);
  expect(state.messages.map((m) => m.seen)).toEqual([20, null]);
  expect(state.talks.map((t) => t.id)).toEqual(['t']);
  expect([state.notes.length, state.routine.length, state.sessions.length]).toEqual([1, 1, 1]);
  expect(state.phrases.get('morning')?.text).toBe('Suprabhat');
  expect(state.words.get('yes')).toEqual(['AAAA']);
});

test('every device sees the same, whatever order and however often events arrive', () => {
  const wanted = readState(events);
  fc.assert(
    fc.property(fc.integer(), (seed) => {
      const mixed = shuffle([...events, ...events.slice(0, 9)], random(seed));
      expect(readState(mixed)).toEqual(wanted);
    }),
    { numRuns: 60 },
  );
});

test('events from other devices are checked, and stay in their room', () => {
  for (const event of events) {
    const room = roomOf(event.kind);
    expect(readEvent(JSON.parse(JSON.stringify(event)), room)).toEqual(event);
    expect(readEvent(event, room === 'care' ? 'home' : 'care')).toBeNull();
  }
  expect(readEvent({ ...events[0], data: { name: 5 } }, 'care')).toBeNull();
  expect(readEvent({ ...events[0], kind: 'toString' }, 'care')).toBeNull();
  expect(readEvent('nothing', 'care')).toBeNull();
  expect(() =>
    makeEvent('person', { id: 'x', name: 'x', relation: '', picture: 'https://example.com/a.png' }),
  ).toThrow();
});

test('the language of the browser is used when the site has it', () => {
  expect(bestLanguage(['fr-FR', 'as-IN', 'en'])).toBe('as');
  expect(bestLanguage(['fr'])).toBe('en');
  expect(isLanguage('xx')).toBe(false);
  expect(LANGUAGES.map(locale)).toHaveLength(5);
});
