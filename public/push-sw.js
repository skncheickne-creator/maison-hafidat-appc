// Maison Hafidat · réception des notifications sur l'écran (application fermée).
// Chargé par le service worker de l'application (workbox.importScripts).

self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { titre: event.data && event.data.text() } }
  const titre = d.titre || 'Maison Hafidat'
  event.waitUntil(self.registration.showNotification(titre, {
    body: d.detail || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/favicon-64.png',
    tag: d.id || undefined,
    data: { lien: d.lien || '/' },
    lang: 'fr',
    // Notifications illustrées de l'administration : grande image et bouton (Android ; ignorés par iOS).
    ...(d.image ? { image: d.image } : {}),
    ...(d.action ? { actions: [{ action: 'ouvrir', title: d.action }] } : {}),
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const lien = (event.notification.data && event.notification.data.lien) || '/'
  event.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const f of fenetres) {
      if ('focus' in f) { await f.focus(); if ('navigate' in f) await f.navigate(lien); return }
    }
    await self.clients.openWindow(lien)
  })())
})
