// Runs in the parent's browser, also when the page is closed. It only shows the alert and opens the page.
self.addEventListener("push", (event) => {
  const { title, body, language, url } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, { body, lang: language, dir: language === "ur" ? "rtl" : "ltr", icon: "/alert-icon.png", tag: url, renotify: true, data: url }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data));
});
