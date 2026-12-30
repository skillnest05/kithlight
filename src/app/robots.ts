import type { MetadataRoute } from 'next';
import { absolute } from '../components/site/meta.ts';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/app'] },
    sitemap: absolute('/sitemap.xml'),
  };
}
