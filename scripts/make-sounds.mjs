// Makes the sounds of the game "What makes this sound?" and two soft signals, from nothing but numbers.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const RATE = 24_000;
let seed = 5;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const make = (seconds, at) =>
  Float32Array.from({ length: seconds * RATE }, (_, i) => at(i / RATE, i));
const hits = (times, sound) => (t) =>
  times.reduce((sum, start) => (t >= start ? sum + sound(t - start) : sum), 0);
const tone = (hz, t) => Math.sin(2 * Math.PI * hz * t);
/** Noise that only lets a band through. */
const band = (hz, width) => {
  let low = 0;
  let mid = 0;
  const f = 2 * Math.sin((Math.PI * hz) / RATE);
  return (x) => {
    low += f * mid;
    const high = x - low - width * mid;
    mid += f * high;
    return mid;
  };
};
const metal = (base, parts, fade) => (t) =>
  parts.reduce(
    (s, [ratio, loud], i) => s + loud * tone(base * ratio, t) * Math.exp(-t * fade * (1 + i * 0.6)),
    0,
  );
const temple = metal(
  520,
  [
    [1, 1],
    [2.01, 0.6],
    [2.74, 0.5],
    [3.76, 0.35],
    [5.4, 0.25],
  ],
  1.6,
);
const drumLow = (t) =>
  tone(78 + 50 * Math.exp(-t * 30), t) * Math.exp(-t * 9) * 1.4 + noise() * Math.exp(-t * 90) * 0.4;
const drumHigh = (t) =>
  tone(260 + 60 * Math.exp(-t * 40), t) * Math.exp(-t * 18) + noise() * Math.exp(-t * 70) * 0.5;
const tick = (hz) => {
  const b = band(hz, 0.12);
  return (t) => b(t < 0.004 ? noise() * 3 : 0);
};
const rainA = band(2600, 0.9),
  rainB = band(900, 0.9);
const sweep = band(3200, 0.8);
const rain = make(4, (t) => {
  const drops = Math.abs(noise()) > 0.9985 ? noise() * 3 : 0;
  return (
    (rainA(noise() + drops * 4) * 0.4 + rainB(noise()) * 0.2) * Math.min(1, t * 2, (4 - t) * 2)
  );
});
const [tickA, tickB] = [tick(2400), tick(1700)];
const drop = (t) => tone(700 + 900 * t * 6, t) * Math.exp(-t * 28);
const sounds = {
  bell: make(3.2, hits([0, 1.1], temple)),
  drum: make(
    3,
    (t) =>
      hits([0, 0.75, 1.5, 1.88, 2.25], drumLow)(t) +
      hits([0.38, 0.56, 1.13, 1.31, 2.06, 2.44], drumHigh)(t) * 0.8,
  ),
  clock: make(4, (t) => {
    const s = t % 1;
    return (s < 0.5 ? tickA(s) : tickB(s - 0.5)) * 2;
  }),
  phone: make(3.4, (t) => {
    const on = t % 1.7;
    return on < 1
      ? (tone(1200, t) + tone(1500, t)) *
          (Math.floor(t * 22) % 2 ? 1 : 0.35) *
          Math.min(1, on * 40, (1 - on) * 40)
      : 0;
  }),
  bicycle: make(
    2.2,
    hits(
      [0, 0.13, 0.26, 0.39, 1, 1.13, 1.26, 1.39],
      metal(
        2100,
        [
          [1, 1],
          [1.51, 0.6],
          [2.33, 0.4],
        ],
        7,
      ),
    ),
  ),
  tap: make(3.4, hits([0.1, 0.8, 1.5, 2.2, 2.9], drop)),
  broom: make(3.2, (t) => {
    const s = t % 0.8;
    return sweep(noise()) * Math.sin(Math.PI * Math.min(1, s / 0.55)) ** 2 * (s < 0.55 ? 1 : 0);
  }),
  umbrella: rain,
  chime: make(
    0.9,
    hits([0, 0.12], (t) => (tone(659, t) + 0.5 * tone(988, t)) * Math.exp(-t * 6)),
  ),
  gentle: make(
    1.6,
    hits(
      [0, 0.35],
      (t) => (tone(392, t) + 0.4 * tone(784, t)) * Math.exp(-t * 3.4) * Math.min(1, t * 60),
    ),
  ),
};
mkdirSync('public/sound', { recursive: true });
for (const [name, wave] of Object.entries(sounds)) {
  const top = wave.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
  const fade = RATE * 0.05;
  const loud = name === 'chime' || name === 'gentle' ? 0.35 : 0.7;
  const out = wave.map((v, i) => (v / top) * loud * Math.min(1, i / 60, (wave.length - i) / fade));
  const { status, stderr } = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'f32le',
      '-ar',
      String(RATE),
      '-ac',
      '1',
      '-i',
      '-',
      '-b:a',
      '56k',
      '-map_metadata',
      '-1',
      `public/sound/${name}.mp3`,
    ],
    { input: Buffer.from(out.buffer) },
  );
  if (status) throw new Error(String(stderr));
}
