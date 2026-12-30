import type { MetadataRoute } from 'next';
import { absolute } from '../components/site/meta.ts';
import { LANGUAGES } from '../core/languages.ts';
import { pathOf } from '../text/site.ts';

export default function sitemap(): MetadataRoute.Sitemap {
  return [...LANGUAGES.map(pathOf), '/demo', '/start', '/worker', '/how-it-works', '/privacy'].map(
    (path) => ({ url: absolute(path) }),
  );
}
