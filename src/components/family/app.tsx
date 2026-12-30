'use client';
import { useState } from 'react';
import type { FamilyKey } from '../../text/index.ts';
import { Icon, Lamp } from '../icons.tsx';
import { Menu } from '../menu.tsx';
import { useCircle } from '../use-circle.tsx';
import { Memories } from './memories.tsx';
import { Progress } from './progress.tsx';
import { Reminders } from './reminders.tsx';
import { Settings } from './settings.tsx';
import { Today } from './today.tsx';
import { Voice } from './voice.tsx';

const PAGES = {
  today: Today,
  progress: Progress,
  reminders: Reminders,
  memories: Memories,
  voice: Voice,
  settings: Settings,
};
type Page = keyof typeof PAGES & FamilyKey;
const TEXTS = {
  ok: 'syncOk',
  busy: 'syncBusy',
  offline: 'syncOffline',
  refused: 'syncRefused',
  full: 'syncFull',
  server: 'syncServer',
} as const;

export const FamilyApp = ({ onPerson }: { onPerson: () => void }) => {
  const { circle, f, name, language } = useCircle();
  const [page, setPage] = useState<Page>('today');
  const Part = PAGES[page];
  return (
    <div className="family" lang={language}>
      <header className="bar sheet">
        <a className="logo" href="/">
          <Lamp /> Kithlight
        </a>
        <Menu label={f('menu')}>
          <nav className="tabs" aria-label="Kithlight">
            {(Object.keys(PAGES) as Page[]).map((key) => (
              <button
                key={key}
                aria-current={page === key ? 'page' : undefined}
                onClick={() => {
                  setPage(key);
                  scrollTo({ top: 0 });
                }}
              >
                {f(key)}
              </button>
            ))}
            {!circle.demo && (
              <button className="switch" onClick={onPerson}>
                <Icon name="family" /> {f('openPerson', { name })}
              </button>
            )}
          </nav>
        </Menu>
      </header>
      <main id="main" className="wrap">
        <Part />
        {!circle.demo && (
          <p className={`sync ${circle.sync}`} role="status">
            {f(TEXTS[circle.sync])}
          </p>
        )}
      </main>
    </div>
  );
};
