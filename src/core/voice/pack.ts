import { RATE } from './features.ts';

/**
 * Small recordings that play in every browser. Phones record in formats that other phones
 * cannot always play, so voices are kept in one plain format: 16,000 samples a second, four
 * bits for each (IMA ADPCM), which is 8 KB for a second of speech.
 */
const STEP = Int32Array.from({ length: 89 }, (_, i) => (i === 0 ? 7 : Math.round(7 * 1.1 ** i)));
const MOVE = [-1, -1, -1, -1, 2, 4, 6, 8];
const MARK = 0x4b;

const walk = () => {
  let value = 0;
  let index = 0;
  return {
    step: () => STEP[index]!,
    value: () => value,
    take: (code: number): number => {
      const step = STEP[index]!;
      const size = (((code & 7) * 2 + 1) * step) >> 3;
      value = Math.max(-32768, Math.min(32767, value + (code & 8 ? -size : size)));
      index = Math.max(0, Math.min(88, index + MOVE[code & 7]!));
      return value;
    },
  };
};

export const packSound = (sound: Float32Array): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(1 + Math.ceil(sound.length / 2));
  out[0] = MARK;
  const state = walk();
  for (let i = 0; i < sound.length; i++) {
    const wanted = Math.max(-1, Math.min(1, sound[i]!)) * 32767;
    const gap = wanted - state.value();
    const code = Math.min(7, Math.floor((Math.abs(gap) * 4) / state.step())) | (gap < 0 ? 8 : 0);
    state.take(code);
    out[1 + (i >> 1)]! |= i % 2 === 0 ? code : code << 4;
  }
  return out;
};

export const isSound = (bytes: Uint8Array): boolean => bytes[0] === MARK;

export const unpackSound = (bytes: Uint8Array): Float32Array<ArrayBuffer> => {
  const out = new Float32Array((bytes.length - 1) * 2);
  const state = walk();
  for (let i = 0; i < out.length; i++) {
    const both = bytes[1 + (i >> 1)]!;
    out[i] = state.take(i % 2 === 0 ? both & 15 : both >> 4) / 32768;
  }
  return out;
};

/** Brings any recording to 16,000 samples a second, without the high tones that would fold back. */
export const resample = (sound: Float32Array, rate: number): Float32Array<ArrayBuffer> => {
  if (rate === RATE) return new Float32Array(sound);
  const ratio = rate / RATE;
  const cut = Math.min(1, 1 / ratio) * 0.94;
  const half = Math.ceil(12 * Math.max(1, ratio));
  const out = new Float32Array(Math.floor(sound.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const at = i * ratio;
    let sum = 0;
    let weight = 0;
    for (let k = Math.ceil(at - half); k <= at + half; k++) {
      const x = (at - k) * cut;
      const w =
        (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) *
        (0.5 + 0.5 * Math.cos((Math.PI * (at - k)) / (half + 1)));
      weight += w;
      sum += w * (sound[k] ?? 0);
    }
    out[i] = sum / weight;
  }
  return out;
};

/** Cuts the silence before and after, and makes quiet voices as loud as the others. */
export const tidy = (sound: Float32Array): Float32Array<ArrayBuffer> | null => {
  const size = RATE / 50;
  const levels = Array.from({ length: Math.floor(sound.length / size) }, (_, i) => {
    let sum = 0;
    for (let k = i * size; k < (i + 1) * size; k++) sum += sound[k]! ** 2;
    return Math.sqrt(sum / size);
  });
  const top = Math.max(0, ...levels);
  if (top < 0.004) return null;
  const quiet = [...levels].sort((a, b) => a - b)[Math.floor(levels.length * 0.1)]!;
  const limit = Math.max(quiet * 2, top * 0.06);
  const first = levels.findIndex((level) => level > limit);
  const last = levels.findLastIndex((level) => level > limit);
  if (first < 0 || last - first < 4) return null;
  const cut = sound.slice(Math.max(0, first - 6) * size, (last + 10) * size);
  const spoken = levels.slice(first, last + 1).filter((level) => level > limit);
  const usual = Math.sqrt(spoken.reduce((sum, level) => sum + level ** 2, 0) / spoken.length);
  let peak = 0;
  for (const value of cut) peak = Math.max(peak, Math.abs(value));
  const gain = Math.min(0.12 / usual, 0.95 / peak, 12);
  return new Float32Array(cut.map((value) => value * gain));
};
