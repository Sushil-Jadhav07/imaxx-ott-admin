/* Staff push for the IMAXX admin dashboard. The server sends data-only Firebase
 * messages ({ type: "staff", title, body, link, tag }); this shows them and
 * opens `link` (a dashboard path) in an open dashboard tab, or a new one. */
/* global self, URL */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = {}; }
  const d = payload.data ?? payload;
  const title = d.title || payload.notification?.title || "IMAXX admin";
  event.waitUntil(self.registration.showNotification(title, {
    body: d.body || payload.notification?.body || "",
    icon: "/icon.png",
    badge: "/icon.png",
    tag: d.tag || undefined,
    renotify: Boolean(d.tag),
    data: { link: typeof d.link === "string" && d.link.startsWith("/") ? d.link : "/" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.link ?? "/", self.location.origin).href;
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const tab = tabs.find((c) => new URL(c.url).origin === self.location.origin);
    if (tab) { await tab.focus(); return tab.navigate(url).catch(() => self.clients.openWindow(url)); }
    return self.clients.openWindow(url);
  })());
});
