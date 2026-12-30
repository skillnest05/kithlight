import { random } from '../random.ts';

/** Turns a short recording into the shape of its sound: 24 numbers for every hundredth of a second. */
export const RATE = 16_000;
const FRAME = 400;
const HOP = 160;
const SIZE = 512;
const FILTERS = 26;
const CEPS = 12;
// How noise is taken away. Set with recordings of other speakers than those of the published test.
const HUM = 3;
const FLOOR = 0.1;
const DEEP = 2e-3;
export const WIDTH = CEPS * 2;
export type Shape = Float32Array[];

const windowed = Float32Array.from(
  { length: FRAME },
  (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (FRAME - 1)),
);

const turnRe = Float64Array.from({ length: SIZE / 2 }, (_, i) =>
  Math.cos((-2 * Math.PI * i) / SIZE),
);
const turnIm = Float64Array.from({ length: SIZE / 2 }, (_, i) =>
  Math.sin((-2 * Math.PI * i) / SIZE),
);

const power = (re: Float64Array, im: Float64Array): void => {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const jump = SIZE / len;
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < half; k++) {
        const c = turnRe[k * jump]!;
        const s = turnIm[k * jump]!;
        const a = i + k;
        const b = a + half;
        const x = re[b]! * c - im[b]! * s;
        const y = re[b]! * s + im[b]! * c;
        re[b] = re[a]! - x;
        im[b] = im[a]! - y;
        re[a]! += x;
        im[a]! += y;
      }
  }
};

const mel = (hz: number) => 2595 * Math.log10(1 + hz / 700);
const hertz = (m: number) => 700 * (10 ** (m / 2595) - 1);
const filters = (() => {
  const low = mel(120);
  const high = mel(6500);
  const edge = Array.from(
    { length: FILTERS + 2 },
    (_, i) => (hertz(low + ((high - low) * i) / (FILTERS + 1)) * SIZE) / RATE,
  );
  return Array.from({ length: FILTERS }, (_, f) => {
    const weights: [number, number][] = [];
    for (let bin = Math.ceil(edge[f]!); bin < edge[f + 2]!; bin++) {
      const up = (bin - edge[f]!) / (edge[f + 1]! - edge[f]!);
      const down = (edge[f + 2]! - bin) / (edge[f + 2]! - edge[f + 1]!);
      weights.push([bin, Math.min(up, down)]);
    }
    return weights;
  });
})();
const cosines = Array.from({ length: CEPS }, (_, c) =>
  Array.from({ length: FILTERS }, (_, f) => Math.cos((Math.PI * (c + 1) * (f + 0.5)) / FILTERS)),
);

/** Where in the recording somebody speaks, in frames, or null for silence. */
export const findSpeech = (levels: readonly number[]): [number, number] | null => {
  if (levels.length < 12) return null;
  const sorted = [...levels].sort((a, b) => a - b);
  const quiet = sorted[Math.floor(sorted.length * 0.1)]!;
  const loud = sorted[Math.floor(sorted.length * 0.97)]!;
  if (loud - quiet < 1.4) return null;
  const limit = quiet + Math.max(0.9, (loud - quiet) * 0.32);
  // Runs of loud frames. Short clicks do not count, and small gaps inside a word do not end it.
  const runs: [number, number][] = [];
  levels.forEach((level, i) => {
    if (level < limit) return;
    const last = runs.at(-1);
    if (last && i - last[1] <= 18) last[1] = i;
    else runs.push([i, i]);
  });
  const best = runs.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
  if (!best || best[1] - best[0] < 9) return null;
  return [Math.max(0, best[0] - 4), Math.min(levels.length - 1, best[1] + 4)];
};

/** The shape of the word in a recording of 16,000 samples a second, or null if nobody spoke. */
export const shapeOf = (sound: Float32Array): Shape | null => {
  const bands: number[][] = [];
  const levels: number[] = [];
  const re = new Float64Array(SIZE);
  const im = new Float64Array(SIZE);
  for (let start = 0; start + FRAME <= sound.length; start += HOP) {
    re.fill(0);
    im.fill(0);
    let energy = 0;
    for (let i = 0; i < FRAME; i++) {
      const now = sound[start + i]!;
      energy += now * now;
      re[i] = (now - 0.97 * (sound[start + i - 1] ?? 0)) * windowed[i]!;
    }
    levels.push(Math.log(energy / FRAME + 1e-8));
    power(re, im);
    bands.push(
      filters.map((weights) => {
        let sum = 0;
        for (const [bin, weight] of weights) sum += weight * (re[bin]! ** 2 + im[bin]! ** 2);
        return sum;
      }),
    );
  }
  const speech = findSpeech(levels);
  if (!speech) return null;
  // What sounds all the time, such as a fan, is taken away from every band.
  const hum = filters.map((_, f) => {
    const sorted = bands.map((row) => row[f]!).sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * 0.15)]!;
  });
  let top = 0;
  for (const row of bands) for (const value of row) top = Math.max(top, value);
  const rows = bands.map((row) => {
    const clean = row.map((value, f) =>
      Math.log(Math.max(value - HUM * hum[f]!, 0) + FLOOR * hum[f]! + top * DEEP + 1e-9),
    );
    return Float32Array.from(cosines, (line) => line.reduce((s, c, f) => s + c * clean[f]!, 0));
  });
  const word = rows.slice(speech[0], speech[1] + 1);
  // The same voice on another microphone has another average. Taking it away leaves the word.
  const mean = new Float32Array(CEPS);
  const size = new Float32Array(CEPS);
  for (const row of word) row.forEach((value, c) => (mean[c]! += value / word.length));
  for (const row of word)
    row.forEach((value, c) => (size[c]! += (value - mean[c]!) ** 2 / word.length));
  const clean = word.map((row) =>
    row.map((value, c) => (value - mean[c]!) / Math.sqrt(size[c]! + 1e-3)),
  );
  return clean.map((row, t) => {
    const out = new Float32Array(WIDTH);
    const before = clean[Math.max(0, t - 2)]!;
    const after = clean[Math.min(clean.length - 1, t + 2)]!;
    row.forEach((value, c) => {
      out[c] = value;
      out[CEPS + c] = (after[c]! - before[c]!) * 0.6;
    });
    return out;
  });
};

/** One recording that teaches a word: as it was, and as it would sound with a fan in the room. */
export interface Take {
  clean: Shape;
  noisy: Shape;
}

export const addNoise = (sound: Float32Array, ratio: number, seed: number): Float32Array => {
  const next = random(seed);
  const power = Math.sqrt(sound.reduce((sum, v) => sum + v * v, 0) / sound.length);
  let low = 0;
  return sound.map((v) => {
    low = 0.7 * low + (next() - 0.5) * power * ratio * 2.4;
    return v + low;
  });
};

export const takeOf = (sound: Float32Array): Take | null => {
  const clean = shapeOf(sound);
  return clean && { clean, noisy: shapeOf(addNoise(sound, 0.2, 7)) ?? clean };
};
