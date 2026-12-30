import { Home } from '../components/site/home.tsx';
import { pageMeta, SITE } from '../components/site/meta.ts';
import { siteWords } from '../text/site.ts';

const s = siteWords('en');
export const metadata = {
  ...pageMeta(s('title'), s('lead'), '/', 'en'),
  title: { absolute: `Kithlight: ${s('title').toLowerCase()}` },
};

const about = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Kithlight',
  url: SITE,
  description: s('lead'),
  applicationCategory: 'GameApplication',
  operatingSystem: 'Any',
  isAccessibleForFree: true,
  inLanguage: ['en', 'hi', 'as', 'bn', 'ne'],
  offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
  author: { '@type': 'Organization', name: 'SKILLNEST', url: 'https://skillnest-beige.vercel.app' },
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(about) }}
      />
      <Home language="en" />
    </>
  );
}
