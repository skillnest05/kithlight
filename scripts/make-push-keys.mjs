// Makes the two keys for messages on phones and writes them into .env.local without showing them.
import { appendFile, readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { generateVAPIDKeys } from 'web-push';

const old = await readFile('.env.local', 'utf8').catch(() => '');
const { publicKey, privateKey } = generateVAPIDKeys();
const wanted = {
  VAPID_PUBLIC_KEY: publicKey,
  VAPID_PRIVATE_KEY: privateKey,
  CRON_SECRET: randomBytes(24).toString('base64url'),
};
const missing = Object.entries(wanted).filter(([name]) => !new RegExp(`^${name}=.`, 'm').test(old));
if (missing.length === 3 || missing.every(([name]) => name === 'CRON_SECRET')) {
  await appendFile(
    '.env.local',
    `${old && !old.endsWith('\n') ? '\n' : ''}${missing.map(([name, value]) => `${name}=${value}\n`).join('')}`,
  );
  console.log(
    missing.length > 0
      ? `Written into .env.local: ${missing.map(([name]) => name).join(', ')}`
      : 'All keys are already there. Nothing was changed.',
  );
} else {
  console.log(
    'Some keys are already there, so nothing was changed. The two VAPID keys belong together: remove both to make new ones.',
  );
}
