import 'fake-indexeddb/auto';
import { MongoClient } from 'mongodb';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { randomBytes, toBase64 } from '../src/core/bytes.ts';
import { makeEvent, type FamilyEvent } from '../src/core/events.ts';
import {
  hash,
  makeShare,
  newFamilyKey,
  openCircle,
  openShare,
  readShareCode,
  type CircleKeys,
} from '../src/core/keys.ts';
import { readState } from '../src/core/state.ts';
import { deviceShelf, memoryShelf, type Shelf } from '../src/client/store.ts';
import {
  call,
  fetchBlob,
  lockEvent,
  openEvents,
  post,
  syncOnce,
  type Send,
  type SyncError,
} from '../src/client/sync.ts';
import { handle, LIMITS, type Send as Push } from '../src/server/handle.ts';
import { mongoStore } from '../src/server/db.ts';
import { memoryStore, type Store } from '../src/server/store.ts';

const DAY = 86_400_000;
const uri = process.env.MONGODB_TEST_URI;
const mongo = uri ? new MongoClient(uri) : null;
afterAll(() => mongo?.close());

const stores: [string, () => Promise<Store>][] = [['memory', async () => memoryStore()]];
// The same tests with a real database, where there is one. GitHub starts one for every run.
if (mongo)
  stores.push(['MongoDB', async () => mongoStore(mongo, `test-${toBase64(randomBytes(6))}`)]);

const note = (id: string, at = 1) =>
  makeEvent('note', { id, text: `Note ${id}`, from: 'Mitali', role: 'family' }, at);
const person = (id: string, at = 1) =>
  makeEvent('person', { id, name: id, relation: '', picture: 'face:anu' }, at);

describe.each(stores)('server with %s', (_, open) => {
  let store: Store;
  let send: Send;
  let now: number;
  let push: Push | null;
  let keys: CircleKeys;
  let familyKey: Uint8Array<ArrayBuffer>;
  beforeEach(async () => {
    store = await open();
    now = Date.now();
    push = null;
    send = (path, init) =>
      handle(new Request(`https://kithlight.test/api/${path}`, init), path.split('/'), {
        store,
        send: push && ((...args) => push!(...args)),
        tickSecret: 'tick-secret',
        now: () => now,
      });
    familyKey = newFamilyKey();
    keys = await openCircle(familyKey);
  });
  const add = async (shelf: Shelf, ...events: FamilyEvent[]) => shelf.putEvents(events, false);
  const notesOf = async (shelf: Shelf) =>
    readState((await shelf.events()).map(({ event }) => event))
      .notes.map((n) => n.id)
      .sort();
  const status = async (path: string, init: RequestInit = {}, pass = keys.pass) =>
    (await send(path, { ...init, headers: { Authorization: `Bearer ${pass}` } })).status;

  test('two devices end up with the same, in both directions', async () => {
    const [phone, tablet] = [memoryShelf(), await deviceShelf(`t${Math.random()}`)];
    await add(phone, note('a'), person('p'));
    await add(tablet, note('b'));
    await syncOnce(phone, keys, 'family', send);
    expect((await syncOnce(tablet, keys, 'person', send)).length).toBe(3);
    const arrived = await syncOnce(phone, keys, 'family', send);
    expect(arrived.some((e) => e.kind === 'note' && e.data.id === 'b')).toBe(true);
    expect(await notesOf(phone)).toEqual(['a', 'b']);
    expect(await notesOf(tablet)).toEqual(['a', 'b']);
    expect((await store.circle(keys.id))!.seen).toBe(now);
  });

  test('many events travel in parts and pages, and a repeated sending changes nothing', async () => {
    const [phone, tablet] = [memoryShelf(), memoryShelf()];
    await add(phone, ...Array.from({ length: 450 }, (_, i) => note(`n${i}`, i)));
    await syncOnce(phone, keys, 'family', send);
    await syncOnce(tablet, keys, 'person', send);
    expect(await notesOf(tablet)).toHaveLength(450);
    const events = await Promise.all(
      (await phone.events()).slice(0, 50).map(({ event }) => lockEvent(keys, event)),
    );
    await call(
      send,
      keys.pass,
      `circle/${keys.id}/sync`,
      post({ since: 0, events, role: 'family' }),
    );
    expect((await store.circle(keys.id))!.seq).toBe(450);
  }, 60_000);

  test('devices that send at the same moment lose nothing', async () => {
    const shelves = Array.from({ length: 5 }, () => memoryShelf());
    await syncOnce(shelves[0]!, keys, 'family', send);
    await Promise.all(
      shelves.map((shelf, i) =>
        add(shelf, ...Array.from({ length: 12 }, (_, n) => note(`${i}-${n}`))),
      ),
    );
    await Promise.all(shelves.map((shelf) => syncOnce(shelf, keys, 'family', send)));
    for (const shelf of shelves) await syncOnce(shelf, keys, 'family', send);
    for (const shelf of shelves) expect(await notesOf(shelf)).toHaveLength(60);
  });

  test('a lost connection keeps everything for the next time', async () => {
    const shelf = memoryShelf();
    await add(shelf, note('a'));
    await expect(
      syncOnce(shelf, keys, 'family', () => Promise.reject(new Error('no net'))),
    ).rejects.toMatchObject({ problem: 'offline' });
    let calls = 0;
    // The server gets it, but its answer is lost on the way.
    const broken: Send = async (path, init) => {
      const answer = await send(path, init);
      if (++calls === 2) throw new Error('lost');
      return answer;
    };
    await expect(syncOnce(shelf, keys, 'family', broken)).rejects.toMatchObject({
      problem: 'offline',
    });
    expect((await shelf.events())[0]!.sent).toBe(false);
    await syncOnce(shelf, keys, 'family', send);
    expect((await shelf.events())[0]!.sent).toBe(true);
    expect((await store.circle(keys.id))!.seq).toBe(1);
  });

  test('voices and pictures arrive on the other device, and stay locked on the server', async () => {
    const [phone, tablet] = [memoryShelf(), await deviceShelf(`t${Math.random()}`)];
    const voice = randomBytes(5000);
    await phone.putBlob('voice-000001', voice, false);
    await syncOnce(phone, keys, 'family', send);
    const kept = (await store.blob(keys.id, 'voice-000001'))!;
    expect(Buffer.from(kept).includes(Buffer.from(voice.slice(0, 40)))).toBe(false);
    expect([...(await fetchBlob(tablet, keys, 'voice-000001', send))!]).toEqual([...voice]);
    // From now on it is there without internet.
    expect(
      await fetchBlob(tablet, keys, 'voice-000001', () => Promise.reject(new Error())),
    ).not.toBeNull();
    expect(await fetchBlob(tablet, keys, 'voice-000002', send)).toBeNull();
    expect(
      await fetchBlob(memoryShelf(), { ...keys, home: null }, 'voice-000001', send),
    ).toBeNull();
    expect(await store.putBlob(keys.id, 'voice-000001', voice, LIMITS.circle)).toBe(true);
    expect(await store.putBlob(keys.id, 'voice-000003', voice, 6000)).toBe(false);
  });

  test('nobody gets in with another key, and the answer does not say whether a family exists', async () => {
    await syncOnce(memoryShelf(), keys, 'family', send);
    const other = await openCircle(newFamilyKey());
    const body = post({ since: 0, events: [], role: 'family' });
    expect(await status(`circle/${keys.id}/sync`, body, other.pass)).toBe(403);
    expect(await status(`circle/${other.id}/sync`, body, other.pass)).toBe(403);
    expect(await status('circle', post({ id: keys.id, pass: other.pass }), '')).toBe(403);
    expect(await status('circle', post({ id: keys.id, pass: keys.pass }), '')).toBe(200);
    expect(await status(`circle/${keys.id}`, { method: 'DELETE' }, 'x')).toBe(403);
    await expect(
      syncOnce(memoryShelf(), { ...keys, pass: other.pass }, 'family', send),
    ).rejects.toMatchObject({ problem: 'refused' } satisfies Partial<SyncError>);
  });

  test('the server never sees a word in plain text', async () => {
    const shelf = memoryShelf();
    const seen: string[] = [];
    await add(
      shelf,
      makeEvent('note', { id: 'secret', text: 'Aita slept badly', from: 'Mitali', role: 'family' }),
    );
    await syncOnce(shelf, keys, 'family', async (path, init) => {
      const answer = await send(path, init);
      seen.push(path, String(init.body), await answer.clone().text());
      return answer;
    });
    // Locked boxes are random letters without spaces or quotes, and can form a short word by chance.
    const words = /Aita slept badly|Mitali\\*"|secret\\*"|note\\*"/;
    expect(JSON.stringify({ from: 'Mitali' })).toMatch(words);
    expect(seen.join()).not.toMatch(words);
    expect((await store.circle(keys.id))!.pass).toBe(await hash(keys.pass));
  });

  test('a health worker reads games and reminders, writes notes, and nothing more', async () => {
    const shelf = memoryShelf();
    await add(shelf, note('a'), person('p'));
    await syncOnce(shelf, keys, 'family', send);
    const share = await makeShare(familyKey);
    await call(
      send,
      keys.pass,
      `circle/${keys.id}/share`,
      post({ id: share.id, pass: share.pass, box: share.box, days: 7 }),
    );
    const list = (await (
      await call(send, keys.pass, `circle/${keys.id}/share`, { method: 'GET' })
    ).json()) as { shares: { id: string }[] };
    expect(list.shares.map((s) => s.id)).toEqual([share.id]);

    const door = (await readShareCode(share.code))!;
    const read = async (events: unknown[] = []) =>
      call(send, door.pass, `share/${door.id}`, post({ since: 0, events }));
    const page = (await (await read()).json()) as {
      events: Parameters<typeof openEvents>[1];
      box: string;
    };
    const care = await openShare(share.code, page.box);
    expect(page.events).toHaveLength(1);
    expect((await openEvents({ care, home: null }, page.events)).map((e) => e.kind)).toEqual([
      'note',
    ]);

    const mine = { care, home: null };
    const visit = makeEvent('note', { id: 'w', text: 'Visited', from: 'Lily', role: 'family' });
    const reminder = makeEvent('reminder.off', { id: 'pill' });
    await read([await lockEvent(mine, visit), await lockEvent(mine, reminder)]);
    await expect(read([{ id: 'abcdefgh', room: 'home', box: 'AAAA' }])).rejects.toMatchObject({
      problem: 'refused',
    });
    const got = await syncOnce(shelf, keys, 'family', send);
    expect(got.filter((e) => e.id === visit.id)).toMatchObject([
      { kind: 'note', data: { role: 'worker' } },
    ]);
    expect(got.some((e) => e.id === reminder.id)).toBe(false);
    // The code is no key to the family itself.
    expect(
      await status(
        `circle/${keys.id}/sync`,
        post({ since: 0, events: [], role: 'family' }),
        door.pass,
      ),
    ).toBe(403);

    now += 8 * DAY;
    await expect(read()).rejects.toMatchObject({ problem: 'refused' });
    now -= 8 * DAY;
    await call(send, keys.pass, `circle/${keys.id}/share/${share.id}`, { method: 'DELETE' });
    await expect(read()).rejects.toMatchObject({ problem: 'refused' });
  });

  test('deleting the family removes everything', async () => {
    const shelf = memoryShelf();
    await add(shelf, note('a'));
    await shelf.putBlob('voice-000001', randomBytes(10), false);
    await syncOnce(shelf, keys, 'family', send);
    const share = await makeShare(familyKey);
    await call(
      send,
      keys.pass,
      `circle/${keys.id}/share`,
      post({ id: share.id, pass: share.pass, box: share.box, days: 7 }),
    );
    await call(send, keys.pass, `circle/${keys.id}`, { method: 'DELETE' });
    expect(await store.circle(keys.id)).toBeNull();
    expect(await store.since(keys.id, 0, 10)).toEqual([]);
    expect(await store.blob(keys.id, 'voice-000001')).toBeNull();
    expect(await store.share(share.id)).toBeNull();
    await expect(syncOnce(shelf, keys, 'family', send)).rejects.toMatchObject({
      problem: 'refused',
    });
  });

  test('phones hear about reminders, missed medicine, calls for help and silence', async () => {
    await syncOnce(memoryShelf(), keys, 'person', send);
    const told: string[] = [];
    push = async (device, topic) => {
      told.push(`${device.role} ${topic}`);
      return device.endpoint.endsWith('gone') ? 'gone' : 'sent';
    };
    const device = (role: string, name: string) =>
      call(
        send,
        keys.pass,
        `circle/${keys.id}/device`,
        post({
          role,
          language: 'en',
          subscription: {
            endpoint: `https://push.test/${keys.id}/${name}`,
            keys: { p256dh: 'x', auth: 'y' },
          },
        }),
      );
    await device('person', 'tablet');
    await device('family', 'phone');
    await device('family', 'gone');
    const tick = async (secret = 'tick-secret') =>
      (await send('tick', { headers: { Authorization: `Bearer ${secret}` } })).json();
    expect(await tick('wrong-secret')).toHaveProperty('error');
    const nudges = [
      { at: now + 1000, role: 'person' },
      { at: now + 1001, role: 'person' },
      { at: now + DAY, role: 'family' },
      { at: now - 5000, role: 'family' },
      { at: now + 30 * DAY, role: 'family' },
    ];
    await call(send, keys.pass, `circle/${keys.id}/nudges`, post({ nudges }));
    expect(await tick()).toMatchObject({ sent: 0 });
    now += 2000;
    expect(await tick()).toMatchObject({ sent: 1 });
    expect(await tick()).toMatchObject({ sent: 0 });
    now += DAY;
    await tick();
    expect(told).toEqual(['person reminder', 'family missed', 'family missed']);
    const help = await call(send, keys.pass, `circle/${keys.id}/call`, post({}));
    expect(await help.json()).toEqual({ told: 1 });
    told.length = 0;
    now += 2 * DAY;
    await tick();
    await tick();
    expect(told).toEqual(['family quiet']);
    now += 800 * DAY;
    expect(await tick()).toMatchObject({ removed: 1 });
    expect(await store.circle(keys.id)).toBeNull();
  });

  test('without a push service nothing is promised', async () => {
    await syncOnce(memoryShelf(), keys, 'person', send);
    expect(await (await call(send, keys.pass, `circle/${keys.id}/call`, post({}))).json()).toEqual({
      told: 0,
    });
  });

  test('broken, unknown and far too large messages are refused', async () => {
    await syncOnce(memoryShelf(), keys, 'family', send);
    const at = `circle/${keys.id}`;
    expect(await status(`${at}/sync`, { method: 'POST', body: '{' })).toBe(400);
    expect(await status(`${at}/sync`, post({ since: -1 }))).toBe(400);
    expect(
      await status(`${at}/sync`, post({ since: { $gt: 0 }, events: [], role: 'family' })),
    ).toBe(400);
    expect(
      await status(`${at}/blob/voice-000001`, {
        method: 'PUT',
        body: randomBytes(60_000).length ? new Uint8Array(LIMITS.blob + 1) : null,
      }),
    ).toBe(413);
    expect(await status(`${at}/blob/voice-000009`)).toBe(404);
    expect(await status(`${at}/nothing`)).toBe(404);
    expect(await status('')).toBe(404);
    expect(
      await status(
        `${at}/device`,
        post({
          role: 'family',
          language: 'en',
          subscription: { endpoint: 'http://a.test', keys: { p256dh: '', auth: '' } },
        }),
      ),
    ).toBe(400);
  });

  test('a family cannot fill the server, and nobody can make families without end', async () => {
    await syncOnce(memoryShelf(), keys, 'family', send);
    const events = [await lockEvent(keys, note('x'))];
    const full = vi.spyOn(store, 'circle').mockImplementation(async (id) => ({
      id,
      pass: await hash(keys.pass),
      seq: LIMITS.events,
      bytes: 0,
      used: now,
      seen: 0,
      told: 0,
    }));
    expect(await status(`circle/${keys.id}/sync`, post({ since: 0, events, role: 'family' }))).toBe(
      507,
    );
    full.mockRestore();
    for (let i = 0; i < 10; i++) {
      const share = await makeShare(familyKey);
      await call(
        send,
        keys.pass,
        `circle/${keys.id}/share`,
        post({ id: share.id, pass: share.pass, box: share.box, days: 1 }),
      );
    }
    const more = await makeShare(familyKey);
    expect(
      await status(
        `circle/${keys.id}/share`,
        post({ id: more.id, pass: more.pass, box: more.box, days: 1 }),
      ),
    ).toBe(409);
    let last = 200;
    for (let i = 0; i < 21; i++)
      last = await status(
        'circle',
        post({ id: toBase64(randomBytes(16)), pass: toBase64(randomBytes(32)) }),
      );
    expect(last).toBe(429);
  });

  test('a fault inside does not tell anything outside', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(store, 'circle').mockRejectedValue(new Error('mongodb://user:word@host'));
    const answer = await send(`circle/${keys.id}/sync`, post({}));
    expect(answer.status).toBe(500);
    expect(await answer.text()).not.toContain('mongodb');
    expect(quiet.mock.calls.join()).not.toContain('user:word');
    quiet.mockRestore();
  });
});

test('both kinds of storage on the device behave the same', async () => {
  for (const shelf of [memoryShelf(), await deviceShelf('same')]) {
    await shelf.putEvents([note('a')], false);
    const { event } = (await shelf.events())[0]!;
    await shelf.markSent([event.id, 'unknown']);
    // The same event arriving again does not undo that.
    await shelf.putEvents([event], false);
    expect(await shelf.events()).toEqual([{ event, sent: true }]);
    await shelf.putBlob('b', randomBytes(3), false);
    expect(await shelf.unsentBlobs()).toEqual(['b']);
    await shelf.markBlobSent('b');
    await shelf.markBlobSent('unknown');
    expect(await shelf.unsentBlobs()).toEqual([]);
    expect(await shelf.blob('b')).toHaveLength(3);
    await shelf.set('role', 'person');
    expect(await shelf.get('role')).toBe('person');
    await shelf.clear();
    expect([await shelf.events(), await shelf.blob('b'), await shelf.get('role')]).toEqual([
      [],
      null,
      undefined,
    ]);
  }
});
