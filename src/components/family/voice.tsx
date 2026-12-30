'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isSpeaking, speak } from '../../client/audio.ts';
import { waitForWords } from '../../client/mic.ts';
import type { Bytes } from '../../core/bytes.ts';
import { THINGS } from '../../core/play/things.ts';
import { shapeOf, takeOf } from '../../core/voice/features.ts';
import { hear, learnWords, packTake, unpackTake } from '../../core/voice/listen.ts';
import { PHRASES, spokenText } from '../../text/index.ts';
import { Icon } from '../icons.tsx';
import type { Word } from '../person/ears.tsx';
import { PlayButton, Recorder } from '../recorder.tsx';
import { useCircle } from '../use-circle.tsx';

const WORDS: Word[] = ['yes', 'no', 'again', 'stop', 'help'];
const TAKES = 4;

/** One sentence after the other, large enough to read from a phone on the table. */
const Studio = ({ keys }: { keys: string[] }) => {
  const { circle, state, f, language } = useCircle();
  const own = !!state.profile?.ownLanguage;
  const isDone = (key: string) => !!state.phrases.get(key)?.sound;
  const [at, setAt] = useState(() =>
    Math.max(
      0,
      keys.findIndex((key) => !isDone(key)),
    ),
  );
  const [voice, setVoice] = useState<Bytes | null>(null);
  const key = keys[Math.min(at, keys.length - 1)]!;
  const phrase = state.phrases.get(key);
  const [text, setText] = useState(phrase?.text ?? '');
  const move = (to: number) => {
    const next = Math.max(0, Math.min(keys.length - 1, to));
    setAt(next);
    setVoice(null);
    setText(state.phrases.get(keys[next]!)?.text ?? '');
  };
  const save = async (sound: string | undefined) => {
    await circle.add('phrase', {
      key,
      ...(text.trim() ? { text: text.trim() } : {}),
      ...(sound ? { sound } : {}),
    });
  };
  const count = keys.filter(isDone).length;
  return (
    <div className="sheet pad stack studio">
      <p className="soft">{f('recorded', { n: count, of: keys.length })}</p>
      <div className="track" aria-hidden="true">
        <i style={{ width: `${(100 * count) / keys.length}%` }} />
      </div>
      <blockquote>{spokenText(key, language)}</blockquote>
      <p className="soft">{f(phrase?.sound ? 'yours' : own ? 'none' : 'ready')}</p>
      {own && (
        <label>
          {f('ownText')}
          <input value={text} maxLength={200} onChange={(event) => setText(event.target.value)} />
        </label>
      )}
      <div className="row">
        <Recorder
          most={20}
          onSound={setVoice}
          label={voice || phrase?.sound ? f('recordAgain') : f('record')}
        />
        {voice ? (
          <PlayButton bytes={voice} label={f('listen')} />
        ) : (
          <button className="button pale" onClick={() => void speak(circle.voice(key))}>
            <Icon name="play" /> {f('listen')}
          </button>
        )}
      </div>
      <div className="row">
        <button
          className="button pale small"
          onClick={() => move(at - 1)}
          disabled={at === 0}
          aria-label="‹"
        >
          <Icon name="back" />
        </button>
        <button
          className="button"
          disabled={!voice && text === (phrase?.text ?? '')}
          onClick={() =>
            void (voice ? circle.keep(voice) : Promise.resolve(phrase?.sound))
              .then(save)
              .then(() => move(at + 1))
          }
        >
          {f('save')}
        </button>
        <button
          className="button pale small"
          onClick={() => move(at + 1)}
          disabled={at === keys.length - 1}
          aria-label="›"
        >
          <Icon name="next" />
        </button>
        {phrase?.sound && !own && (
          <button className="button pale small" onClick={() => void save(undefined)}>
            {f('useReady')}
          </button>
        )}
      </div>
    </div>
  );
};

const Teach = () => {
  const { circle, state, f, p, name } = useCircle();
  const { words } = state;
  const [heard, setHeard] = useState<Word | 'none' | null>(null);
  const [quiet, setQuiet] = useState<Word | null>(null);
  const [trying, setTrying] = useState(false);
  const close = useRef<(() => void) | null>(null);
  const ready = WORDS.filter((word) => (words.get(word)?.length ?? 0) >= 2).length >= 2;
  const add = async (word: Word, sound: Float32Array) => {
    const take = takeOf(sound);
    setQuiet(take ? null : word);
    if (!take) return;
    const old = words.get(word) ?? [];
    await circle.add('word', {
      word,
      samples: [...(old.length >= TAKES ? [] : old), packTake(take)],
    });
  };
  useEffect(() => {
    if (!trying) return;
    const ears = learnWords(
      [...words].map(([word, samples]) => [word, samples.map(unpackTake)] as const),
    );
    let gone = false;
    void waitForWords((sound) => {
      const shape = shapeOf(sound);
      if (shape) setHeard(hear(ears, shape).word ?? 'none');
    }, isSpeaking).then(
      (stop) => (gone ? stop() : (close.current = stop)),
      () => setTrying(false),
    );
    return () => {
      gone = true;
      close.current?.();
      close.current = null;
    };
  }, [trying, words]);
  return (
    <section className="sheet pad stack">
      <h3>{f('ears')}</h3>
      <p>{f('earsWhy', { name })}</p>
      <ul className="teach">
        {WORDS.map((word) => (
          <li key={word}>
            <strong>{p(word)}</strong>
            <span>{f('wordTimes', { n: words.get(word)?.length ?? 0 })}</span>
            <Recorder most={4} label={f('record')} onRaw={(sound) => void add(word, sound)} />
            {quiet === word && <p className="problem">{f('tooQuiet')}</p>}
          </li>
        ))}
      </ul>
      {ready && (
        <>
          <button className="button gold" aria-pressed={trying} onClick={() => setTrying(!trying)}>
            <Icon name="mic" /> {f('tryEars')}
          </button>
          <p role="status" className="strong">
            {trying &&
              heard &&
              (heard === 'none' ? f('heardNone') : f('heardWord', { word: p(heard) }))}
          </p>
          <label className="tick">
            <input
              type="checkbox"
              checked={state.profile?.listens ?? false}
              onChange={(event) =>
                void circle.add('profile', { ...state.profile!, listens: event.target.checked })
              }
            />
            {f('earsOn')}
          </label>
        </>
      )}
    </section>
  );
};

export const Voice = () => {
  const { f } = useCircle();
  const [part, setPart] = useState<'sentences' | 'things'>('sentences');
  const keys = useMemo(
    () => (part === 'sentences' ? PHRASES : THINGS.map((thing) => `things.${thing}`)),
    [part],
  );
  return (
    <div className="stack">
      <h2>{f('voiceTitle')}</h2>
      <p>{f('voiceWhy')}</p>
      <p className="sheet pad care">{f('consent')}</p>
      <div className="row" role="group">
        <button
          className={`button small ${part === 'sentences' ? 'green' : 'pale'}`}
          aria-pressed={part === 'sentences'}
          onClick={() => setPart('sentences')}
        >
          {f('sentences')}
        </button>
        <button
          className={`button small ${part === 'things' ? 'green' : 'pale'}`}
          aria-pressed={part === 'things'}
          onClick={() => setPart('things')}
        >
          {f('thingNames')}
        </button>
      </div>
      <Studio key={part} keys={keys} />
      <Teach />
    </div>
  );
};
