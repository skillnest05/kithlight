import { addDays, dayOf, slotTime } from './dates.ts';
import { makeEvent, SKILLS, type DataOf, type FamilyEvent, type Reminder } from './events.ts';
import type { Language } from './languages.ts';
import { random } from './random.ts';
import { playVisit, type Player } from './simulate.ts';
import { STEPS, type Step } from './play/things.ts';

export interface DemoWords {
  language: Language;
  say: (key: string) => string;
  relations: Record<string, string>;
  texts: Record<
    'doctor' | 'pressure' | 'noteFamily' | 'noteWorker' | 'songTitle' | 'songText' | 'worker',
    string
  >;
}

const FACES = ['rohan', 'mitali', 'biren', 'anu', 'kamal', 'fatima'];
export const DEMO_STEPS: Step[] = ['wake', 'teeth', 'wash', 'comb', 'lamp', 'tea', 'pill', 'read'];

/** Weeks of games of a made-up person. `turn` bends the last week, to show what a change looks like. */
export const demoGames = (
  player: Player,
  now: number,
  seed: number,
  help: number,
  turn = 0,
): FamilyEvent[] => {
  const next = random(seed);
  const sessions: DataOf<'session'>[] = [];
  let abilities;
  for (let back = 41; back >= 1; back--) {
    if (next() < 0.16) continue;
    const day = addDays(dayOf(now), -back);
    const visits = next() < 0.45 ? 2 : 1;
    const today = {
      ...player,
      ability: player.ability + (back <= 7 ? turn : 0),
      pace: player.pace * (back <= 7 && turn < 0 ? 1.5 : 1),
    };
    for (let v = 0; v < visits * 2; v++) {
      const skill = SKILLS[Math.floor(next() * SKILLS.length)]!;
      const start =
        slotTime(`${day}T${v < 2 ? '10' : '16'}:00`) +
        v * 7 * 60_000 +
        Math.floor(next() * 300_000);
      const played = playVisit(
        today,
        { skill, start, help, history: sessions, people: FACES, abilities },
        next,
      );
      sessions.push(played.session);
      abilities = played.abilities;
    }
    if (next() < 0.3) {
      const start = slotTime(`${day}T17:00`);
      sessions.push({
        id: `talk-${back}`,
        activity: 'talk',
        start,
        end: start + 420_000,
        rounds: [],
        ended: 'finished',
      });
    }
  }
  return sessions.map((session) => makeEvent('session', session, session.end));
};

const reminders = (words: DemoWords, today: string, from: string): Reminder[] => {
  const daily = { days: [], from };
  return [
    {
      ...daily,
      id: 'morning-pill',
      kind: 'medicine',
      title: words.texts.pressure,
      times: ['08:00', '20:00'],
      alert: true,
    },
    {
      ...daily,
      id: 'water',
      kind: 'water',
      title: '',
      times: ['10:00', '12:30', '15:00', '17:30'],
      alert: false,
    },
    { ...daily, id: 'games', kind: 'games', title: '', times: ['16:00'], alert: false },
    {
      ...daily,
      id: 'doctor',
      kind: 'appointment',
      title: words.texts.doctor,
      times: ['11:00'],
      date: addDays(today, 2),
      alert: true,
    },
  ];
};

/** The made-up family of the demo, with six weeks behind it. */
export const demoFamily = (words: DemoWords, now: number): FamilyEvent[] => {
  const today = dayOf(now);
  const begin = now - 42 * 86_400_000;
  const events: FamilyEvent[] = [
    makeEvent(
      'profile',
      { name: words.say('demo.person'), language: words.language, help: 1, listens: false },
      begin,
    ),
    ...FACES.map((id, i) =>
      makeEvent(
        'person',
        {
          id,
          name: words.say(`demo.${id}`),
          relation: words.relations[id] ?? '',
          picture: `face:${id}`,
          hello: `voice:demo.${id}.hello`,
          sayName: `voice:demo.${id}`,
        },
        begin + i,
      ),
    ),
    makeEvent(
      'routine',
      {
        steps: DEMO_STEPS.map((id) => ({
          id,
          label: words.say(`steps.${id}`),
          picture: `thing:${STEPS[id]}`,
          sound: `voice:steps.${id}`,
        })),
      },
      begin,
    ),
    makeEvent(
      'talk',
      {
        id: 'song',
        title: words.texts.songTitle,
        text: words.texts.songText,
        picture: 'thing:boat',
      },
      begin,
    ),
    ...demoGames({ ability: 0.35, pace: 6, tires: 0.05 }, now, 11, 1),
  ];
  const list = reminders(words, today, dayOf(begin));
  for (const reminder of list) {
    events.push(makeEvent('reminder', reminder, begin));
    if (reminder.kind === 'appointment') continue;
    for (let back = 7; back >= 0; back--)
      reminder.times.forEach((time, i) => {
        const slot = `${addDays(today, -back)}T${time}`;
        const at = slotTime(slot) + 240_000;
        // Yesterday evening nobody confirmed the medicine, so the family page has something to show.
        const missed =
          (back === 1 && time === '20:00') ||
          (reminder.kind === 'water' && back > 0 && (back * 3 + i) % 7 === 0);
        if (!missed && slotTime(slot) <= now)
          events.push(
            makeEvent('answer', { reminder: reminder.id, slot, done: true }, Math.min(at, now)),
          );
      });
  }
  events.push(
    makeEvent(
      'message',
      {
        id: 'm1',
        from: words.say('demo.rohan'),
        text: words.say('demo.message1'),
        by: 'family',
        sound: 'voice:demo.message1',
        picture: 'face:rohan',
      },
      now - 5_400_000,
    ),
    makeEvent(
      'message',
      {
        id: 'm2',
        from: words.say('demo.mitali'),
        text: words.say('demo.message2'),
        by: 'family',
        sound: 'voice:demo.message2',
        picture: 'thing:mango',
      },
      now - 3_000_000,
    ),
    makeEvent(
      'note',
      { id: 'n1', text: words.texts.noteFamily, from: words.say('demo.mitali'), role: 'family' },
      now - 4 * 86_400_000,
    ),
    makeEvent(
      'note',
      { id: 'n2', text: words.texts.noteWorker, from: words.texts.worker, role: 'worker' },
      now - 2 * 86_400_000,
    ),
  );
  return events;
};

/** Two more made-up people for the page of the health worker. */
export const demoOthers = (
  language: Language,
  now: number,
  names: readonly [string, string],
): FamilyEvent[][] => {
  const begin = now - 42 * 86_400_000;
  const profile = (name: string, help: number) =>
    makeEvent('profile', { name, language, help, listens: false }, begin);
  return [
    [profile(names[0], 0), ...demoGames({ ability: 1.6, pace: 4, tires: 0.02 }, now, 23, 0)],
    [profile(names[1], 1), ...demoGames({ ability: 0.4, pace: 7, tires: 0.05 }, now, 37, 1, -2.4)],
  ];
};
