import { audio } from './audio.ts';
import { resample } from '../core/voice/pack.ts';

/** Opens the microphone and hands over its sound, piece by piece, until it is closed. */
export const openMic = async (
  hear: (piece: Float32Array, rate: number) => void,
): Promise<() => void> => {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const close = () => stream.getTracks().forEach((track) => track.stop());
  try {
    const context = audio();
    await context.audioWorklet.addModule('/ear.js');
    const source = context.createMediaStreamSource(stream);
    const ear = new AudioWorkletNode(context, 'ear', { numberOfOutputs: 1 });
    ear.port.onmessage = ({ data }: MessageEvent<Float32Array>) => hear(data, context.sampleRate);
    source.connect(ear);
    // Some browsers only run parts that lead to the loudspeaker. This one is silent.
    ear.connect(context.destination);
    return () => {
      ear.port.onmessage = null;
      source.disconnect();
      ear.disconnect();
      close();
    };
  } catch (error) {
    close();
    throw error;
  }
};

const join = (pieces: readonly Float32Array[]): Float32Array => {
  const out = new Float32Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
  let at = 0;
  for (const piece of pieces) {
    out.set(piece, at);
    at += piece.length;
  }
  return out;
};

export interface Recording {
  /** Ends it and gives the sound with 16,000 samples a second. */
  stop: () => Float32Array;
  cancel: () => void;
}
export const startRecording = async (
  level: (value: number) => void,
  most = 60,
): Promise<Recording> => {
  const pieces: Float32Array[] = [];
  let rate = 48_000;
  let seconds = 0;
  const close = await openMic((piece, now) => {
    if (seconds > most) return;
    rate = now;
    seconds += piece.length / now;
    pieces.push(piece);
    level(Math.min(1, Math.sqrt(piece.reduce((sum, v) => sum + v * v, 0) / piece.length) * 9));
  });
  return {
    stop: () => {
      close();
      return resample(join(pieces), rate);
    },
    cancel: close,
  };
};

/**
 * Waits for single words. A word begins when it gets clearly louder than the room, and ends with
 * a short pause. Long talking is not a command and is dropped.
 */
export const waitForWords = async (
  word: (sound: Float32Array) => void,
  isBusy: () => boolean,
): Promise<() => void> => {
  let room = 0.01;
  let before: Float32Array[] = [];
  let spoken: Float32Array[] | null = null;
  let silent = 0;
  let deaf = 0;
  return openMic((piece, rate) => {
    const length = piece.length / rate;
    // While the app itself speaks, and a moment after, it does not listen to itself.
    if (isBusy()) deaf = 0.4;
    else if (deaf > 0) deaf -= length;
    if (deaf > 0) {
      spoken = null;
      before = [];
      return;
    }
    const level = Math.sqrt(piece.reduce((sum, v) => sum + v * v, 0) / piece.length);
    const loud = level > Math.max(0.008, room * 2.8);
    if (!spoken) {
      if (!loud) room = room * 0.94 + level * 0.06;
      before = [...before, piece].slice(-6);
      if (loud) {
        spoken = before;
        silent = 0;
      }
      return;
    }
    spoken.push(piece);
    silent = loud ? 0 : silent + length;
    const seconds = spoken.length * length;
    if (silent < 0.45 && seconds < 3) return;
    if (seconds < 2.8) word(resample(join(spoken), rate));
    else room = Math.max(room, level * 0.6);
    spoken = null;
    before = [];
  });
};
