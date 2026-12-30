import type { Room } from '../core/keys.ts';

export interface Box {
  id: string;
  room: Room;
  /** A locked event. The server cannot read it. */
  box: string;
}
export interface StoredBox extends Box {
  seq: number;
  /** Set when a health worker wrote it, by the share they used. */
  share?: string;
}
export interface Circle {
  id: string;
  pass: string;
  seq: number;
  bytes: number;
  used: number;
  /** When the device of the person last spoke to the server. */
  seen: number;
  told: number;
}
export interface Share {
  id: string;
  pass: string;
  circle: string;
  box: string;
  until: number;
}
export interface Device {
  circle: string;
  endpoint: string;
  role: 'person' | 'family';
  language: string;
  subscription: unknown;
}
export interface Nudge {
  circle: string;
  at: number;
  role: 'person' | 'family';
}

export interface Store {
  create(circle: Circle): Promise<boolean>;
  circle(id: string): Promise<Circle | null>;
  touch(id: string, change: Partial<Pick<Circle, 'used' | 'seen' | 'told'>>): Promise<void>;
  remove(id: string): Promise<void>;
  /** Adds boxes in one step. A box that is already there is left out. */
  add(circle: string, boxes: readonly Box[], share?: string): Promise<void>;
  since(circle: string, seq: number, limit: number, room?: Room): Promise<StoredBox[]>;
  /** False when the circle has no space left. */
  putBlob(circle: string, id: string, data: Uint8Array, most: number): Promise<boolean>;
  blob(circle: string, id: string): Promise<Uint8Array | null>;
  putShare(share: Share): Promise<void>;
  share(id: string): Promise<Share | null>;
  shares(circle: string): Promise<Share[]>;
  removeShare(circle: string, id: string): Promise<void>;
  putDevice(device: Device): Promise<void>;
  devices(circle: string, role?: Device['role']): Promise<Device[]>;
  removeDevice(endpoint: string): Promise<void>;
  setNudges(circle: string, nudges: readonly Omit<Nudge, 'circle'>[]): Promise<void>;
  /** Takes out what is due, so that no two calls send the same thing. */
  takeNudges(now: number): Promise<Nudge[]>;
  /** Circles whose person has been silent since then, and about which nobody was told yet. */
  silent(before: number): Promise<Circle[]>;
  removeUnused(before: number): Promise<number>;
  /** Counts one more call and gives the new number. The count ends by itself. */
  count(key: string, until: number): Promise<number>;
}

/** Keeps everything in memory, for tests and for trying the site without a database. */
export const memoryStore = (): Store => {
  const circles = new Map<string, Circle>();
  const boxes = new Map<string, StoredBox[]>();
  const blobs = new Map<string, Uint8Array>();
  const shares = new Map<string, Share>();
  const devices = new Map<string, Device>();
  const counts = new Map<string, { n: number; until: number }>();
  let nudges: Nudge[] = [];
  const store: Store = {
    create: async (circle) => {
      if (circles.has(circle.id)) return false;
      circles.set(circle.id, { ...circle });
      boxes.set(circle.id, []);
      return true;
    },
    circle: async (id) => circles.get(id) ?? null,
    touch: async (id, change) => {
      const circle = circles.get(id);
      if (circle) Object.assign(circle, change);
    },
    remove: async (id) => {
      circles.delete(id);
      boxes.delete(id);
      for (const key of [...blobs.keys()]) if (key.startsWith(`${id} `)) blobs.delete(key);
      for (const share of [...shares.values()]) if (share.circle === id) shares.delete(share.id);
      for (const device of [...devices.values()])
        if (device.circle === id) devices.delete(device.endpoint);
      nudges = nudges.filter((nudge) => nudge.circle !== id);
    },
    add: async (id, list, share) => {
      const circle = circles.get(id)!;
      const all = boxes.get(id)!;
      for (const box of list) {
        if (all.some((other) => other.id === box.id)) continue;
        circle.bytes += box.box.length;
        all.push({ ...box, seq: ++circle.seq, ...(share ? { share } : {}) });
      }
    },
    since: async (id, seq, limit, room) =>
      (boxes.get(id) ?? [])
        .filter((box) => box.seq > seq && (!room || box.room === room))
        .slice(0, limit),
    putBlob: async (id, blob, data, most) => {
      const circle = circles.get(id)!;
      if (blobs.has(`${id} ${blob}`)) return true;
      if (circle.bytes + data.length > most) return false;
      circle.bytes += data.length;
      blobs.set(`${id} ${blob}`, data);
      return true;
    },
    blob: async (id, blob) => blobs.get(`${id} ${blob}`) ?? null,
    putShare: async (share) => void shares.set(share.id, share),
    share: async (id) => shares.get(id) ?? null,
    shares: async (id) => [...shares.values()].filter((share) => share.circle === id),
    removeShare: async (circle, id) => {
      if (shares.get(id)?.circle === circle) shares.delete(id);
    },
    putDevice: async (device) => void devices.set(device.endpoint, device),
    devices: async (id, role) =>
      [...devices.values()].filter((d) => d.circle === id && (!role || d.role === role)),
    removeDevice: async (endpoint) => void devices.delete(endpoint),
    setNudges: async (circle, list) => {
      nudges = [
        ...nudges.filter((nudge) => nudge.circle !== circle),
        ...list.map((nudge) => ({ ...nudge, circle })),
      ];
    },
    takeNudges: async (now) => {
      const due = nudges.filter((nudge) => nudge.at <= now);
      nudges = nudges.filter((nudge) => nudge.at > now);
      return due;
    },
    silent: async (before) =>
      [...circles.values()].filter((c) => c.seen > 0 && c.seen < before && c.told < c.seen),
    removeUnused: async (before) => {
      const old = [...circles.values()].filter((circle) => circle.used < before);
      for (const circle of old) await store.remove(circle.id);
      return old.length;
    },
    count: async (key, until) => {
      const now = Date.now();
      const entry = counts.get(key);
      const n = entry && entry.until > now ? entry.n + 1 : 1;
      counts.set(key, { n, until });
      return n;
    },
  };
  return store;
};
