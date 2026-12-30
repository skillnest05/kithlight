'use client';
import { useEffect, useRef, useState } from 'react';
import { hush, speak } from '../client/audio.ts';
import { startRecording, type Recording } from '../client/mic.ts';
import type { Bytes } from '../core/bytes.ts';
import { packSound, tidy } from '../core/voice/pack.ts';
import { Icon } from './icons.tsx';
import { useCircle } from './use-circle.tsx';

/** Records one voice and hands it over ready to keep: trimmed, evened out and packed small. */
export const Recorder = ({
  onSound,
  onRaw,
  label,
  big = false,
  most = 60,
}: {
  onSound?: (bytes: Bytes) => void;
  /** For teaching words: the sound as it came. */
  onRaw?: (sound: Float32Array) => void;
  label?: string;
  big?: boolean;
  most?: number;
}) => {
  const { f, p } = useCircle();
  const [recording, setRecording] = useState<Recording | null>(null);
  const [level, setLevel] = useState(0);
  const [problem, setProblem] = useState<'' | 'noMic' | 'tooQuiet'>('');
  const now = useRef<Recording | null>(null);
  useEffect(() => () => now.current?.cancel(), []);
  const start = async () => {
    hush();
    setProblem('');
    try {
      now.current = await startRecording(setLevel, most);
      setRecording(now.current);
    } catch {
      setProblem('noMic');
    }
  };
  const finish = () => {
    const sound = recording!.stop();
    now.current = null;
    setRecording(null);
    setLevel(0);
    const clean = tidy(sound);
    if (!clean) return setProblem('tooQuiet');
    onRaw?.(sound);
    onSound?.(packSound(clean));
  };
  return (
    <div className="recorder">
      {recording ? (
        <button className={`button ${big ? 'big' : ''}`} onClick={finish}>
          <Icon name="stop" /> {big ? p('recording') : f('finish')}
        </button>
      ) : (
        <button className={`button green ${big ? 'big' : ''}`} onClick={() => void start()}>
          <Icon name="mic" /> {label ?? f('record')}
        </button>
      )}
      {recording && (
        <div className="level" aria-hidden="true">
          <i style={{ transform: `scaleX(${level})` }} />
        </div>
      )}
      {problem && (
        <p className="problem" role="alert">
          {f(problem)}
        </p>
      )}
    </div>
  );
};

export const PlayButton = ({ bytes, label }: { bytes: Bytes; label: string }) => (
  <button className="button pale" onClick={() => void speak([{ bytes: async () => bytes }])}>
    <Icon name="play" /> {label}
  </button>
);
