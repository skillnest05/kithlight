import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { hash } from '../core/keys.ts';
import type { Circle, Device, Share, Store } from './store.ts';

/** Everything the server can do. It only ever sees locked boxes, times and sizes. */
export const LIMITS = {
  box: 90_000,
  boxes: 100,
  blob: 600_000,
  circle: 12_000_000,
  events: 40_000,
  page: 200,
  shares: 10,
  nudges: 200,
};
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const QUIET = 2 * DAY;
const UNUSED = 730 * DAY;

export type Send = (
  device: Device,
  topic: 'reminder' | 'missed' | 'help' | 'quiet',
) => Promise<'sent' | 'gone' | 'failed'>;
export interface Tools {
  store: Store;
  send: Send | null;
  tickSecret: string | undefined;
  now?: () => number;
}

const key = z.string().regex(/^[\w-]{20,64}$/);
const boxes = z
  .array(
    z.object({
      id: z.string().regex(/^[\w-]{8,40}$/),
      room: z.enum(['care', 'home']),
      box: z
        .string()
        .regex(/^[\w-]+$/)
        .max(LIMITS.box),
    }),
  )
  .max(LIMITS.boxes);
const since = z.int().min(0);
const bodies = {
  create: z.object({ id: key, pass: key }),
  sync: z.object({ since, events: boxes, role: z.enum(['person', 'family']) }),
  share: z.object({ id: key, pass: key, box: z.string().max(400), days: z.int().min(1).max(90) }),
  read: z.object({ since, events: boxes }),
  device: z.object({
    role: z.enum(['person', 'family']),
    language: z.string().max(5),
    subscription: z.object({
      endpoint: z.url({ protocol: /^https$/ }).max(1000),
      keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
    }),
  }),
  nudges: z.object({
    nudges: z
      .array(z.object({ at: z.number(), role: z.enum(['person', 'family']) }))
      .max(LIMITS.nudges),
  }),
};

class Refusal extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const passOf = (request: Request) =>
  (request.headers.get('authorization') ?? '').replace(/^Bearer /, '');

const readBytes = async (request: Request, most: number): Promise<Uint8Array> => {
  if (Number(request.headers.get('content-length') ?? 0) > most)
    throw new Refusal(413, 'This is too large.');
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of request.body ?? []) {
    size += part.length;
    if (size > most) throw new Refusal(413, 'This is too large.');
    parts.push(part);
  }
  return Buffer.concat(parts);
};
const readBody = async <T>(request: Request, shape: z.ZodType<T>): Promise<T> => {
  const bytes = await readBytes(request, 3_000_000);
  let value: unknown;
  try {
    value = JSON.parse(Buffer.from(bytes).toString());
  } catch {
    throw new Refusal(400, 'This is not a complete message.');
  }
  const checked = shape.safeParse(value);
  if (!checked.success) throw new Refusal(400, 'This message does not have the right form.');
  return checked.data;
};

export const handle = async (
  request: Request,
  path: readonly string[],
  tools: Tools,
): Promise<Response> => {
  const { store } = tools;
  const now = tools.now?.() ?? Date.now();
  const limit = async (what: string, most: number) => {
    // The address is hashed with the hour, so it cannot be followed.
    const from = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
    const name = await hash(`${what} ${from} ${Math.floor(now / HOUR)} ${tools.tickSecret ?? ''}`);
    if ((await store.count(name, now + HOUR)) > most)
      throw new Refusal(429, 'Please try again in an hour.');
  };
  const member = async (id: string | undefined): Promise<Circle> => {
    const circle = id ? await store.circle(id) : null;
    // The same answer for a wrong pass and a circle that does not exist.
    if (!circle || !same(circle.pass, await hash(passOf(request))))
      throw new Refusal(403, 'This key does not fit.');
    return circle;
  };
  const tell = async (circle: string, role: Device['role'], topic: Parameters<Send>[1]) => {
    let sent = 0;
    if (!tools.send) return sent;
    for (const device of await store.devices(circle, role)) {
      const result = await tools.send(device, topic);
      if (result === 'gone') await store.removeDevice(device.endpoint);
      if (result === 'sent') sent++;
    }
    return sent;
  };
  const page = async (circle: Circle, from: number, room?: 'care') => {
    const events = await store.since(circle.id, from, LIMITS.page, room);
    const more = events.length === LIMITS.page;
    return {
      events,
      next: more ? events.at(-1)!.seq : Math.max(from, circle.seq, events.at(-1)?.seq ?? 0),
      more,
    };
  };
  const hasSpace = (circle: Circle, count: number) => {
    if (count > 0 && (circle.bytes > LIMITS.circle * 1.5 || circle.seq + count > LIMITS.events))
      throw new Refusal(507, 'This family has no space left.');
  };

  const [area, id, part, item] = path;
  const what = `${request.method} ${area}${part ? `/${part}` : ''}`;
  try {
    if (what === 'POST circle' && !id) {
      const { id: circle, pass } = await readBody(request, bodies.create);
      await limit('create', 20);
      const hashed = await hash(pass);
      const made = await store.create({
        id: circle,
        pass: hashed,
        seq: 0,
        bytes: 0,
        used: now,
        seen: 0,
        told: 0,
      });
      if (!made && !same((await store.circle(circle))?.pass ?? '', hashed))
        throw new Refusal(403, 'This key does not fit.');
      return json({ ok: true });
    }
    if (what === 'DELETE circle') {
      const circle = await member(id);
      await store.remove(circle.id);
      return json({ ok: true });
    }
    if (what === 'POST circle/sync') {
      const circle = await member(id);
      const { since: from, events, role } = await readBody(request, bodies.sync);
      hasSpace(circle, events.length);
      if (events.length > 0) await store.add(circle.id, events);
      if (now - circle.used > HOUR) await store.touch(circle.id, { used: now });
      if (role === 'person') await store.touch(circle.id, { seen: now });
      return json(await page((await store.circle(circle.id)) ?? circle, from));
    }
    if (area === 'circle' && part === 'blob' && /^[\w-]{8,40}$/.test(item ?? '')) {
      const circle = await member(id);
      if (request.method === 'PUT') {
        const data = await readBytes(request, LIMITS.blob);
        if (!(await store.putBlob(circle.id, item!, data, LIMITS.circle)))
          throw new Refusal(507, 'This family has no space left.');
        return json({ ok: true });
      }
      const data = request.method === 'GET' ? await store.blob(circle.id, item!) : null;
      if (!data) throw new Refusal(404, 'This is not here.');
      return new Response(new Uint8Array(data), {
        headers: {
          'Content-Type': 'application/octet-stream',
          'Cache-Control': 'private, no-store',
        },
      });
    }
    if (what === 'GET circle/share') {
      const circle = await member(id);
      const open = (await store.shares(circle.id)).filter((share) => share.until > now);
      return json({ shares: open.map(({ id: name, until }) => ({ id: name, until })) });
    }
    if (what === 'POST circle/share') {
      const circle = await member(id);
      const { days, pass, ...share } = await readBody(request, bodies.share);
      if ((await store.shares(circle.id)).filter((s) => s.until > now).length >= LIMITS.shares)
        throw new Refusal(409, 'End another code first.');
      const until = now + days * DAY;
      await store.putShare({ ...share, pass: await hash(pass), circle: circle.id, until });
      return json({ until });
    }
    if (what === 'DELETE circle/share' && item) {
      await store.removeShare((await member(id)).id, item);
      return json({ ok: true });
    }
    if (what === 'POST circle/device') {
      const circle = await member(id);
      const device = await readBody(request, bodies.device);
      await store.putDevice({
        circle: circle.id,
        endpoint: device.subscription.endpoint,
        ...device,
      });
      return json({ ok: true });
    }
    if (what === 'POST circle/nudges') {
      const circle = await member(id);
      const { nudges } = await readBody(request, bodies.nudges);
      await store.setNudges(
        circle.id,
        nudges.filter((nudge) => nudge.at > now && nudge.at < now + 8 * DAY),
      );
      return json({ ok: true });
    }
    if (what === 'POST circle/call') {
      const circle = await member(id);
      return json({ told: await tell(circle.id, 'family', 'help') });
    }
    if (what === 'POST share' && id) {
      await limit('share', 240);
      const share: Share | null = await store.share(id);
      if (!share || share.until <= now || !same(share.pass, await hash(passOf(request))))
        throw new Refusal(403, 'This code is not valid any more.');
      const circle = await store.circle(share.circle);
      if (!circle) throw new Refusal(403, 'This code is not valid any more.');
      const { since: from, events } = await readBody(request, bodies.read);
      // A health worker adds to the care room only, and every addition carries the mark of the code.
      if (events.some((event) => event.room !== 'care'))
        throw new Refusal(403, 'This code only opens games and reminders.');
      hasSpace(circle, events.length);
      if (events.length > 0) await store.add(circle.id, events, share.id);
      const fresh = (await store.circle(circle.id)) ?? circle;
      return json({ ...(await page(fresh, from, 'care')), box: share.box, until: share.until });
    }
    if (what === 'GET tick') {
      if (!tools.tickSecret || !same(tools.tickSecret, passOf(request)))
        throw new Refusal(403, 'This key does not fit.');
      let sent = 0;
      const told = new Set<string>();
      for (const { circle, role } of await store.takeNudges(now)) {
        // Several reminders at one time are one message.
        if (told.has(`${circle} ${role}`)) continue;
        told.add(`${circle} ${role}`);
        sent += await tell(circle, role, role === 'person' ? 'reminder' : 'missed');
      }
      for (const circle of await store.silent(now - QUIET)) {
        sent += await tell(circle.id, 'family', 'quiet');
        await store.touch(circle.id, { told: now });
      }
      return json({ sent, removed: await store.removeUnused(now - UNUSED) });
    }
    throw new Refusal(404, 'This is not here.');
  } catch (error) {
    if (error instanceof Refusal) return json({ error: error.message }, error.status);
    console.error('The server could not answer:', error instanceof Error ? error.name : 'unknown');
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
};
