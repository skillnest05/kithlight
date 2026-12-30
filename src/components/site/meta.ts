import type { Metadata } from 'next';
import { LANGUAGES, type Language } from '../../core/languages.ts';
import { pathOf } from '../../text/site.ts';

const host =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000');
export const SITE = host.replace(/\/$/, '');
export const absolute = (path: string) => (path === '/' ? SITE : SITE + path);

/** Tells search engines the address, and which pages are the same in other languages. */
export const pageMeta = (
  title: string,
  description: string,
  path: string,
  language?: Language,
): Metadata => ({
  title,
  description,
  alternates: {
    canonical: absolute(path),
    ...(language
      ? {
          languages: {
            ...Object.fromEntries(LANGUAGES.map((one) => [one, absolute(pathOf(one))])),
            'x-default': absolute('/'),
          },
        }
      : {}),
  },
  openGraph: {
    title,
    description,
    url: absolute(path),
    siteName: 'Kithlight',
    type: 'website',
    images: [
      {
        url: absolute('/share.jpg'),
        width: 1200,
        height: 630,
        alt: 'A grandson and his grandmother look at a photo together, cut from paper',
      },
    ],
  },
  twitter: { card: 'summary_large_image' },
});
