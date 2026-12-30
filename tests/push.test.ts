import { beforeEach, expect, test, vi } from 'vitest';
import type { Device } from '../src/server/store.ts';

const sendNotification = vi.hoisted(() => vi.fn());
vi.mock('web-push', () => ({ sendNotification }));
const { isPushService, pushSender } = await import('../src/server/push.ts');

const device = (endpoint: string) =>
  ({ endpoint, language: 'hi', subscription: { endpoint } }) as unknown as Device;
const phone = device('https://fcm.googleapis.com/fcm/send/abc');
beforeEach(() => sendNotification.mockReset());

test('only the known services for messages are ever called', async () => {
  for (const good of [
    'https://fcm.googleapis.com/x',
    'https://updates.push.services.mozilla.com/x',
    'https://web.push.apple.com/x',
    'https://db5p.notify.windows.com/x',
  ])
    expect(isPushService(good)).toBe(true);
  for (const bad of [
    'http://fcm.googleapis.com/x',
    'https://googleapis.com.evil.example/x',
    'https://evilgoogleapis.com/x',
    'https://localhost/x',
    'https://169.254.169.254/x',
    'nothing',
  ])
    expect(isPushService(bad)).toBe(false);
  const send = pushSender('a', 'b')!;
  expect(await send(device('https://evil.example/x'), 'help')).toBe('gone');
  expect(sendNotification).not.toHaveBeenCalled();
});

test('a message holds no name and no medicine, only a fixed text in the language of the phone', async () => {
  sendNotification.mockResolvedValue({});
  expect(await pushSender('a', 'b')!(phone, 'reminder')).toBe('sent');
  const [, text, options] = sendNotification.mock.calls[0]!;
  const message = JSON.parse(text as string) as Record<string, string>;
  expect(Object.keys(message).sort()).toEqual(['body', 'title', 'topic']);
  expect(message.body).toMatch(/[\u0900-\u097f]/);
  expect(options).toMatchObject({ TTL: 1800, urgency: 'high' });
});

test('a phone that turned messages off is forgotten, and a failure is not', async () => {
  const send = pushSender('a', 'b')!;
  sendNotification.mockRejectedValueOnce({ statusCode: 410 });
  expect(await send(phone, 'help')).toBe('gone');
  sendNotification.mockRejectedValueOnce({ statusCode: 500 });
  expect(await send(phone, 'help')).toBe('failed');
  expect(pushSender()).toBeNull();
});
