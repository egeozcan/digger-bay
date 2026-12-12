// The build supplies version and files. Let an in-progress game finish on
// its own version before activating a new cache.
const prefix = 'digger-bay:' + self.registration.scope + ':'
const current = prefix + version
const assets = new Set(files.map(path => new URL(path, self.registration.scope).href))

self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache =>
    cache.addAll([...assets].map(url => new Request(url, { cache: 'reload' }))),
  ))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(prefix) && key !== current).map(key => caches.delete(key)),
  )))
})

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (event.request.mode === 'navigate') url.search = ''
  if (url.href === self.registration.scope) url.pathname += 'index.html'
  if (assets.has(url.href)) {
    event.respondWith(caches.open(current).then(async cache => await cache.match(url.href) || fetch(event.request)))
  }
})
