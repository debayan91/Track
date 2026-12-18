try {
  importScripts('/firebase-config.js');
} catch {}

function getFirebaseConfig() {
  const globalConfig = self.__FIREBASE_CONFIG__;
  if (globalConfig && globalConfig.apiKey && globalConfig.projectId) {
    return globalConfig;
  }

  try {
    const params = new URLSearchParams(self.location.search || '');
    const raw = params.get('config');
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {}

  return globalConfig || null;
}

importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-messaging-compat.js');

const config = getFirebaseConfig();

if (config && config.apiKey && config.projectId) {
  if (firebase.apps.length === 0) {
    firebase.initializeApp(config);
  }
}

if (firebase.apps.length > 0) {
  firebase.messaging().onBackgroundMessage((payload) => {
    const data = payload?.data || {};
    const notification = payload?.notification || {};
    const title = data.title || notification.title || 'Track Checkpoint';
    const body = data.body || notification.body || '';
    const checkpointId = data.checkpointId || '';
    const date = data.date || '';
    const url = data.url || '/?view=today';
    const tag = data.tag || (checkpointId ? `checkpoint-${checkpointId}-${date}` : 'track-notification');

    return self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag,
      renotify: false,
      data: { checkpointId, date, url },
      actions: checkpointId
        ? [
            { action: 'mark_done', title: 'Mark Done' },
            { action: 'open', title: 'Open Track' }
          ]
        : []
    });
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const { checkpointId, date, url } = event.notification.data || {};

  event.waitUntil(
    (async () => {
      const windowClients = await clients.matchAll({
        type: 'window',
        includeUncontrolled: true
      });
      const existingClient = windowClients.find((client) => 'focus' in client) || windowClients[0];

      if (event.action === 'mark_done' && checkpointId) {
        if (existingClient) {
          existingClient.postMessage({
            type: 'MARK_CHECKPOINT_DONE',
            checkpointId,
            date
          });
          await existingClient.focus();
          return;
        }
        await clients.openWindow(
          '/?view=today&markDone=' +
            encodeURIComponent(checkpointId) +
            '&date=' +
            encodeURIComponent(date || '')
        );
        return;
      }

      if (existingClient) {
        existingClient.postMessage({ type: 'NAVIGATE_TODAY' });
        await existingClient.focus();
        return;
      }

      await clients.openWindow(url || '/?view=today');
    })()
  );
});
