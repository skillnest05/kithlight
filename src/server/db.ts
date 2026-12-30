import { Binary, MongoClient, type Db } from 'mongodb';
import type { Circle, Device, Nudge, Share, Store, StoredBox } from './store.ts';

type Named<T> = Omit<T, 'id'> & { _id: string };
const named = <T extends { id: string }>({ id, ...rest }: T) => ({ _id: id, ...rest }) as Named<T>;
const plain = <T extends { id: string }>(doc: Named<T> | null): T | null => {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: _id, ...rest } as unknown as T;
};

/** Keeps everything in MongoDB. */
export const mongoStore = async (client: MongoClient, name = 'kithlight'): Promise<Store> => {
  const db: Db = client.db(name);
  const circles = db.collection<Named<Circle>>('circles');
  const boxes = db.collection<StoredBox & { circle: string }>('boxes');
  const blobs = db.collection<{ _id: string; circle: string; data: Binary }>('blobs');
  const shares = db.collection<Named<Share> & { ends: Date }>('shares');
  const devices = db.collection<Device>('devices');
  const nudges = db.collection<Nudge>('nudges');
  const counts = db.collection<{ _id: string; n: number; ends: Date }>('counts');
  await Promise.all([
    boxes.createIndex({ circle: 1, seq: 1 }, { unique: true }),
    boxes.createIndex({ circle: 1, id: 1 }, { unique: true }),
    blobs.createIndex({ circle: 1 }),
    shares.createIndex({ circle: 1 }),
    shares.createIndex({ ends: 1 }, { expireAfterSeconds: 0 }),
    devices.createIndex({ endpoint: 1 }, { unique: true }),
    devices.createIndex({ circle: 1 }),
    nudges.createIndex({ at: 1 }),
    nudges.createIndex({ circle: 1 }),
    counts.createIndex({ ends: 1 }, { expireAfterSeconds: 0 }),
    circles.createIndex({ seen: 1 }),
    circles.createIndex({ used: 1 }),
  ]);
  const isTwice = (error: unknown) => (error as { code?: number }).code === 11000;
  const store: Store = {
    create: async (circle) => {
      try {
        await circles.insertOne(named(circle));
        return true;
      } catch (error) {
        if (isTwice(error)) return false;
        throw error;
      }
    },
    circle: async (id) => plain<Circle>(await circles.findOne({ _id: id })),
    touch: async (id, change) => void (await circles.updateOne({ _id: id }, { $set: change })),
    remove: async (id) => {
      // The circle goes first, so that nothing new can be added while the rest is removed.
      await circles.deleteOne({ _id: id });
      await Promise.all(
        [boxes, blobs, shares, devices, nudges].map((list) => list.deleteMany({ circle: id })),
      );
    },
    add: async (circle, list, share) => {
      await client.withSession((session) =>
        session.withTransaction(async () => {
          const ids = list.map((box) => box.id);
          const old = await boxes
            .find({ circle, id: { $in: ids } }, { session, projection: { id: 1 } })
            .toArray();
          const have = new Set(old.map((box) => box.id));
          const fresh = list.filter((box, i) => !have.has(box.id) && ids.indexOf(box.id) === i);
          if (fresh.length === 0) return;
          const bytes = fresh.reduce((sum, box) => sum + box.box.length, 0);
          // Two devices at once wait for each other here, so numbers become visible in order.
          const after = await circles.findOneAndUpdate(
            { _id: circle },
            { $inc: { seq: fresh.length, bytes } },
            { session, returnDocument: 'after' },
          );
          if (!after) throw new Error('The circle was removed.');
          const first = after.seq - fresh.length + 1;
          await boxes.insertMany(
            fresh.map((box, i) => ({
              ...box,
              circle,
              seq: first + i,
              ...(share ? { share } : {}),
            })),
            { session },
          );
        }),
      );
    },
    since: async (circle, seq, limit, room) =>
      boxes
        .find(
          { circle, seq: { $gt: seq }, ...(room ? { room } : {}) },
          { projection: { _id: 0, circle: 0 } },
        )
        .sort({ seq: 1 })
        .limit(limit)
        .toArray(),
    putBlob: async (circle, id, data, most) => {
      const _id = `${circle} ${id}`;
      if (await blobs.findOne({ _id }, { projection: { _id: 1 } })) return true;
      const room = await circles.updateOne(
        { _id: circle, bytes: { $lte: most - data.length } },
        { $inc: { bytes: data.length } },
      );
      if (room.matchedCount === 0) return false;
      try {
        await blobs.insertOne({ _id, circle, data: new Binary(data) });
      } catch (error) {
        await circles.updateOne({ _id: circle }, { $inc: { bytes: -data.length } });
        if (!isTwice(error)) throw error;
      }
      return true;
    },
    blob: async (circle, id) =>
      (await blobs.findOne({ _id: `${circle} ${id}` }))?.data.buffer ?? null,
    putShare: async (share) =>
      void (await shares.insertOne({ ...named(share), ends: new Date(share.until) })),
    share: async (id) =>
      plain<Share>(await shares.findOne({ _id: id }, { projection: { ends: 0 } })),
    shares: async (circle) =>
      (await shares.find({ circle }).toArray()).map((share) => plain<Share>(share)!),
    removeShare: async (circle, id) => void (await shares.deleteOne({ _id: id, circle })),
    putDevice: async (device) =>
      void (await devices.replaceOne(
        { endpoint: device.endpoint },
        { ...device },
        { upsert: true },
      )),
    devices: async (circle, role) => devices.find({ circle, ...(role ? { role } : {}) }).toArray(),
    removeDevice: async (endpoint) => void (await devices.deleteOne({ endpoint })),
    setNudges: async (circle, list) => {
      await nudges.deleteMany({ circle });
      if (list.length > 0) await nudges.insertMany(list.map((nudge) => ({ ...nudge, circle })));
    },
    takeNudges: async (now) => {
      const taken: Nudge[] = [];
      for (;;) {
        const nudge =
          taken.length < 2000 ? await nudges.findOneAndDelete({ at: { $lte: now } }) : null;
        if (!nudge) return taken;
        taken.push(nudge);
      }
    },
    silent: async (before) =>
      (
        await circles
          .find({ seen: { $gt: 0, $lt: before }, $expr: { $lt: ['$told', '$seen'] } })
          .limit(500)
          .toArray()
      ).map((circle) => plain<Circle>(circle)!),
    removeUnused: async (before) => {
      const old = await circles
        .find({ used: { $lt: before } })
        .limit(50)
        .toArray();
      for (const circle of old) await store.remove(circle._id);
      return old.length;
    },
    count: async (key, until) => {
      const entry = await counts.findOneAndUpdate(
        { _id: key },
        { $inc: { n: 1 }, $setOnInsert: { ends: new Date(until) } },
        { upsert: true, returnDocument: 'after' },
      );
      return entry?.n ?? 1;
    },
  };
  return store;
};
