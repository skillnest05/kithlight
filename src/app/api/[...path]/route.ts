import { MongoClient } from 'mongodb';
import { mongoStore } from '../../../server/db.ts';
import { handle } from '../../../server/handle.ts';
import { pushSender } from '../../../server/push.ts';
import { memoryStore, type Store } from '../../../server/store.ts';
import { SITE } from '../../../components/site/meta.ts';

export const runtime = 'nodejs';
const { MONGODB_URI, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET, TRY_WITHOUT_DATABASE } =
  process.env;

// One connection for all calls that this server answers.
const shared = globalThis as { kithlightStore?: Promise<Store> | undefined };
const openStore = (): Promise<Store> | null => {
  if (!MONGODB_URI && process.env.NODE_ENV === 'production' && TRY_WITHOUT_DATABASE !== 'yes')
    return null;
  shared.kithlightStore ??= (
    MONGODB_URI
      ? mongoStore(new MongoClient(MONGODB_URI, { maxPoolSize: 5, serverSelectionTimeoutMS: 6000 }))
      : Promise.resolve(memoryStore())
  ).catch((error: unknown) => {
    // The next call tries again.
    shared.kithlightStore = undefined;
    throw error;
  });
  return shared.kithlightStore;
};
const send = pushSender(VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SITE);
const failed = () =>
  Response.json({ error: 'The storage does not answer. Please try again later.' }, { status: 503 });

const answer = async (
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> => {
  const { path } = await params;
  if (path.join('/') === 'push-key')
    return VAPID_PUBLIC_KEY && send
      ? Response.json({ key: VAPID_PUBLIC_KEY })
      : Response.json({ error: 'Messages are not set up.' }, { status: 404 });
  const opening = openStore();
  if (!opening) return failed();
  const store = await opening.catch(() => null);
  if (!store) return failed();
  return handle(request, path, { store, send, tickSecret: CRON_SECRET });
};
export { answer as GET, answer as POST, answer as PUT, answer as DELETE };
