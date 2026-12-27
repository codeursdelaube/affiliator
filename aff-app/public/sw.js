// Affiliator Service Worker — Notifications Web Push (PWA)

self.addEventListener("push", (event) => {
  if (!event.data) return;
  let data = { title: "Affiliator", body: "", href: "/" };
  try {
    const parsed = event.data.json();
    data = {
      title: typeof parsed.title === "string" ? parsed.title : "Affiliator",
      body: typeof parsed.body === "string" ? parsed.body : "",
      href: typeof parsed.href === "string" && parsed.href.startsWith("/") ? parsed.href : "/",
    };
  } catch {
    data.body = event.data.text();
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icon/192",
      badge: "/icon/192",
      data: { href: data.href },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = (event.notification.data && event.notification.data.href) || "/";
  const target = new URL(href, self.location.origin).toString();

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client && client.url.startsWith(self.location.origin)) {
          return client.focus().then((focused) => {
            if (focused && "navigate" in focused) return focused.navigate(target);
            return focused;
          });
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
      return undefined;
    }),
  );
});
