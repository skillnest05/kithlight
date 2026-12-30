'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { playFiles } from '../../client/player.ts';
import { Icon } from '../icons.tsx';

/** Plays some recordings. Touching it again stops. */
export const Sample = ({
  files,
  className = 'button pale big',
  children,
  lang,
}: {
  files: string[];
  className?: string;
  children: ReactNode;
  lang?: string;
}) => {
  const [on, setOn] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const touch = () => {
    if (on) return stop.current?.();
    stop.current = playFiles(files, () => setOn(false));
    setOn(true);
  };
  return (
    <button className={className} lang={lang} aria-pressed={on} onClick={touch}>
      <Icon name={on ? 'stop' : 'speaker'} /> {children}
      {on && (
        <span className="waves" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <i key={i} style={{ '--i': i } as CSSProperties} />
          ))}
        </span>
      )}
    </button>
  );
};
