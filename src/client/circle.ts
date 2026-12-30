import { fromBase64, newId, toBase64, type Bytes } from '../core/bytes.ts';
import { makeEvent, type DataOf, type FamilyEvent, type Kind } from '../core/events.ts';
import { newFamilyKey, openCircle, type CircleKeys } from '../core/keys.ts';
import { readState, type FamilyState } from '../core/state.ts';
import { addDays, dayOf } from '../core/dates.ts';
import { MISSED, slotsOn } from '../core/reminders.ts';
import { isSound } from '../core/voice/pack.ts';
import type { Item } from './audio.ts';
import { deviceShelf, memoryShelf, type Shelf } from './store.ts';
import { call, fetchBlob, post, syncOnce, SyncError, webSend, type SyncProblem } from './sync.ts';
import { locale, type Language } from '../core/languages.ts';
import { spokenText } from '../text/index.ts';

export type Role = 'person' | 'family';
export type SyncStatus = 'ok' | 'busy' | SyncProblem;
const MINUTE = 60_000;

/** One family on this device: what it knows, and how it keeps in touch with the other devices. */
export class Circle {
  state: FamilyState;
  sync: SyncStatus = 'ok';
  /** Changes whenever something on the screen may have to. */
  version = 0;
  readonly demo: boolean;
  readonly role: Role;
  readonly familyKey: Bytes | null;
  private events: FamilyEvent[];
  private readonly shelf: Shelf;
  private readonly keys: CircleKeys | null;
  private readonly listeners = new Set<() => void>();
  private readonly urls = new Map<string, Promise<string | null>>();
  private running: Promise<void> | null = null;
  private waiting = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private nudged = '';

  constructor(
    shelf: Shelf,
    events: FamilyEvent[],
    role: Role,
    secret: { familyKey: Bytes; keys: CircleKeys } | null,
  ) {
    this.shelf = shelf;
    this.events = events;
    this.role = role;
    this.familyKey = secret?.familyKey ?? null;
    this.keys = secret?.keys ?? null;
    this.demo = !secret;
    this.state = readState(events);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  getVersion = () => this.version;
  private changed(fresh: readonly FamilyEvent[] = []) {
    if (fresh.length > 0) {
      this.events = [...this.events, ...fresh];
      this.state = readState(this.events);
    }
    this.version++;
    for (const listener of this.listeners) listener();
  }

  /** Saves on the device first. Only then does it count, and only then is it sent. */
  async add<K extends Kind>(kind: K, data: DataOf<K>): Promise<void> {
    const event = makeEvent(kind, data);
    await this.shelf.putEvents([event], false);
    // "Up to date" is only true again when the others can see it.
    if (!this.demo && this.sync === 'ok') this.sync = 'busy';
    this.changed([event]);
    this.syncSoon();
  }
  async keep(bytes: Bytes): Promise<string> {
    const id = newId();
    await this.shelf.putBlob(id, bytes, false);
    return id;
  }
  bytes(id: string): Promise<Bytes | null> {
    return this.keys ? fetchBlob(this.shelf, this.keys, id, webSend) : this.shelf.blob(id);
  }
  /** The address of a picture: ready-made, or opened from the locked ones of the family. */
  picture(ref: string): string | Promise<string | null> {
    const [kind, name] = ref.split(':');
    if (name) return `/${kind === 'face' ? 'people' : 'things'}/${name}.webp`;
    let url = this.urls.get(ref);
    if (!url) {
      url = this.bytes(ref).then((bytes) => {
        if (!bytes || isSound(bytes)) {
          this.urls.delete(ref);
          return null;
        }
        return URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
      });
      this.urls.set(ref, url);
    }
    return url;
  }

  get language(): Language {
    return this.state.profile?.language ?? 'en';
  }
  /** How something is said: by the family, else ready-made, else by the device, else not at all. */
  voice(key: string): Item[] {
    const own = this.state.phrases.get(key)?.sound;
    if (own) return this.sound(own);
    if (this.state.profile?.ownLanguage || spokenText(key, this.language) === null) return [];
    return [{ url: `/voice/${this.language}/${key}.mp3` }];
  }
  sound(ref: string): Item[] {
    if (ref.startsWith('voice:')) return [{ url: `/voice/${this.language}/${ref.slice(6)}.mp3` }];
    return [{ bytes: () => this.bytes(ref) }];
  }
  spoken(text: string, sound?: string): Item[] {
    if (sound) return this.sound(sound);
    return text && !this.state.profile?.ownLanguage
      ? [{ text, locale: locale(this.language) }]
      : [];
  }
  /** What the screen shows for a sentence: the family's own words where there are some. */
  text(key: string): string {
    return this.state.phrases.get(key)?.text || (spokenText(key, this.language) ?? '');
  }

  syncSoon(wait = 1500) {
    if (this.demo) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.syncNow(), wait);
  }
  /** Runs one after the other. A wish that comes meanwhile is kept for the next round. */
  syncNow(): Promise<void> {
    if (!this.keys) return Promise.resolve();
    if (this.running) {
      this.waiting = true;
      return this.running;
    }
    const keys = this.keys;
    this.running = (async () => {
      try {
        const before = this.sync;
        this.sync = 'busy';
        if (before !== 'ok') this.changed();
        const known = new Set(this.events.map((event) => event.id));
        const arrived = (await syncOnce(this.shelf, keys, this.role, webSend)).filter(
          (e) => !known.has(e.id),
        );
        this.sync = 'ok';
        this.changed(arrived);
        if (this.role === 'person') await this.planNudges();
        void this.fetchAll();
      } catch (error) {
        this.sync = error instanceof SyncError ? error.problem : 'server';
        this.changed();
      } finally {
        this.running = null;
        if (this.waiting) {
          this.waiting = false;
          this.syncSoon();
        }
      }
    })();
    return this.running;
  }
  /** Keeps in touch while the page is open. */
  start(): () => void {
    if (this.demo) return () => {};
    const now = () => void this.syncNow();
    const seen = () => document.visibilityState === 'visible' && now();
    // Whoever puts the phone away at once still sends what was just written.
    const turned = () => void (this.sync !== 'refused' && now());
    now();
    const every = setInterval(seen, MINUTE);
    addEventListener('online', now);
    document.addEventListener('visibilitychange', turned);
    return () => {
      clearInterval(every);
      clearTimeout(this.timer);
      removeEventListener('online', now);
      document.removeEventListener('visibilitychange', turned);
    };
  }
  /** Fetches all voices and pictures, so that they are there when the internet is not. */
  private async fetchAll() {
    const { people, talks, phrases, messages, routine } = this.state;
    const refs = [
      ...people.flatMap((p) => [p.picture, p.hello, p.sayName]),
      ...talks.flatMap((t) => [t.picture, t.sound]),
      ...[...phrases.values()].map((p) => p.sound),
      ...messages.slice(-20).flatMap((m) => [m.picture, m.sound]),
      ...routine.flatMap((s) => [s.picture, s.sound]),
    ].filter((ref): ref is string => !!ref && !ref.includes(':'));
    for (const ref of refs) await this.bytes(ref);
  }
  /** Gives the server the times of the next reminders, and nothing else about them. */
  private async planNudges() {
    const now = Date.now();
    const slots = [0, 1, 2, 3]
      .flatMap((n) => slotsOn(this.state, addDays(dayOf(now), n), now))
      .filter((s) => !s.done);
    const nudges = slots
      .flatMap(({ at, reminder }) => [
        { at, role: 'person' as const },
        ...(reminder.alert ? [{ at: at + MISSED, role: 'family' as const }] : []),
      ])
      .filter(({ at }) => at > now)
      .slice(0, 200);
    const text = JSON.stringify(nudges);
    if (text === this.nudged) return;
    await call(webSend, this.keys!.pass, `circle/${this.keys!.id}/nudges`, post({ nudges }));
    this.nudged = text;
  }

  /** Calls the server for this family, for things that need a connection. */
  ask(path: string, init?: RequestInit): Promise<Response> {
    if (!this.keys) return Promise.reject(new SyncError('offline'));
    return call(webSend, this.keys.pass, `circle/${this.keys.id}${path}`, init);
  }
  /** Tells the family that help is wanted. True only if a phone really got it. */
  async callForHelp(): Promise<boolean> {
    await this.add('help', {});
    if (this.demo) return true;
    try {
      await this.syncNow();
      const { told } = (await (await this.ask('/call', post({}))).json()) as { told: number };
      return told > 0;
    } catch {
      return false;
    }
  }
  everything(): string {
    return JSON.stringify(
      { kithlight: 1, saved: new Date().toISOString(), events: this.events },
      null,
      1,
    );
  }
  async forget(): Promise<void> {
    await this.shelf.clear();
  }
}

export const demoCircle = async (events: FamilyEvent[]): Promise<Circle> => {
  const shelf = memoryShelf();
  await shelf.putEvents(events, true);
  return new Circle(shelf, events, 'person', null);
};

/** The family of this device, or null when there is none yet. */
export const openDevice = async (): Promise<Circle | null> => {
  const shelf = await deviceShelf();
  const text = await shelf.get<string>('key');
  if (!text) return null;
  const familyKey = fromBase64(text);
  const role = (await shelf.get<Role>('role')) ?? 'family';
  const events = (await shelf.events()).map(({ event }) => event);
  return new Circle(shelf, events, role, { familyKey, keys: await openCircle(familyKey) });
};

export const setRole = async (role: Role) => (await deviceShelf()).set('role', role);

/** Begins a new family on this device, or joins one with its key. */
export const beginDevice = async (
  role: Role,
  familyKey: Bytes | null,
  first: FamilyEvent[] = [],
): Promise<void> => {
  const shelf = await deviceShelf();
  await shelf.clear();
  await shelf.putEvents(first, false);
  if (familyKey) await shelf.set('created', true);
  await shelf.set('role', role);
  await shelf.set('key', toBase64(familyKey ?? newFamilyKey()));
  // Asks the browser not to throw this away when space gets short.
  await navigator.storage?.persist?.().catch(() => false);
};

/** Whether a key opens a family on the server. */
export const tryKey = async (familyKey: Bytes): Promise<'ok' | SyncProblem> => {
  const keys = await openCircle(familyKey);
  try {
    await call(
      webSend,
      keys.pass,
      `circle/${keys.id}/sync`,
      post({ since: 0, events: [], role: 'family' }),
    );
    return 'ok';
  } catch (error) {
    return error instanceof SyncError ? error.problem : 'server';
  }
};
