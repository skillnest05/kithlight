import { isSound, unpackSound } from '../core/voice/pack.ts';
import { RATE } from '../core/voice/features.ts';
import type { Bytes } from '../core/bytes.ts';

let context: AudioContext | null = null;
/** One loudspeaker for the whole page. Browsers only open it after the first touch. */
export const audio = (): AudioContext => {
  context ??= new AudioContext();
  return context;
};
export const isAwake = () => context?.state === 'running';
export const wakeAudio = () => void audio().resume();

export type Item =
  { url: string } | { bytes: () => Promise<Bytes | null> } | { text: string; locale: string };

const kept = new Map<string, Promise<AudioBuffer | null>>();
const fetchSound = (url: string): Promise<AudioBuffer | null> => {
  let sound = kept.get(url);
  if (!sound) {
    sound = fetch(url)
      .then((answer) => (answer.ok ? answer.arrayBuffer() : Promise.reject(new Error())))
      .then((bytes) => audio().decodeAudioData(bytes))
      .catch(() => {
        kept.delete(url);
        return null;
      });
    kept.set(url, sound);
  }
  return sound;
};
const readSound = (bytes: Bytes | null): AudioBuffer | null => {
  if (!bytes || !isSound(bytes)) return null;
  const sound = unpackSound(bytes);
  if (sound.length === 0) return null;
  const buffer = audio().createBuffer(1, sound.length, RATE);
  buffer.copyToChannel(sound, 0);
  return buffer;
};

let turn = 0;
let stopNow: (() => void) | null = null;
let speaking = false;
export const isSpeaking = () => speaking;

const playBuffer = (buffer: AudioBuffer): Promise<void> =>
  new Promise((done) => {
    const source = audio().createBufferSource();
    source.buffer = buffer;
    source.connect(audio().destination);
    // If the browser keeps the loudspeaker shut, the page goes on in silence.
    const late = setTimeout(done, buffer.duration * 1000 + 1500);
    const end = () => {
      clearTimeout(late);
      source.onended = null;
      done();
    };
    source.onended = end;
    stopNow = () => {
      source.stop();
      end();
    };
    source.start();
  });

/** The voice of the device, for names that nobody recorded yet. Silent if it has none for the language. */
const speakText = (text: string, locale: string): Promise<void> =>
  new Promise((done) => {
    const tool = globalThis.speechSynthesis as SpeechSynthesis | undefined;
    const voice = tool
      ?.getVoices()
      .find((v) => v.lang.replace('_', '-').startsWith(locale.slice(0, 2)));
    if (!tool || !voice) return done();
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.lang = voice.lang;
    line.rate = 0.85;
    const late = setTimeout(done, 8000);
    const end = () => {
      clearTimeout(late);
      done();
    };
    line.onend = line.onerror = end;
    stopNow = () => {
      tool.cancel();
      end();
    };
    tool.speak(line);
  });

export const hush = () => {
  turn++;
  stopNow?.();
  stopNow = null;
  speaking = false;
};

/** Says things one after the other. Whoever speaks next interrupts. Gives false when interrupted. */
export const speak = async (items: readonly Item[]): Promise<boolean> => {
  hush();
  const mine = turn;
  speaking = true;
  if (audio().state === 'suspended') void audio().resume();
  // All are fetched at once, so there is no gap in the middle of a sentence.
  const ready = items.map((item) =>
    'url' in item ? fetchSound(item.url) : 'bytes' in item ? item.bytes().then(readSound) : item,
  );
  for (const next of ready) {
    const item = await next;
    if (mine !== turn) return false;
    if (item && 'text' in item) await speakText(item.text, item.locale);
    else if (item) await playBuffer(item);
    if (mine !== turn) return false;
  }
  speaking = false;
  return true;
};

/** A soft signal that does not interrupt the voice. */
export const signal = async (name: 'chime' | 'gentle') => {
  const buffer = await fetchSound(`/sound/${name}.mp3`);
  if (!buffer) return;
  const source = audio().createBufferSource();
  source.buffer = buffer;
  source.connect(audio().destination);
  source.start();
};
