import type { DataOf, FamilyEvent, Reminder } from './events.ts';

type Stamped<T> = T & { at: number };
export interface FamilyState {
  profile: DataOf<'profile'> | null;
  sessions: DataOf<'session'>[];
  reminders: Stamped<Reminder>[];
  /** "reminder id slot" to the answer. */
  answers: Map<string, { done: boolean; at: number }>;
  helps: { id: string; at: number; helped: boolean }[];
  notes: Stamped<DataOf<'note'>>[];
  people: DataOf<'person'>[];
  routine: DataOf<'routine'>['steps'];
  phrases: Map<string, DataOf<'phrase'>>;
  words: Map<DataOf<'word'>['word'], string[]>;
  messages: (Stamped<DataOf<'message'>> & { seen: number | null })[];
  talks: DataOf<'talk'>[];
}

/** Events of all devices in one order that every device agrees on. */
export const inOrder = (events: Iterable<FamilyEvent>): FamilyEvent[] =>
  [...new Map([...events].map((event) => [event.id, event])).values()].sort(
    (a, b) => a.at - b.at || (a.id < b.id ? -1 : 1),
  );

/** What the family knows now, from everything that ever happened. */
export const readState = (events: Iterable<FamilyEvent>): FamilyState => {
  const people = new Map<string, DataOf<'person'>>();
  const talks = new Map<string, DataOf<'talk'>>();
  const reminders = new Map<string, Stamped<Reminder>>();
  const messages = new Map<string, FamilyState['messages'][number]>();
  const sessions = new Map<string, DataOf<'session'>>();
  const notes = new Map<string, FamilyState['notes'][number]>();
  const state: FamilyState = {
    profile: null,
    sessions: [],
    reminders: [],
    answers: new Map(),
    helps: [],
    notes: [],
    people: [],
    routine: [],
    phrases: new Map(),
    words: new Map(),
    messages: [],
    talks: [],
  };
  const seen = new Map<string, number>();
  for (const { id, at, kind, data } of inOrder(events)) {
    switch (kind) {
      case 'profile':
        state.profile = data;
        break;
      case 'session':
        sessions.set(data.id, data);
        break;
      case 'reminder':
        reminders.set(data.id, { ...data, at });
        break;
      case 'reminder.off':
        reminders.delete(data.id);
        break;
      case 'answer': {
        const key = `${data.reminder} ${data.slot}`;
        // "Done" stays done, also when another device was late with "not yet".
        if (!state.answers.get(key)?.done) state.answers.set(key, { done: data.done, at });
        break;
      }
      case 'help':
        state.helps.push({ id, at, helped: false });
        break;
      case 'helped':
        for (const help of state.helps) if (help.at <= data.until) help.helped = true;
        break;
      case 'note':
        notes.set(data.id, { ...data, at });
        break;
      case 'person':
        people.set(data.id, data);
        break;
      case 'person.off':
        people.delete(data.id);
        break;
      case 'routine':
        state.routine = data.steps;
        break;
      case 'phrase':
        state.phrases.set(data.key, data);
        break;
      case 'word':
        state.words.set(data.word, data.samples);
        break;
      case 'message':
        messages.set(data.id, { ...data, at, seen: null });
        break;
      case 'seen':
        if (!seen.has(data.id)) seen.set(data.id, at);
        break;
      case 'talk':
        talks.set(data.id, data);
        break;
      case 'talk.off':
        talks.delete(data.id);
        break;
    }
  }
  state.sessions = [...sessions.values()].sort((a, b) => a.start - b.start);
  state.reminders = [...reminders.values()];
  state.notes = [...notes.values()];
  state.people = [...people.values()];
  state.talks = [...talks.values()];
  state.messages = [...messages.values()].map((message) => ({
    ...message,
    seen: seen.get(message.id) ?? null,
  }));
  return state;
};
