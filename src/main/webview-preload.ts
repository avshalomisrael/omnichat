import { ipcRenderer, webFrame } from 'electron';

// Bridge guest web Notification API back to the OmniChat host renderer safely
// while keeping contextIsolation: true enabled.
const NOTIFICATION_BRIDGE_SCRIPT = `
(() => {
  if (window.__omnichatNotificationHookInstalled) return;
  window.__omnichatNotificationHookInstalled = true;

  const OriginalNotification = window.Notification;

  function emitNotification(title, options) {
    try {
      window.postMessage(
        {
          __omnichat: 'notification',
          title: String(title || 'New Message'),
          body: options && options.body ? String(options.body) : '',
          tag: options && options.tag ? String(options.tag) : '',
        },
        '*'
      );
    } catch (_err) {
      // Ignore postMessage errors inside restricted frames
    }
  }

  class OmniChatNotification {
    constructor(title, options = {}) {
      this.title = String(title || '');
      this.body = options.body || '';
      this.icon = options.icon || '';
      this.tag = options.tag || '';
      this.data = options.data;
      this.silent = Boolean(options.silent);
      this.onclick = null;
      this.onclose = null;
      this.onerror = null;
      this.onshow = null;

      emitNotification(this.title, options);

      queueMicrotask(() => {
        if (typeof this.onshow === 'function') {
          try {
            this.onshow(new Event('show'));
          } catch (_err) {}
        }
      });
    }

    close() {
      if (typeof this.onclose === 'function') {
        try {
          this.onclose(new Event('close'));
        } catch (_err) {}
      }
    }

    addEventListener() {}
    removeEventListener() {}
    dispatchEvent() {
      return true;
    }

    static get permission() {
      return 'granted';
    }

    static requestPermission(callback) {
      if (typeof callback === 'function') {
        try {
          callback('granted');
        } catch (_err) {}
      }
      return Promise.resolve('granted');
    }
  }

  try {
    Object.defineProperty(OmniChatNotification, 'maxActions', {
      value: OriginalNotification && OriginalNotification.maxActions ? OriginalNotification.maxActions : 0,
    });
    window.Notification = OmniChatNotification;
  } catch (_err) {
    // Some pages lock window.Notification; fail gracefully
  }
})();
`;

window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  const data = event.data;
  if (data && data.__omnichat === 'notification') {
    ipcRenderer.sendToHost('omnichat-notification', {
      title: typeof data.title === 'string' ? data.title : 'New Message',
      body: typeof data.body === 'string' ? data.body : '',
      tag: typeof data.tag === 'string' ? data.tag : '',
    });
  }
});

// Install early on main frame creation
try {
  webFrame.executeJavaScript(NOTIFICATION_BRIDGE_SCRIPT, true).catch(() => {});
} catch (_err) {
  // Ignore if frame is not ready
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    webFrame.executeJavaScript(NOTIFICATION_BRIDGE_SCRIPT, true).catch(() => {});
  } catch (_err) {
    // Ignore
  }
});
