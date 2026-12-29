// Shows an alert for a new enquiry, also when Jaagta is closed, and opens the buyer when tapped.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let alert = {}
  try {
    alert = event.data.json()
  } catch {}
  event.waitUntil(
    self.registration.showNotification(alert.title || 'New enquiry', {
      body: alert.body || '',
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      tag: alert.tag,
      renotify: Boolean(alert.tag),
      data: { path: alert.path || '/dashboard/enquiries' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data.path, self.location.origin).href
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window' })
      const open = windows.find((client) => new URL(client.url).pathname.startsWith('/dashboard'))
      if (!open) return self.clients.openWindow(url)
      await open.focus()
      return open.navigate(url).catch(() => self.clients.openWindow(url))
    })(),
  )
})
