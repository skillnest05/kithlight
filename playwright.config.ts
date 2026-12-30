import { defineConfig, devices } from '@playwright/test';
import { makeVoice } from './e2e/voice.ts';

const PORT = 3232;
const slow = !!process.env.CI;
const chrome = {
  channel: 'chrome',
  baseURL: `http://localhost:${PORT}`,
  locale: 'en-IN',
  permissions: ['microphone'],
  // A microphone that hears an artificial voice, so that recording is tested without a person.
  launchOptions: {
    args: [
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${makeVoice()}`,
      '--use-fake-ui-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  },
};

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: slow ? 2 : 5,
  timeout: slow ? 180_000 : 90_000,
  expect: { timeout: slow ? 30_000 : 12_000 },
  forbidOnly: slow,
  reporter: slow ? [['list'], ['github']] : 'list',
  use: { actionTimeout: 15_000, trace: 'retain-on-failure' },
  projects: [
    { name: 'computer', use: { ...devices['Desktop Chrome'], ...chrome } },
    { name: 'phone', use: { ...devices['Pixel 7'], ...chrome } },
  ],
  // Tests the real build, so run `npm run build` first. This server keeps families only in memory.
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/privacy`,
    env: { MONGODB_URI: '', TRY_WITHOUT_DATABASE: 'yes', VAPID_PUBLIC_KEY: '', CRON_SECRET: '' },
  },
});
