'use client';
import { useState } from 'react';
import { speak } from '../../client/audio.ts';
import { shrinkPhoto } from '../../client/photo.ts';
import { newId, type Bytes } from '../../core/bytes.ts';
import type { DataOf } from '../../core/events.ts';
import { STEPS, type Step } from '../../core/play/things.ts';
import { spokenText } from '../../text/index.ts';
import { Icon } from '../icons.tsx';
import { PlayButton, Recorder } from '../recorder.tsx';
import { Picture, useCircle } from '../use-circle.tsx';

const PhotoField = ({ now, onPhoto }: { now: string | null; onPhoto: (bytes: Bytes) => void }) => {
  const { f } = useCircle();
  const [url, setUrl] = useState<string | null>(null);
  return (
    <div className="photo-field">
      {url ? (
        <img src={url} alt="" width={160} height={160} />
      ) : now ? (
        <Picture of={now} />
      ) : (
        <span className="no-photo" />
      )}
      <label className="button pale file">
        <Icon name="plus" /> {f('choosePhoto')}
        <input
          type="file"
          accept="image/*"
          className="quiet"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            void shrinkPhoto(file).then((bytes) => {
              setUrl(URL.createObjectURL(new Blob([bytes])));
              onPhoto(bytes);
            });
          }}
        />
      </label>
    </div>
  );
};

const VoiceField = ({
  label,
  now,
  onSound,
}: {
  label: string;
  now: string | undefined;
  onSound: (bytes: Bytes) => void;
}) => {
  const { circle, f } = useCircle();
  const [voice, setVoice] = useState<Bytes | null>(null);
  return (
    <div className="stack tight">
      <span>{label}</span>
      <div className="row">
        <Recorder
          most={20}
          label={voice || now ? f('recordAgain') : f('record')}
          onSound={(bytes) => {
            setVoice(bytes);
            onSound(bytes);
          }}
        />
        {voice ? (
          <PlayButton bytes={voice} label={f('listen')} />
        ) : (
          now && (
            <button
              type="button"
              className="button pale"
              onClick={() => void speak(circle.sound(now))}
            >
              <Icon name="play" /> {f('listen')}
            </button>
          )
        )}
      </div>
    </div>
  );
};

type Person = DataOf<'person'>;
const PersonForm = ({ start, onEnd }: { start: Person | null; onEnd: () => void }) => {
  const { circle, f } = useCircle();
  const [name, setName] = useState(start?.name ?? '');
  const [relation, setRelation] = useState(start?.relation ?? '');
  const [phone, setPhone] = useState(start?.phone ?? '');
  const [photo, setPhoto] = useState<Bytes | null>(null);
  const [sayName, setSayName] = useState<Bytes | null>(null);
  const [hello, setHello] = useState<Bytes | null>(null);
  const save = async () => {
    const keep = async (bytes: Bytes | null, old: string | undefined) =>
      bytes ? await circle.keep(bytes) : old;
    const parts = {
      sayName: await keep(sayName, start?.sayName),
      hello: await keep(hello, start?.hello),
      phone: phone.trim() || undefined,
    };
    await circle.add('person', {
      id: start?.id ?? newId(),
      name: name.trim(),
      relation: relation.trim(),
      picture: (await keep(photo, start?.picture))!,
      ...(Object.fromEntries(
        Object.entries(parts).filter(([, value]) => value),
      ) as Partial<Person>),
    });
    onEnd();
  };
  return (
    <form
      className="sheet pad stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (photo || start) void save();
      }}
    >
      <PhotoField now={start?.picture ?? null} onPhoto={setPhoto} />
      <label>
        {f('name')}
        <input
          value={name}
          maxLength={60}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label>
        {f('relation')}
        <input
          value={relation}
          maxLength={60}
          onChange={(event) => setRelation(event.target.value)}
        />
      </label>
      <label>
        {f('phone')}
        <input
          type="tel"
          value={phone}
          maxLength={24}
          pattern="[+0-9 \(\)\-]*"
          onChange={(event) => setPhone(event.target.value)}
        />
      </label>
      <VoiceField label={f('sayName', { name })} now={start?.sayName} onSound={setSayName} />
      <VoiceField label={f('sayHello', { name })} now={start?.hello} onSound={setHello} />
      <div className="row">
        <button className="button green" disabled={!photo && !start}>
          {f('save')}
        </button>
        <button type="button" className="button pale" onClick={onEnd}>
          {f('cancel')}
        </button>
      </div>
    </form>
  );
};

const Routine = () => {
  const { circle, state, f, language } = useCircle();
  const all = Object.keys(STEPS) as Step[];
  const steps = state.routine;
  const save = (ids: string[]) =>
    void circle.add('routine', {
      steps: ids.map((id) => {
        const own = state.phrases.get(`steps.${id}`);
        const sound = own?.sound ?? (state.profile?.ownLanguage ? undefined : `voice:steps.${id}`);
        return {
          id,
          label: own?.text || spokenText(`steps.${id}`, language)!,
          picture: `thing:${STEPS[id as Step]}`,
          ...(sound ? { sound } : {}),
        };
      }),
    });
  const ids = steps.map((step) => step.id);
  return (
    <section className="sheet pad stack">
      <h3>{f('routine')}</h3>
      <p>{f('routineWhy')}</p>
      <div className="step-picker">
        {all.map((id) => {
          const at = ids.indexOf(id);
          return (
            <button
              key={id}
              className="sheet"
              aria-pressed={at >= 0}
              onClick={() => save(at >= 0 ? ids.filter((other) => other !== id) : [...ids, id])}
            >
              <Picture of={`thing:${STEPS[id]}`} />
              {circle.text(`steps.${id}`)}
              {at >= 0 && <span className="number">{at + 1}</span>}
            </button>
          );
        })}
      </div>
      {ids.length > 0 && (
        <button className="button pale small" onClick={() => save([])}>
          {f('clearAll')}
        </button>
      )}
    </section>
  );
};

const Talks = () => {
  const { circle, state, f } = useCircle();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<Bytes | null>(null);
  const [voice, setVoice] = useState<Bytes | null>(null);
  const save = async () => {
    await circle.add('talk', {
      id: newId(),
      title: title.trim(),
      text: text.trim(),
      ...(photo ? { picture: await circle.keep(photo) } : {}),
      ...(voice ? { sound: await circle.keep(voice) } : {}),
    });
    setOpen(false);
    setTitle('');
    setText('');
    setPhoto(null);
    setVoice(null);
  };
  return (
    <section className="sheet pad stack">
      <h3>{f('talks')}</h3>
      <p>{f('talksWhy')}</p>
      <ul className="notes">
        {state.talks.map((talk) => (
          <li key={talk.id}>
            <p>
              <b>{talk.title}</b> {talk.text}
            </p>
            <button
              className="button pale small"
              onClick={() => void circle.add('talk.off', { id: talk.id })}
            >
              {f('remove')}
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <label>
            {f('name')}
            <input
              value={title}
              maxLength={100}
              required
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label>
            {f('story')}
            <textarea
              rows={3}
              maxLength={400}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </label>
          <VoiceField label={f('record')} now={undefined} onSound={setVoice} />
          <PhotoField now={null} onPhoto={setPhoto} />
          <div className="row">
            <button className="button green">{f('save')}</button>
            <button type="button" className="button pale" onClick={() => setOpen(false)}>
              {f('cancel')}
            </button>
          </div>
        </form>
      ) : (
        <button className="button green small" onClick={() => setOpen(true)}>
          <Icon name="plus" /> {f('add')}
        </button>
      )}
    </section>
  );
};

export const Memories = () => {
  const { circle, state, f } = useCircle();
  const [open, setOpen] = useState<Person | 'new' | null>(null);
  if (open) return <PersonForm start={open === 'new' ? null : open} onEnd={() => setOpen(null)} />;
  return (
    <div className="stack">
      <div className="heading">
        <h2>{f('people')}</h2>
        <button className="button green" onClick={() => setOpen('new')}>
          <Icon name="plus" /> {f('addPerson')}
        </button>
      </div>
      <p>{f('peopleWhy')}</p>
      <ul className="cards">
        {state.people.map((one) => (
          <li key={one.id} className="sheet pad">
            <Picture of={one.picture} alt={one.name} />
            <div className="stack tight">
              <strong>{one.name}</strong>
              <span>{one.relation}</span>
              <div className="row">
                <button className="button pale small" onClick={() => setOpen(one)}>
                  {f('edit')}
                </button>
                <button
                  className="button pale small"
                  onClick={() => void circle.add('person.off', { id: one.id })}
                >
                  {f('remove')}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <Routine />
      <Talks />
    </div>
  );
};
