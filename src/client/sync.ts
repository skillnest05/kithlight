import { fromBase64, fromUtf8, toBase64, utf8, type Bytes } from '../core/bytes.ts';
import { readEvent, roomOf, type FamilyEvent } from '../core/events.ts';
import { lock, unlock, type CircleKeys, type Room } from '../core/keys.ts';
import type { Shelf } from './store.ts';

export type Send = (path: string, init: RequestInit) => Promise<Response>;
/** "refused" means that the key does not open the family any more, for example after it was deleted. */
export type SyncProblem = 'offline' | 'refused' | 'full' | 'server';
export class SyncError extends Error {
  readonly problem: SyncProblem;
  constructor(problem: SyncProblem) {
    super(problem);
    this.problem = problem;
  }
}

export const webSend: Send = (path, init) =>
  fetch(`/api/${path}`, { ...init, signal: AbortSignal.timeout(25_000) });

export const call = async (
  send: Send,
  pass: string,
  path: string,
  init: RequestInit = {},
): Promise<Response> => {
  let answer: Response;
  try {
    answer = await send(path, { ...init, headers: { Authorization: `Bearer ${pass}` } });
  } catch {
    throw new SyncError('offline');
  }
  if (answer.ok) return answer;
  throw new SyncError(
    answer.status === 403 ? 'refused' : answer.status === 507 ? 'full' : 'server',
  );
};
export const post = (value: unknown): RequestInit => ({
  method: 'POST',
  body: JSON.stringify(value),
});

const label = (id: string, room: Room) => `event ${room} ${id}`;

export const lockEvent = async (keys: Pick<CircleKeys, 'care' | 'home'>, event: FamilyEvent) => {
  const room = roomOf(event.kind);
  const box = await lock(keys[room]!, utf8(JSON.stringify(event)), label(event.id, room));
  return { id: event.id, room, box: toBase64(box) };
};

interface Arrived {
  id: string;
  room: Room;
  box: string;
  share?: string;
}
/** Opens what arrived. What does not open or does not fit is left out, so one bad box stops nothing. */
export const openEvents = async (
  keys: Pick<CircleKeys, 'care' | 'home'>,
  arrived: readonly Arrived[],
): Promise<FamilyEvent[]> => {
  const events = await Promise.all(
    arrived.map(async ({ id, room, box, share }) => {
      const key = keys[room];
      if (!key) return null;
      try {
        const plain = await unlock(key, fromBase64(box), label(id, room));
        const event = readEvent(JSON.parse(fromUtf8(plain)), room);
        if (event?.id !== id) return null;
        // A health worker can write notes and nothing else.
        if (share)
          return event.kind === 'note'
            ? { ...event, data: { ...event.data, role: 'worker' as const } }
            : null;
        return event;
      } catch {
        return null;
      }
    }),
  );
  return events.filter((event) => event !== null);
};

const BATCH = 40;
/** Parts that stay well below the size the server takes at once. */
const inParts = <T extends { box: string }>(boxes: readonly T[]): T[][] => {
  const parts: T[][] = [];
  let size = Infinity;
  for (const box of boxes) {
    if (size + box.box.length > 1_500_000 || parts.at(-1)!.length >= BATCH) {
      parts.push([]);
      size = 0;
    }
    parts.at(-1)!.push(box);
    size += box.box.length;
  }
  return parts;
};

/**
 * Sends what is new here and fetches what is new elsewhere. It can stop at any point and be
 * started again: nothing is marked as sent before the server has it.
 */
export const syncOnce = async (
  shelf: Shelf,
  keys: CircleKeys,
  role: 'person' | 'family',
  send: Send,
): Promise<FamilyEvent[]> => {
  if (!(await shelf.get<boolean>('created'))) {
    await call(send, keys.pass, 'circle', post({ id: keys.id, pass: keys.pass }));
    await shelf.set('created', true);
  }
  // Voices and pictures first, so that nobody gets a message without its voice.
  for (const id of await shelf.unsentBlobs()) {
    const box = await lock(keys.home!, (await shelf.blob(id))!, `blob ${id}`);
    await call(send, keys.pass, `circle/${keys.id}/blob/${id}`, { method: 'PUT', body: box });
    await shelf.markBlobSent(id);
  }
  const waiting = (await shelf.events()).filter(({ sent }) => !sent).map(({ event }) => event);
  const parts = inParts(await Promise.all(waiting.map((event) => lockEvent(keys, event))));
  const fresh: FamilyEvent[] = [];
  for (let more = true; more || parts.length > 0;) {
    const events = parts.shift() ?? [];
    const since = (await shelf.get<number>('since')) ?? 0;
    const answer = await call(
      send,
      keys.pass,
      `circle/${keys.id}/sync`,
      post({ since, events, role }),
    );
    const page = (await answer.json()) as { events: Arrived[]; next: number; more: boolean };
    const opened = await openEvents(keys, page.events);
    await shelf.putEvents(opened, true);
    await shelf.markSent(events.map((event) => event.id));
    await shelf.set('since', page.next);
    fresh.push(...opened);
    more = page.more;
  }
  return fresh;
};

/** A voice or picture that another device added. Null while there is no connection. */
export const fetchBlob = async (
  shelf: Shelf,
  keys: CircleKeys,
  id: string,
  send: Send,
): Promise<Bytes | null> => {
  const here = await shelf.blob(id);
  if (here || !keys.home) return here;
  try {
    const answer = await call(send, keys.pass, `circle/${keys.id}/blob/${id}`, { method: 'GET' });
    const bytes = await unlock(keys.home, new Uint8Array(await answer.arrayBuffer()), `blob ${id}`);
    await shelf.putBlob(id, bytes, true);
    return bytes;
  } catch {
    return null;
  }
};
