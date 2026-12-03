/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener('install', () => void self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

type PushPayload = { title?: string; body?: string; url?: string; image?: string };

self.addEventListener('push', (event) => {
  let data: PushPayload = {};
  try {
    data = (event.data?.json() ?? {}) as PushPayload;
  } catch {
    data = { body: event.data?.text() };
  }
  const options: NotificationOptions & { image?: string } = {
    body: data.body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: { url: data.url ?? '/tu-do' },
  };
  if (data.image) options.image = data.image;
  event.waitUntil(self.registration.showNotification(data.title ?? 'GlowShelf', options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Chỉ mở URL cùng origin; mọi URL ngoài (payload bị giả mạo) quay về /tu-do.
  const raw = (event.notification.data as { url?: string } | undefined)?.url;
  let target = new URL('/tu-do', self.location.origin);
  try {
    const u = new URL(raw ?? '/tu-do', self.location.origin);
    if (u.origin === self.location.origin) target = u;
  } catch {
    /* giữ /tu-do */
  }
  const url = target.href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      for (const c of clients) {
        if (new URL(c.url).origin === self.location.origin && 'focus' in c) {
          await c.focus();
          if ('navigate' in c) await (c as WindowClient).navigate(url);
          return;
        }
      }
      await self.clients.openWindow(url);
    }),
  );
});
