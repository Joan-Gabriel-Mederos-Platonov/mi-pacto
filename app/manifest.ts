import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mi Pacto',
    short_name: 'Mi Pacto',
    lang: 'es',
    description: 'Un paso hacia la cima. Hábitos, metas y logros.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f8f6f0',
    theme_color: '#1b2631',
    icons: [
      { src: '/pacto-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/pacto-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
