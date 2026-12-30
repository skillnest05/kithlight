import type { Bytes } from '../core/bytes.ts';
import type { FamilyEvent } from '../core/events.ts';

/** What this device remembers. Everything works from here, so nothing needs the internet. */
export interface Shelf {
  events(): Promise<{ event: FamilyEvent; sent: boolean }[]>;
  putEvents(events: readonly FamilyEvent[], sent: boolean): Promise<void>;
  markSent(ids: readonly string[]): Promise<void>;
  blob(id: string): Promise<Bytes | null>;
  putBlob(id: string, bytes: Bytes, sent: boolean): Promise<void>;
  unsentBlobs(): Promise<string[]>;
  markBlobSent(id: string): Promise<void>;
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  clear(): Promise<void>;
}

/** For the demo and for tests: gone when the page closes. */
export const memoryShelf = (): Shelf => {
  const events = new Map<string, { event: FamilyEvent; sent: boolean }>();
  const blobs = new Map<string, { bytes: Bytes; sent: boolean }>();
  const meta = new Map<string, unknown>();
  return {
    events: async () => [...events.values()],
    putEvents: async (list, sent) => {
      for (const event of list) if (!events.has(event.id)) events.set(event.id, { event, sent });
    },
    markSent: async (ids) => {
      for (const id of ids) {
        const entry = events.get(id);
        if (entry) entry.sent = true;
      }
    },
    blob: async (id) => blobs.get(id)?.bytes ?? null,
    putBlob: async (id, bytes, sent) => void blobs.set(id, { bytes, sent }),
    unsentBlobs: async () => [...blobs].filter(([, blob]) => !blob.sent).map(([id]) => id),
    markBlobSent: async (id) => {
      const blob = blobs.get(id);
      if (blob) blob.sent = true;
    },
    get: async <T>(key: string) => meta.get(key) as T | undefined,
    set: async (key, value) => void meta.set(key, value),
    clear: async () => {
      events.clear();
      blobs.clear();
      meta.clear();
    },
  };
};

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The device could not read.'));
  });

const TABLES = ['events', 'blobs', 'meta'] as const;
type Table = (typeof TABLES)[number];

/** Keeps everything in the browser of this device. */
export const deviceShelf = async (name = 'kithlight'): Promise<Shelf> => {
  const opening = indexedDB.open(name, 1);
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore('events', { keyPath: 'event.id' });
    opening.result.createObjectStore('blobs', { keyPath: 'id' });
    opening.result.createObjectStore('meta');
  };
  const db = await done(opening);
  // Another tab may bring a newer version. Closing lets it go ahead.
  db.onversionchange = () => db.close();
  /** Waits until the device has really written it. */
  const write = (tables: readonly Table[], work: (t: IDBTransaction) => void): Promise<void> =>
    new Promise((resolve, reject) => {
      const t = db.transaction(tables, 'readwrite', { durability: 'strict' });
      t.oncomplete = () => resolve();
      t.onerror = t.onabort = () => reject(t.error ?? new Error('The device could not save.'));
      work(t);
    });
  const read = <T>(table: Table, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> =>
    done(work(db.transaction(table).objectStore(table)));
  const flag = (t: IDBTransaction, table: Table, id: string) => {
    const s = t.objectStore(table);
    const found = s.get(id);
    found.onsuccess = () => {
      if (found.result) s.put({ ...(found.result as object), sent: true });
    };
  };
  return {
    events: () => read('events', (s) => s.getAll()),
    putEvents: (list, sent) =>
      write(['events'], (t) => {
        const s = t.objectStore('events');
        for (const event of list) {
          const found = s.getKey(event.id);
          found.onsuccess = () => {
            if (found.result === undefined) s.put({ event, sent });
          };
        }
      }),
    markSent: (ids) => write(['events'], (t) => ids.forEach((id) => flag(t, 'events', id))),
    blob: async (id) =>
      (await read<{ bytes: Bytes } | undefined>('blobs', (s) => s.get(id)))?.bytes ?? null,
    putBlob: (id, bytes, sent) =>
      write(['blobs'], (t) => void t.objectStore('blobs').put({ id, bytes, sent })),
    unsentBlobs: async () =>
      (await read<{ id: string; sent: boolean }[]>('blobs', (s) => s.getAll()))
        .filter((blob) => !blob.sent)
        .map((blob) => blob.id),
    markBlobSent: (id) => write(['blobs'], (t) => flag(t, 'blobs', id)),
    get: <T>(key: string) => read<T | undefined>('meta', (s) => s.get(key)),
    set: (key, value) => write(['meta'], (t) => void t.objectStore('meta').put(value, key)),
    clear: () => write(TABLES, (t) => TABLES.forEach((table) => t.objectStore(table).clear())),
  };
};
