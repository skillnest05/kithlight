'use client';
import {
  createContext,
  use,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { speak, type Item } from '../client/audio.ts';
import type { Circle } from '../client/circle.ts';
import type { Language } from '../core/languages.ts';
import { dates, words } from '../text/index.ts';

const Context = createContext<{ circle: Circle; language: Language | null } | null>(null);
/** `language` is for readers who prefer another one than the person. */
export const CircleProvider = ({
  circle,
  language = null,
  children,
}: {
  circle: Circle;
  language?: Language | null;
  children: ReactNode;
}) => {
  const value = useMemo(() => ({ circle, language }), [circle, language]);
  return <Context value={value}>{children}</Context>;
};

/** The family, its words, and a voice that says the names of sentences or whole recordings. */
export const useCircle = () => {
  const here = use(Context);
  if (!here) throw new Error('There is no family here.');
  const { circle } = here;
  useSyncExternalStore(circle.subscribe, circle.getVersion, () => 0);
  const language = here.language ?? circle.language;
  const tools = useMemo(() => {
    const items = (parts: readonly (string | Item[])[]) =>
      parts.flatMap((part) => (typeof part === 'string' ? circle.voice(part) : part));
    return {
      ...words(language),
      dates: dates(language),
      speak: (...parts: (string | Item[])[]) => speak(items(parts)),
    };
  }, [circle, language]);
  return { circle, state: circle.state, name: circle.state.profile?.name ?? '', ...tools };
};

/** The time now, renewed often enough for a clock without seconds. */
export const useNow = (every = 5000): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
};

export const Picture = ({
  of,
  alt = '',
  className,
}: {
  of: string;
  alt?: string;
  className?: string;
}) => {
  const { circle } = useCircle();
  const found = circle.picture(of);
  const [opened, setOpened] = useState<{ of: string; url: string | null }>();
  useEffect(() => {
    if (typeof found === 'string') return;
    let gone = false;
    void found.then((url) => {
      if (!gone) setOpened({ of, url });
    });
    return () => {
      gone = true;
    };
  }, [found, of]);
  const url = typeof found === 'string' ? found : opened?.of === of ? opened.url : null;
  // A photo that has not arrived yet shows as a plain sheet of paper with the name.
  return url ? (
    <img src={url} alt={alt} className={className} width={400} height={400} draggable={false} />
  ) : (
    <span
      className={`no-photo ${className ?? ''}`}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
    />
  );
};
