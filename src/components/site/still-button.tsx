'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { isStill, onStill, setStill } from '../../client/still.ts';
import { Icon } from '../icons.tsx';

/** Stops and starts everything that moves on the page. Scenes nobody sees rest by themselves. */
export const StillButton = ({ stop, start }: { stop: string; start: string }) => {
  const still = useSyncExternalStore(onStill, isStill, () => false);
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries)
        target.classList.toggle('away', !isIntersecting);
    });
    for (const scene of document.querySelectorAll('[data-scene]')) seen.observe(scene);
    return () => seen.disconnect();
  }, []);
  const label = still ? start : stop;
  return (
    <button
      className="button pale still-button"
      aria-label={label}
      title={label}
      onClick={() => setStill(!still)}
    >
      <Icon name={still ? 'play' : 'pause'} />
    </button>
  );
};
