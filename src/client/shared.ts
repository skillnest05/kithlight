import { makeEvent, type DataOf } from '../core/events.ts';
import { openShare, readShareCode } from '../core/keys.ts';
import { Circle } from './circle.ts';
import { deviceShelf } from './store.ts';
import { call, lockEvent, openEvents, post, SyncError, webSend } from './sync.ts';

/** A family as the health worker sees it: games, reminders and notes, without photos or voices. */
export interface SharedPerson {
  code: string;
  circle: Circle;
  until: number;
  /** False when this is what was saved last time. */
  fresh: boolean;
  note: (data: DataOf<'note'>) => Promise<void>;
}
const LIST = 'kithlight-shares';
const readList = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(LIST) ?? '[]') as string[];
  } catch {
    return [];
  }
};
const writeList = (codes: string[]) => localStorage.setItem(LIST, JSON.stringify(codes));
export const savedCodes = readList;

type Page = {
  events: Parameters<typeof openEvents>[1];
  next: number;
  more: boolean;
  box: string;
  until: number;
};

/** Null when the code does not fit or has ended. Then nothing of it stays on this device. */
export const openPerson = async (code: string): Promise<SharedPerson | null> => {
  const share = await readShareCode(code);
  if (!share) return null;
  const shelf = await deviceShelf(`kithlight-share-${share.id}`);
  const ask = async (events: unknown[]) =>
    (await (
      await call(
        webSend,
        share.pass,
        `share/${share.id}`,
        post({ since: (await shelf.get<number>('since')) ?? 0, events }),
      )
    ).json()) as Page;
  const saved = async () => (await shelf.events()).map(({ event }) => event);
  let fresh = true;
  try {
    for (let more = true; more;) {
      const page = await ask([]);
      await shelf.set('box', page.box);
      await shelf.set('until', page.until);
      const care = await openShare(code, page.box);
      await shelf.putEvents(await openEvents({ care, home: null }, page.events), true);
      await shelf.set('since', page.next);
      more = page.more;
    }
  } catch (error) {
    if (error instanceof SyncError && error.problem === 'refused') {
      await forgetPerson(code);
      return null;
    }
    fresh = false;
  }
  const until = (await shelf.get<number>('until')) ?? 0;
  if (until <= Date.now()) {
    if (until > 0) await forgetPerson(code);
    if (!fresh && until === 0) throw new SyncError('offline');
    return null;
  }
  if (!readList().includes(code)) writeList([...readList(), code]);
  const circle = new Circle(shelf, await saved(), 'family', null);
  return {
    code,
    circle,
    until,
    fresh,
    note: async (data) => {
      const care = await openShare(code, (await shelf.get<string>('box'))!);
      await ask([await lockEvent({ care, home: null }, makeEvent('note', data))]);
      // The circle keeps its own copy, marked as sent, because it has no key to send with.
      await circle.add('note', data);
    },
  };
};

export const forgetPerson = async (code: string): Promise<void> => {
  writeList(readList().filter((other) => other !== code));
  const share = await readShareCode(code);
  if (share) await (await deviceShelf(`kithlight-share-${share.id}`)).clear();
};
