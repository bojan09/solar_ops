import type { MetadataRoute } from 'next';

// Installable app (Add to Home Screen). Opens in field mode's company picker; offline work lives in /app/<org>/field.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SolarOps',
    short_name: 'SolarOps',
    description: 'Одржување на фотоволтаични централи – дефекти, налози, производство.',
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    background_color: '#f5f7fb',
    theme_color: '#0369a1',
    lang: 'mk',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
