import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { SITE } from '../components/site/meta.ts';
import { preloadFonts } from '../components/site/fonts.ts';
import './fonts.css';
import './globals.css';
import './family.css';
import './site.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'Kithlight', template: '%s | Kithlight' },
  applicationName: 'Kithlight',
  appleWebApp: { capable: true, title: 'Kithlight' },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#fdeccb' };

export default function RootLayout({ children }: { children: ReactNode }) {
  preloadFonts('en');
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
