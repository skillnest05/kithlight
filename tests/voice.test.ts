import { expect, test } from 'vitest';
import { random } from '../src/core/random.ts';
import { findSpeech, RATE, shapeOf, takeOf, WIDTH } from '../src/core/voice/features.ts';
import { isSound, packSound, resample, tidy, unpackSound } from '../src/core/voice/pack.ts';
import { distance, hear, learnWords, packTake, unpackTake } from '../src/core/voice/listen.ts';

/** A made-up "word": a few tones that glide, with some noise, as different voices would say it. */
const word = (tones: number[][], seed: number, speed = 1, loud = 0.3): Float32Array => {
  const next = random(seed);
  const length = Math.round(RATE * 0.16 * speed);
  const quiet = RATE * 0.25;
  const out = Float32Array.from(
    { length: quiet * 2 + length * tones.length },
    () => (next() - 0.5) * 0.004,
  );
  const shift = 0.97 + next() * 0.06;
  tones.forEach((set, part) => {
    for (let i = 0; i < length; i++) {
      let sum = 0;
      for (const hz of set)
        sum += Math.sin((2 * Math.PI * hz * shift * i) / RATE) + 0.4 * (next() - 0.5);
      out[quiet + part * length + i]! += (loud * sum) / set.length;
    }
  });
  return out;
};
const YES = [
  [300, 2300],
  [500, 1800],
  [4000, 5200],
];
const NO = [
  [250, 1200],
  [450, 900],
  [350, 700],
];
const STOP = [
  [4500, 5600],
  [600, 1000],
  [700, 1100],
  [200, 300],
];

const say = (tones: number[][], seed: number, speed?: number, loud?: number) =>
  shapeOf(word(tones, seed, speed, loud))!;
const teach = (tones: number[][], seed: number) => takeOf(word(tones, seed))!;
const ears = learnWords([
  ['yes', [1, 2, 3].map((s) => teach(YES, s))],
  ['no', [4, 5, 6].map((s) => teach(NO, s))],
  ['stop', [7, 8, 9].map((s) => teach(STOP, s))],
]);

test('silence and clicks are not speech', () => {
  expect(shapeOf(new Float32Array(RATE))).toBeNull();
  expect(shapeOf(new Float32Array(100))).toBeNull();
  const click = new Float32Array(RATE);
  click.fill(0.8, 8000, 8100);
  expect(shapeOf(click)).toBeNull();
  expect(findSpeech([])).toBeNull();
});

test('words are known again, spoken slower, faster, louder or more quietly', () => {
  for (const [tones, name] of [
    [YES, 'yes'],
    [NO, 'no'],
    [STOP, 'stop'],
  ] as const)
    for (const [seed, speed, loud] of [
      [20, 1, 0.3],
      [21, 1.25, 0.3],
      [22, 0.85, 0.3],
      [23, 1, 0.08],
    ] as const)
      expect(hear(ears, say(tones, seed, speed, loud)).word).toBe(name);
});

test('another word is not taken for a known one', () => {
  expect(
    hear(
      ears,
      say(
        [
          [900, 3000],
          [2500, 3300],
          [1500, 2600],
          [3000, 3500],
        ],
        30,
      ),
    ).word,
  ).toBeNull();
  expect(hear(ears, say(YES, 31), ['no', 'stop']).word).not.toBe('yes');
  expect(hear(learnWords<string>([]), say(YES, 31))).toEqual({ word: null, sure: 0 });
});

test('one recording is enough to begin with', () => {
  const small = learnWords([
    ['yes', [teach(YES, 1)]],
    ['no', [teach(NO, 2)]],
    ['stop', []],
  ]);
  expect(small.words).toHaveLength(2);
  expect(hear(small, say(YES, 40)).word).toBe('yes');
});

test('a packed recording is nearly the same recording', () => {
  const take = teach(YES, 50);
  const again = unpackTake(packTake(take));
  expect(again.clean).toHaveLength(take.clean.length);
  expect(again.clean[0]).toHaveLength(WIDTH);
  expect(distance(take.clean, again.clean)).toBeLessThan(0.1);
  expect(distance(take.noisy, again.noisy)).toBeLessThan(0.1);
  expect(distance(take.clean, [])).toBe(Infinity);
  expect(distance(take.clean, take.clean.slice(0, 5))).toBe(Infinity);
});

test('a packed voice sounds nearly the same and is four times smaller', () => {
  const sound = word(YES, 60);
  const packed = packSound(sound);
  expect(isSound(packed)).toBe(true);
  expect(packed.length).toBe(1 + Math.ceil(sound.length / 2));
  const again = unpackSound(packed);
  let noise = 0;
  let power = 0;
  sound.forEach((value, i) => {
    noise += (value - again[i]!) ** 2;
    power += value ** 2;
  });
  expect(10 * Math.log10(power / noise)).toBeGreaterThan(14);
});

test('recordings of any speed become 16,000 samples a second, without false tones', () => {
  const tone = (hz: number, rate: number) =>
    Float32Array.from({ length: rate }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate));
  const level = (s: Float32Array) =>
    Math.sqrt(s.slice(500, -500).reduce((a, v) => a + v * v, 0) / (s.length - 1000));
  for (const rate of [16_000, 44_100, 48_000]) {
    const out = resample(tone(1000, rate), rate);
    expect(out.length).toBe(RATE);
    expect(level(out)).toBeCloseTo(Math.SQRT1_2, 1);
  }
  expect(level(resample(tone(11_000, 48_000), 48_000))).toBeLessThan(0.02);
});

test('silence around a voice is cut, and a quiet voice gets louder', () => {
  const quiet = new Float32Array(RATE * 3);
  quiet.set(word(YES, 61, 1, 0.03), RATE);
  const out = tidy(quiet)!;
  expect(out.length).toBeLessThan(RATE * 1.6);
  expect(Math.max(...out)).toBeGreaterThan(0.1);
  expect(tidy(new Float32Array(RATE))).toBeNull();
});
