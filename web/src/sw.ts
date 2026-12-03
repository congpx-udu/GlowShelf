/// <reference lib="webworker" />
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { NetworkFirst } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope;

// Điều hướng (HTML) đi mạng trước: luôn lấy index.html mới nhất (trỏ đúng chunk của bản deploy hiện tại), tránh
// index.html cũ trong precache xin chunk đã bị xoá -> màn hình trắng. Offline/mạng chậm -> bản đã lưu, rồi index.html
// trong precache. Đăng ký TRƯỚC precacheAndRoute, nếu không route precache (cache-first) bắt `/` -> index.html trước.
const pages = new NetworkFirst({ cacheName: 'gs-pages', networkTimeoutSeconds: 5 });
registerRoute(
  new NavigationRoute(
    async (options) => {
      try {
        const res = await pages.handle(options);
        if (res) return res;
      } catch {
        /* offline và chưa có bản lưu -> dùng precache */
      }
      return (await matchPrecache('/index.html')) ?? Response.error();
    },
    { denylist: [/^\/api(\/|$)/] },
  ),
);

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
          try {
            await c.focus();
            // navigate() ném lỗi khi cửa sổ không do SW này điều khiển (includeUncontrolled) hoặc trình duyệt từ chối.
            if ('navigate' in c && (await (c as WindowClient).navigate(url))) return;
          } catch {
            /* mở cửa sổ mới bên dưới */
          }
          break;
        }
      }
      await self.clients.openWindow(url);
    }),
  );
});
