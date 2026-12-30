import type { CSSProperties } from 'react';
import { ACTIVITIES, type Activity } from '../../core/events.ts';
import { LANGUAGES, languageNames, type Language } from '../../core/languages.ts';
import { words } from '../../text/index.ts';
import { siteWords, type SiteKey } from '../../text/site.ts';
import { Icon } from '../icons.tsx';
import { COVERS } from '../person/covers.ts';
import { motif } from '../weave.tsx';
import { Frame } from './frame.tsx';
import { Ridge } from './ridge.tsx';
import { Sample } from './sample.tsx';
import { Morning, Night } from './stage.tsx';
import { StillButton } from './still-button.tsx';

const LINES: Record<Activity, SiteKey> = {
  faces: 'gFaces',
  pairs: 'gPairs',
  find: 'gFind',
  morning: 'gMorning',
  pattern: 'gPattern',
  which: 'gWhich',
  talk: 'gTalk',
};
const file = (cover: string) =>
  `/${cover.replace('face:', 'people/').replace('thing:', 'things/')}.webp`;
/** The four times of the day clock, one after the other. */
const HOURS = [
  { part: 'morning', time: '7:30', kind: 'medicine', picture: 'medicine' },
  { part: 'day', time: '12:30', kind: 'meal', picture: 'rice' },
  { part: 'evening', time: '5:30', kind: 'water', picture: 'water' },
  { part: 'night', time: '8:30', kind: 'medicine', picture: 'medicine' },
] as const;
/** Woven cloth that is slowly pulled along. */
const Border = () => (
  <div className="border" aria-hidden="true" data-scene>
    <svg className="cloth" height="42">
      <defs>
        <pattern id="cloth" width="112" height="42" patternUnits="userSpaceOnUse">
          <path d={motif('flower')} transform="translate(7 0) scale(4.66)" />
          <path d={motif('diamond')} transform="translate(63 0) scale(4.66)" />
        </pattern>
      </defs>
      <rect width="100%" height="42" fill="url(#cloth)" />
    </svg>
  </div>
);

export const Home = ({ language }: { language: Language }) => {
  const s = siteWords(language);
  const { p, say, f } = words(language);
  const query = `?lang=${language}`;
  return (
    <Frame language={language} over>
      <section className="hero">
        <Morning />
        <div className="hero-text">
          <h1>{s('title')}</h1>
          <p>{s('lead')}</p>
          <div className="row">
            <a className="button big" href={`/demo${query}`}>
              {s('try')}
            </a>
            <Sample
              files={[
                `/voice/${language}/morning.mp3`,
                `/voice/${language}/who.mp3`,
                `/voice/${language}/demo.rohan.hello.mp3`,
              ]}
            >
              {s('sample')}
            </Sample>
          </div>
        </div>
        <div className="phone" aria-hidden="true">
          <span>
            {say('morning')}, {say('demo.person')}
          </span>
          <strong>{p('faces')}</strong>
          <img src="/people/rohan.webp" alt="" width="400" height="400" />
          <i className="yes">{say('demo.rohan')}</i>
          <i>{say('demo.mitali')}</i>
          <small>
            <Icon name="speaker" /> {say('demo.rohan')}
          </small>
        </div>
        <StillButton stop={s('still')} start={s('move')} />
      </section>

      <section className="games">
        <div className="wide">
          <h2>{s('gamesTitle')}</h2>
          <p className="lead">{s('gamesText')}</p>
          <ul>
            {ACTIVITIES.map((activity) => (
              <li key={activity} className="sheet">
                <img src={file(COVERS[activity])} alt="" width="400" height="400" loading="lazy" />
                <h3>{p(activity)}</h3>
                <p>{s(LINES[activity])}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Ridge edge="hills" color="#1f6b4d" />
      <section className="voices dark">
        <div className="wide split">
          <div>
            <h2>{s('voiceTitle')}</h2>
            <p>{s('voiceText')}</p>
            <p>{s('earsText')}</p>
          </div>
          <div className="tongue-list">
            <p>{s('readyVoices')}</p>
            {LANGUAGES.map((one) => (
              <Sample
                key={one}
                lang={one}
                className="button pale"
                files={[`/voice/${one}/morning.mp3`, `/voice/${one}/choose.mp3`]}
              >
                {languageNames[one]}: “{words(one).say('morning')}”
              </Sample>
            ))}
          </div>
        </div>
        <Border />
      </section>

      <section className="day">
        <div className="wide split">
          <div className="day-shot" aria-hidden="true" data-scene>
            {HOURS.map(({ part, time, kind, picture }, i) => (
              <div key={part} className={`hour ${part}`} style={{ '--i': i } as CSSProperties}>
                <img
                  src={`/scenes/land-${part}.webp`}
                  alt=""
                  width="1296"
                  height="810"
                  loading="lazy"
                />
                <div className="hour-text">
                  <b>{time}</b>
                  <span>{p(`${part}time`)}</span>
                  <div className="sheet">
                    <img
                      src={`/things/${picture}.webp`}
                      alt=""
                      width="400"
                      height="400"
                      loading="lazy"
                    />
                    <strong>{p(kind)}</strong>
                    <i>
                      <Icon name="check" /> {p('done')}
                    </i>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div>
            <h2>{s('dayTitle')}</h2>
            <p>{s('dayText')}</p>
            <p>{s('pictures')}</p>
          </div>
        </div>
      </section>

      <Ridge edge="waves" color="#f6dca6" />
      <section className="care-side">
        <div className="wide split">
          <div>
            <h2>{s('familyTitle')}</h2>
            <p>{s('familyText')}</p>
            <p className="row">
              <a className="button green" href={`/demo${query}&show=family`}>
                {s('families')}
              </a>
              <a className="button pale" href={`/demo${query}&show=worker`}>
                {s('workers')}
              </a>
            </p>
            <p>{s('workerText')}</p>
          </div>
          <div className="sheet pad week" aria-hidden="true">
            <strong>{f('weekCompared', { name: say('demo.person') })}</strong>
            <span>
              <Icon name="check" /> {f('weekUsual')}
            </span>
            <div className="bars">
              {[22, 31, 18, 0, 27, 35, 24].map((height, i) => (
                <i key={i} style={{ height: `${height * 2.4}px` }} />
              ))}
            </div>
            <small>{f('minutesDay')}</small>
          </div>
        </div>
      </section>

      <Ridge edge="hills" color="#1f3560" over="#f3daa3" />
      <section className="honest dark">
        <div className="wide split">
          <div>
            <h2>{s('privateTitle')}</h2>
            <p>{s('privateText')}</p>
          </div>
          <div>
            <h2>{s('honestTitle')}</h2>
            <p>{s('honestText')}</p>
          </div>
        </div>
        <p className="wide row">
          <a className="button gold big" href={`/start${query}`}>
            {s('begin')}
          </a>
        </p>
        <Night />
      </section>
    </Frame>
  );
};
