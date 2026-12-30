'use client';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { isSpeaking } from '../../client/audio.ts';
import { waitForWords } from '../../client/mic.ts';
import type { DataOf } from '../../core/events.ts';
import { shapeOf } from '../../core/voice/features.ts';
import { hear, learnWords, unpackTake } from '../../core/voice/listen.ts';
import { Icon } from '../icons.tsx';
import { useCircle } from '../use-circle.tsx';

export type Word = DataOf<'word'>['word'];
type Listener = (word: Word) => boolean;
const Context = createContext<Set<{ current: Listener }>>(new Set());

/** What a spoken word does on this screen. The newest screen is asked first. */
export const useWord = (listener: Listener) => {
  const all = use(Context);
  const mine = useRef(listener);
  useEffect(() => {
    mine.current = listener;
  });
  useEffect(() => {
    all.add(mine);
    return () => void all.delete(mine);
  }, [all]);
};

/** Listens for the taught words while the screens of the person are open, and shows that it does. */
export const Ears = ({ children }: { children: ReactNode }) => {
  const { state, p } = useCircle();
  const [listeners] = useState(() => new Set<{ current: Listener }>());
  const [open, setOpen] = useState(false);
  const wanted = state.profile?.listens && state.words.size > 0;
  const words = state.words;
  const key = [...words].map(([word, samples]) => word + samples.length).join();
  useEffect(() => {
    if (!wanted) return;
    const ears = learnWords(
      [...words].map(([word, samples]) => [word, samples.map(unpackTake)] as const),
    );
    let close: (() => void) | null = null;
    let gone = false;
    waitForWords((sound) => {
      const shape = shapeOf(sound);
      const { word } = shape ? hear(ears, shape) : { word: null };
      if (word) for (const listener of [...listeners].reverse()) if (listener.current(word)) break;
    }, isSpeaking)
      .then((stop) => {
        if (gone) return stop();
        close = stop;
        setOpen(true);
      })
      // Without a microphone everything still works by touch.
      .catch(() => setOpen(false));
    return () => {
      gone = true;
      close?.();
      setOpen(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` tells when the words changed.
  }, [wanted, key, listeners]);
  return (
    <Context value={listeners}>
      {children}
      {open && (
        <p className="ears sheet">
          <Icon name="mic" /> {p('listening')}
        </p>
      )}
    </Context>
  );
};
