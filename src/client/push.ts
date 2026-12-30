import { fromBase64 } from '../core/bytes.ts';
import type { Circle } from './circle.ts';
import { post } from './sync.ts';

export const canPush = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** Lets the server wake this device. It only ever says that there is something to look at. */
export const turnOnPush = async (circle: Circle, language: string): Promise<boolean> => {
  if (!canPush()) return false;
  const answer = await fetch('/api/push-key');
  if (!answer.ok) return false;
  const { key } = (await answer.json()) as { key: string };
  if ((await Notification.requestPermission()) !== 'granted') return false;
  const worker = await navigator.serviceWorker.ready;
  const subscription = await worker.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: fromBase64(key),
  });
  const { endpoint, keys } = subscription.toJSON();
  await circle.ask(
    '/device',
    post({ role: circle.role, language, subscription: { endpoint, keys } }),
  );
  return true;
};
export const hasPush = async (): Promise<boolean> => {
  if (!canPush() || Notification.permission !== 'granted') return false;
  const worker = await navigator.serviceWorker.getRegistration();
  return !!(await worker?.pushManager.getSubscription());
};
