import { sendNotification, type PushSubscription } from 'web-push';
import { pushText } from '../text/push.ts';
import type { Send } from './handle.ts';

/** Only addresses of the known push services, so that nobody can make the server call other places. */
const SERVICES =
  /(^|\.)(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
export const isPushService = (endpoint: string): boolean => {
  const url = URL.parse(endpoint);
  return url?.protocol === 'https:' && SERVICES.test(url.hostname);
};

/** Null when no keys are set. Then everything works, only without messages to closed devices. */
export const pushSender = (
  publicKey?: string,
  privateKey?: string,
  site = 'https://example.com',
): Send | null => {
  if (!publicKey || !privateKey) return null;
  return async (device, topic) => {
    if (!isPushService(device.endpoint)) return 'gone';
    const message = JSON.stringify({
      title: 'Kithlight',
      body: pushText(topic, device.language),
      topic,
    });
    try {
      await sendNotification(device.subscription as PushSubscription, message, {
        vapidDetails: { subject: site, publicKey, privateKey },
        TTL: topic === 'reminder' ? 1800 : 86_400,
        urgency: topic === 'quiet' ? 'normal' : 'high',
        timeout: 8000,
      });
      return 'sent';
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      return status === 404 || status === 410 ? 'gone' : 'failed';
    }
  };
};
