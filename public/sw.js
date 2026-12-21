const VERSION = 'mi-pacto-v2'
const assets = [
  '/',
  '/offline.html',
  '/teide.svg',
  '/pacto-192.png',
  '/pacto-512.png',
  '/teide.webp',
  '/nublo.webp',
  '/valle.webp',
  '/manifest.webmanifest',
]
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(assets))
      .then(async () => {
        // The first page may have loaded its scripts before this worker took control.
        const cache = await caches.open(VERSION)
        const home = await cache.match('/')
        if (!home) return
        const html = await home.text()
        const urls = new Set(
          [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"?]+)"/g)].map((match) => match[1]),
        )
        await Promise.allSettled(Array.from(urls, (url) => cache.add(url)))
      })
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('mi-pacto-') && key !== VERSION) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const req = event.request,
    u = new URL(req.url)
  if (
    req.method !== 'GET' ||
    u.origin !== self.location.origin ||
    u.search ||
    req.headers.has('RSC') ||
    req.headers.has('Authorization')
  )
    return
  const page =
    req.mode === 'navigate' && ['/', '/perfil', '/calendario', '/metas', '/logros'].includes(u.pathname)
  const file = u.pathname.startsWith('/_next/static/') || assets.includes(u.pathname)
  if (!page && !file) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION)
      try {
        const res = await fetch(req)
        if (res.ok && !res.redirected && !res.headers.get('cache-control')?.includes('private'))
          await cache.put(req, res.clone()).catch(() => {})
        return res
      } catch {
        return (await cache.match(req)) || (page ? await cache.match('/offline.html') : Response.error())
      }
    })(),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window' })
      .then((list) => list[0]?.focus() || self.clients.openWindow('/')),
  )
})
