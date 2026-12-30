import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Kithlight',
    short_name: 'Kithlight',
    description: 'Memory games and daily help in the voice of the family.',
    start_url: '/app',
    display: 'standalone',
    background_color: '#fdeccb',
    theme_color: '#fdeccb',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
