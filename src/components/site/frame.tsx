import type { ReactNode } from 'react';
import { LANGUAGES, languageNames, type Language } from '../../core/languages.ts';
import { pathOf, siteWords } from '../../text/site.ts';
import { Lamp } from '../icons.tsx';
import { Menu } from '../menu.tsx';

const menuLabel: Record<Language, string> = {
  en: 'Open the menu',
  hi: 'मेनू खोलें',
  as: 'মেনু খোলক',
  bn: 'মেনু খুলুন',
  ne: 'मेनु खोल्नुहोस्',
};

/** Head and foot of the public pages. */
export const Frame = ({
  language = 'en',
  over = false,
  children,
}: {
  language?: Language;
  over?: boolean;
  children: ReactNode;
}) => {
  const s = siteWords(language);
  const query = language === 'en' ? '' : `?lang=${language}`;
  return (
    <div className="site" lang={language}>
      <a className="button skip" href="#main">
        {s('skip')}
      </a>
      <header className={`site-head ${over ? 'over-scene' : ''}`}>
        <a className="logo" href={pathOf(language)}>
          <Lamp /> Kithlight
        </a>
        <Menu label={menuLabel[language]}>
          <nav className="links" aria-label="Kithlight">
            <a href={`/start${query}`}>{s('families')}</a>
            <a href="/worker">{s('workers')}</a>
            <a href="/how-it-works" hrefLang="en">
              {s('how')}
            </a>
            <span className="tongues">
              {LANGUAGES.filter((one) => one !== language).map((one) => (
                <a key={one} href={pathOf(one)} lang={one} hrefLang={one}>
                  {languageNames[one]}
                </a>
              ))}
            </span>
          </nav>
        </Menu>
      </header>
      <main id="main">{children}</main>
      <footer className="foot dark">
        <div className="wide">
          <a className="logo" href={pathOf(language)}>
            <Lamp /> Kithlight
          </a>
          <nav aria-label={s('privacy')}>
            <a href="/demo">{s('try')}</a>
            <a href="/how-it-works">{s('how')}</a>
            <a href="/privacy">{s('privacy')}</a>
            <a href="/worker">{s('workers')}</a>
          </nav>
          {s('unchecked') && <p>{s('unchecked')}</p>}
          <a className="made" href="https://skillnest-beige.vercel.app">
            {s('madeBy')}
          </a>
        </div>
      </footer>
    </div>
  );
};
