// Service worker: a small script the phone keeps running for the app in the background.
// It shows notifications that arrive while the app is closed. (Offline use comes later.)

// Use a new version of this file right away
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

// The message comes from supabase/functions/todo-push: { title, body, badge? }
self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data.json()
  } catch {
    // Always show something: Apple blocks apps that receive messages without showing them
  }
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(message.title ?? 'Gemeinsam', {
        body: message.body ?? 'Es gibt offene Aufgaben.',
        icon: 'icons/icon-192.png',
      }),
      // The number on the app icon
      message.badge !== undefined && self.navigator.setAppBadge
        ? self.navigator.setAppBadge(message.badge).catch(() => {})
        : undefined,
    ]),
  )
})

// A tap on the notification opens the app on the Heute screen
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const today = `${self.registration.scope}#/`
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async (windows) => {
      const open = windows.find((w) => w.url.startsWith(self.registration.scope))
      if (!open) return self.clients.openWindow(today)
      await open.focus()
      open.postMessage('show-today')
    }),
  )
})
