import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  Notification,
  screen,
  session,
  shell,
  Tray,
} from 'electron';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { pathToFileURL } from 'url';
import {
  AppConfig,
  AppInfo,
  ChatPlatform,
  createDefaultNotifications,
  normalizePlatform,
  NotificationSoundType,
  PLATFORM_CONFIGS,
  PLATFORM_ORDER,
  Tab,
  WindowBounds,
} from '../shared/types';
import type { MenuAction, NotificationPayload } from './preload';

const isDev = !app.isPackaged;
const APP_ID = 'com.omnichat.app';
const CONFIG_PATH = join(app.getPath('userData'), 'config.json');

// Set app identity before ready for macOS & Windows notifications
app.setName('OmniChat');
if (process.platform === 'win32') {
  app.setAppUserModelId(APP_ID);
}

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let currentResolvedTheme: 'dark' | 'light' = 'dark';
let appConfig: AppConfig = createDefaultConfig();
const configuredPartitions = new Set<string>();

const OAUTH_ALLOWED_HOSTS = [
  'accounts.google.com',
  'appleid.apple.com',
  'login.microsoftonline.com',
  'login.live.com',
  'github.com',
  'slack.com',
  'discord.com',
  'www.facebook.com',
  'facebook.com',
  'x.com',
  'api.x.com',
  'twitter.com',
  'api.twitter.com',
];

const ALLOWED_PERMISSIONS = new Set([
  'notifications',
  'media',
  'mediaKeySystem',
  'clipboard-read',
  'clipboard-sanitized-write',
  'fullscreen',
  'display-capture',
  'openExternal',
  'pointerLock',
]);

function createDefaultConfig(): AppConfig {
  return {
    tabs: [],
    theme: 'dark',
    sidebarCollapsed: false,
    minimizeToTray: true,
    notifications: createDefaultNotifications(),
    groups: [],
  };
}

function resolveAsset(filename: string): string {
  const candidates = [
    join(process.resourcesPath, 'assets', filename),
    join(__dirname, '../../assets', filename),
    join(app.getAppPath(), 'assets', filename),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

function getCleanUserAgent(): string {
  const raw = session.defaultSession.getUserAgent();
  return raw
    .replace(/\sElectron\/[\d.]+/gi, '')
    .replace(/\sOmniChat\/[\d.]+/gi, '')
    .trim();
}

function configureSessionPartition(partition: string): void {
  if (configuredPartitions.has(partition)) return;
  configuredPartitions.add(partition);

  const ses = session.fromPartition(partition);
  ses.setUserAgent(getCleanUserAgent());

  ses.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(ALLOWED_PERMISSIONS.has(permission));
  });

  ses.setPermissionCheckHandler((_webContents, permission) => {
    return ALLOWED_PERMISSIONS.has(permission);
  });
}

function loadConfig(): AppConfig {
  const defaults = createDefaultConfig();
  try {
    if (!existsSync(CONFIG_PATH)) {
      return defaults;
    }
    const raw = readFileSync(CONFIG_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<AppConfig>;

    const defaultNotifs = createDefaultNotifications();
    const parsedNotifs = parsed.notifications;

    const mergedPlatformSettings = { ...defaultNotifs.platformSettings };
    if (parsedNotifs?.platformSettings) {
      for (const platform of PLATFORM_ORDER) {
        const entry = parsedNotifs.platformSettings[platform];
        if (entry) {
          mergedPlatformSettings[platform] = {
            enabled: entry.enabled !== false,
            sound: entry.sound !== false,
          };
        }
      }
    }

    const tabs: Tab[] = Array.isArray(parsed.tabs)
      ? parsed.tabs.map((rawTab, index) => {
          const platform = normalizePlatform(rawTab.platform);
          const fallbackUrl =
            platform === 'custom'
              ? rawTab.url && /^https?:\/\//i.test(rawTab.url)
                ? rawTab.url
                : 'https://signal.org/download'
              : PLATFORM_CONFIGS[platform].url;
          const url =
            rawTab.url && /^https?:\/\//i.test(rawTab.url) ? rawTab.url : fallbackUrl;
          return {
            ...rawTab,
            platform,
            url,
            order: typeof rawTab.order === 'number' ? rawTab.order : index,
            partition: rawTab.partition || `persist:${rawTab.id}`,
            unreadCount: 0, // Reset live badge counts on startup
          };
        })
      : [];

    const validSoundTypes: NotificationSoundType[] = ['chime', 'bell', 'pop', 'ping'];
    const rawSound = parsedNotifs?.soundType;
    const soundType: NotificationSoundType =
      rawSound && validSoundTypes.includes(rawSound) ? rawSound : 'chime';

    return {
      tabs,
      windowBounds: parsed.windowBounds,
      theme: parsed.theme === 'light' || parsed.theme === 'auto' ? parsed.theme : 'dark',
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      minimizeToTray: parsed.minimizeToTray !== false,
      groups: Array.isArray(parsed.groups) ? parsed.groups : [],
      notifications: {
        enabled: parsedNotifs?.enabled !== false,
        sound: parsedNotifs?.sound !== false,
        doNotDisturb: Boolean(parsedNotifs?.doNotDisturb),
        soundVolume:
          typeof parsedNotifs?.soundVolume === 'number'
            ? Math.max(0, Math.min(100, parsedNotifs.soundVolume))
            : 65,
        soundType,
        showPreview: parsedNotifs?.showPreview !== false,
        groupSimilar: parsedNotifs?.groupSimilar !== false,
        quietHours: {
          enabled: Boolean(parsedNotifs?.quietHours?.enabled),
          start: parsedNotifs?.quietHours?.start || '22:00',
          end: parsedNotifs?.quietHours?.end || '08:00',
        },
        platformSettings: mergedPlatformSettings,
      },
    };
  } catch (error) {
    console.error('Failed to load config, using defaults:', error);
    return defaults;
  }
}

function saveConfig(): void {
  try {
    const dir = dirname(CONFIG_PATH);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(CONFIG_PATH, JSON.stringify(appConfig, null, 2), 'utf-8');
  } catch (error) {
    console.error('Failed to save config:', error);
  }
}

function getSafeWindowBounds(saved?: WindowBounds): {
  width: number;
  height: number;
  x?: number;
  y?: number;
  isMaximized?: boolean;
} {
  const defaultBounds = { width: 1280, height: 820 };
  if (!saved) return defaultBounds;

  const width = Math.max(820, saved.width || defaultBounds.width);
  const height = Math.max(580, saved.height || defaultBounds.height);

  if (typeof saved.x === 'number' && typeof saved.y === 'number') {
    const displays = screen.getAllDisplays();
    const visible = displays.some((display) => {
      const { x, y, width: dw, height: dh } = display.workArea;
      return (
        saved.x! < x + dw - 100 &&
        saved.x! + width > x + 100 &&
        saved.y! < y + dh - 80 &&
        saved.y! + height > y + 80
      );
    });
    if (visible) {
      return { width, height, x: saved.x, y: saved.y, isMaximized: saved.isMaximized };
    }
  }

  return { width, height, isMaximized: saved.isMaximized };
}

function sendMenuAction(action: MenuAction): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (!mainWindow.isVisible()) mainWindow.show();
    mainWindow.webContents.send('menu-action', action);
  }
}

function isInQuietHours(): boolean {
  const qh = appConfig.notifications?.quietHours;
  if (!qh?.enabled) return false;

  const parseMinutes = (hhmm: string): number => {
    const [h, m] = hhmm.split(':').map((part) => parseInt(part, 10));
    if (Number.isNaN(h) || Number.isNaN(m)) return 0;
    return h * 60 + m;
  };

  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  const start = parseMinutes(qh.start || '22:00');
  const end = parseMinutes(qh.end || '08:00');

  if (start === end) return true;
  if (start > end) {
    // Overnight range e.g. 22:00 -> 08:00
    return current >= start || current < end;
  }
  // Daytime range e.g. 09:00 -> 17:00
  return current >= start && current < end;
}

function updateUnreadBadge(): void {
  const totalUnread = appConfig.tabs.reduce(
    (sum, tab) => sum + (tab.isMuted ? 0 : tab.unreadCount || 0),
    0
  );

  if (process.platform === 'darwin' || process.platform === 'linux') {
    app.setBadgeCount(totalUnread);
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setTitle(totalUnread > 0 ? `(${totalUnread}) OmniChat` : 'OmniChat');
  }

  if (tray) {
    tray.setToolTip(
      totalUnread > 0 ? `OmniChat — ${totalUnread} unread` : 'OmniChat'
    );
  }
}

function applyThemeToWindow(resolved: 'dark' | 'light'): void {
  currentResolvedTheme = resolved;
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const bgColor = resolved === 'light' ? '#f8fafc' : '#0b0f19';
  mainWindow.setBackgroundColor(bgColor);

  if (process.platform === 'win32') {
    try {
      mainWindow.setTitleBarOverlay({
        color: resolved === 'light' ? '#ffffff' : '#0f1422',
        symbolColor: resolved === 'light' ? '#0f172a' : '#e2e8f0',
        height: 40,
      });
    } catch {
      // Ignore if platform does not support titleBarOverlay
    }
  }
}

function updateTrayMenu(): void {
  if (!tray) return;
  const dnd = Boolean(appConfig.notifications?.doNotDisturb);
  const contextMenu = Menu.buildFromTemplate([
    {
      label: mainWindow?.isVisible() ? 'Hide OmniChat' : 'Show OmniChat',
      click: () => {
        if (!mainWindow) {
          createWindow();
          return;
        }
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'New Chat',
      click: () => {
        showMainWindow();
        sendMenuAction('new-chat');
      },
    },
    {
      label: 'Do Not Disturb',
      type: 'checkbox',
      checked: dnd,
      click: () => {
        sendMenuAction('toggle-dnd');
      },
    },
    { type: 'separator' },
    {
      label: 'Quit OmniChat',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(contextMenu);
}

function setupTray(): void {
  try {
    const iconFile =
      process.platform === 'darwin' ? 'tray-iconTemplate.png' : 'tray-icon.png';
    const iconPath = resolveAsset(iconFile);
    if (!existsSync(iconPath)) return;

    const image = nativeImage.createFromPath(iconPath);
    if (process.platform === 'darwin') {
      image.setTemplateImage(true);
    }

    tray = new Tray(image);
    tray.setToolTip('OmniChat');
    tray.on('click', () => {
      if (!mainWindow) {
        createWindow();
        return;
      }
      if (mainWindow.isVisible() && mainWindow.isFocused()) {
        mainWindow.hide();
      } else {
        showMainWindow();
      }
    });
    updateTrayMenu();
  } catch (error) {
    console.warn('Tray initialization skipped:', error);
  }
}

function showMainWindow(): void {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function setupMenu(): void {
  const isMac = process.platform === 'darwin';

  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: 'OmniChat',
            submenu: [
              { role: 'about' as const, label: 'About OmniChat' },
              { type: 'separator' as const },
              {
                label: 'Settings…',
                accelerator: 'CmdOrCtrl+,',
                click: () => sendMenuAction('toggle-settings'),
              },
              { type: 'separator' as const },
              { role: 'services' as const },
              { type: 'separator' as const },
              { role: 'hide' as const, label: 'Hide OmniChat' },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              {
                label: 'Quit OmniChat',
                accelerator: 'CmdOrCtrl+Q',
                click: () => {
                  isQuitting = true;
                  app.quit();
                },
              },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Chat…',
          accelerator: 'CmdOrCtrl+N',
          click: () => sendMenuAction('new-chat'),
        },
        {
          label: 'Quick Switcher…',
          accelerator: 'CmdOrCtrl+K',
          click: () => sendMenuAction('quick-switcher'),
        },
        { type: 'separator' },
        {
          label: 'Settings…',
          accelerator: 'CmdOrCtrl+,',
          click: () => sendMenuAction('toggle-settings'),
        },
        ...(!isMac
          ? [
              { type: 'separator' as const },
              {
                label: 'Quit OmniChat',
                accelerator: 'CmdOrCtrl+Q',
                click: () => {
                  isQuitting = true;
                  app.quit();
                },
              },
            ]
          : []),
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Toggle Sidebar',
          accelerator: 'CmdOrCtrl+B',
          click: () => sendMenuAction('toggle-sidebar'),
        },
        {
          label: 'Reload Active Chat',
          accelerator: 'CmdOrCtrl+R',
          click: () => sendMenuAction('reload-tab'),
        },
        { type: 'separator' },
        {
          label: 'Zoom In',
          accelerator: 'CmdOrCtrl+=',
          click: () => sendMenuAction('zoom-in'),
        },
        {
          label: 'Zoom Out',
          accelerator: 'CmdOrCtrl+-',
          click: () => sendMenuAction('zoom-out'),
        },
        {
          label: 'Reset Zoom',
          accelerator: 'CmdOrCtrl+0',
          click: () => sendMenuAction('zoom-reset'),
        },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac
          ? [{ type: 'separator' as const }, { role: 'front' as const }]
          : [{ role: 'close' as const }]),
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About OmniChat',
          click: () => sendMenuAction('toggle-settings'),
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow(): void {
  const safeBounds = getSafeWindowBounds(appConfig.windowBounds);

  const initialTheme = appConfig.theme || 'dark';
  nativeTheme.themeSource = initialTheme === 'auto' ? 'system' : initialTheme;
  currentResolvedTheme =
    initialTheme === 'auto'
      ? nativeTheme.shouldUseDarkColors
        ? 'dark'
        : 'light'
      : initialTheme;

  const isMac = process.platform === 'darwin';
  const isWin = process.platform === 'win32';
  const iconPath = resolveAsset('icon.png');

  mainWindow = new BrowserWindow({
    width: safeBounds.width,
    height: safeBounds.height,
    x: safeBounds.x,
    y: safeBounds.y,
    minWidth: 820,
    minHeight: 580,
    show: false,
    title: 'OmniChat',
    icon: existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: currentResolvedTheme === 'light' ? '#f8fafc' : '#0b0f19',
    titleBarStyle: isMac ? 'hiddenInset' : isWin ? 'hidden' : 'default',
    ...(isMac ? { trafficLightPosition: { x: 16, y: 14 } } : {}),
    ...(isWin
      ? {
          titleBarOverlay: {
            color: currentResolvedTheme === 'light' ? '#ffffff' : '#0f1422',
            symbolColor: currentResolvedTheme === 'light' ? '#0f172a' : '#e2e8f0',
            height: 40,
          },
        }
      : {}),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: join(__dirname, 'preload.js'),
      webviewTag: true,
    },
  });

  if (safeBounds.isMaximized) {
    mainWindow.maximize();
  }

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000').catch(() => {
      mainWindow?.loadFile(join(__dirname, '../renderer/index.html'));
    });
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    updateUnreadBadge();
  });

  mainWindow.on('close', (event) => {
    if (mainWindow) {
      const isMaximized = mainWindow.isMaximized();
      const bounds = mainWindow.getNormalBounds();
      appConfig.windowBounds = { ...bounds, isMaximized };
      saveConfig();
    }

    if (!isQuitting && appConfig.minimizeToTray && tray) {
      event.preventDefault();
      mainWindow?.hide();
      updateTrayMenu();
    }
  });

  mainWindow.on('show', () => updateTrayMenu());
  mainWindow.on('hide', () => updateTrayMenu());
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Forward safe external links & allow OAuth popups
function isOAuthUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return OAUTH_ALLOWED_HOSTS.some(
      (host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`)
    );
  } catch {
    return false;
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('get-app-info', (): AppInfo => {
    const preloadPath = join(__dirname, 'webview-preload.js');
    return {
      version: app.getVersion(),
      platform: process.platform,
      arch: process.arch,
      electronVersion: process.versions.electron,
      chromeVersion: process.versions.chrome,
      nodeVersion: process.versions.node,
      webviewPreloadUrl: pathToFileURL(preloadPath).href,
    };
  });

  ipcMain.handle('get-config', () => appConfig);

  ipcMain.handle('save-config', (_, config: AppConfig) => {
    appConfig = {
      ...appConfig,
      ...config,
      tabs: Array.isArray(config.tabs)
        ? config.tabs.map((tab) => ({ ...tab, platform: normalizePlatform(tab.platform) }))
        : appConfig.tabs,
    };
    saveConfig();
    updateUnreadBadge();
    updateTrayMenu();
    return true;
  });

  ipcMain.handle(
    'set-theme',
    (_, theme: 'dark' | 'light' | 'auto', resolvedTheme: 'dark' | 'light') => {
      appConfig.theme = theme;
      nativeTheme.themeSource = theme === 'auto' ? 'system' : theme;
      applyThemeToWindow(resolvedTheme);
      saveConfig();
    }
  );

  ipcMain.handle(
    'create-tab',
    (
      _,
      platform: ChatPlatform,
      name: string,
      options?: { customUrl?: string; color?: string }
    ) => {
      const normalized = normalizePlatform(platform);
      const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const partition = `persist:${id}`;
      configureSessionPartition(partition);

      let url: string = PLATFORM_CONFIGS[normalized].url;
      if (normalized === 'custom' && options?.customUrl) {
        const candidate = options.customUrl.trim();
        url = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
      }

      const newTab: Tab = {
        id,
        name: name.trim() || PLATFORM_CONFIGS[normalized].defaultName,
        platform: normalized,
        url,
        partition,
        isActive: true,
        order: appConfig.tabs.length,
        color: options?.color,
        unreadCount: 0,
        zoomFactor: 1,
        isMuted: false,
      };

      appConfig.tabs = appConfig.tabs.map((t) => ({ ...t, isActive: false }));
      appConfig.tabs.push(newTab);
      saveConfig();
      return newTab;
    }
  );

  ipcMain.handle('update-tab', (_, tabId: string, updates: Partial<Tab>) => {
    const idx = appConfig.tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return null;
    appConfig.tabs[idx] = { ...appConfig.tabs[idx], ...updates };
    saveConfig();
    updateUnreadBadge();
    return appConfig.tabs[idx];
  });

  ipcMain.handle('delete-tab', (_, tabId: string) => {
    const idx = appConfig.tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return null;
    const [deleted] = appConfig.tabs.splice(idx, 1);
    saveConfig();
    updateUnreadBadge();
    return deleted;
  });

  ipcMain.handle('rename-tab', (_, tabId: string, newName: string) => {
    const trimmed = newName.trim();
    const idx = appConfig.tabs.findIndex((t) => t.id === tabId);
    if (idx === -1 || !trimmed) return null;
    appConfig.tabs[idx].name = trimmed;
    saveConfig();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tab-renamed', tabId, trimmed);
    }
    return appConfig.tabs[idx];
  });

  ipcMain.handle('clear-tab-session', async (_, tabId: string) => {
    const tab = appConfig.tabs.find((t) => t.id === tabId);
    if (!tab) return false;
    try {
      const ses = session.fromPartition(tab.partition);
      await ses.clearStorageData();
      await ses.clearCache();
      return true;
    } catch (error) {
      console.error('Failed to clear session:', error);
      return false;
    }
  });

  ipcMain.handle('open-external', (_, url: string) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
        return shell.openExternal(url);
      }
    } catch {
      // Ignore malformed URLs
    }
  });

  ipcMain.handle('show-notification', (_, payload: NotificationPayload) => {
    const notifs = appConfig.notifications;
    if (!notifs?.enabled || notifs.doNotDisturb) return false;
    if (isInQuietHours()) return false;

    const tab = payload.tabId
      ? appConfig.tabs.find((t) => t.id === payload.tabId)
      : undefined;
    if (tab?.isMuted) return false;

    const platformKey = payload.platform || tab?.platform;
    if (platformKey && notifs.platformSettings?.[platformKey]?.enabled === false) {
      return false;
    }

    const shouldPlaySound =
      notifs.sound &&
      (platformKey
        ? notifs.platformSettings?.[platformKey]?.sound !== false
        : true);

    if (!Notification.isSupported()) return false;

    const iconPath = resolveAsset('icon.png');
    const notification = new Notification({
      title: payload.title || tab?.name || 'OmniChat',
      body: notifs.showPreview ? payload.body || 'New message received' : 'New message received',
      icon: existsSync(iconPath) ? iconPath : undefined,
      silent: true, // We synthesize crisp cross-platform sound via Web Audio in renderer
    });

    notification.on('click', () => {
      showMainWindow();
      if (payload.tabId && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('focus-tab', payload.tabId);
      }
    });

    notification.show();

    if (shouldPlaySound && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('play-notification-sound', {
        soundType: notifs.soundType || 'chime',
        volume: notifs.soundVolume ?? 65,
      });
    }

    return true;
  });

  ipcMain.handle('is-notification-supported', () => Notification.isSupported());

  ipcMain.handle('update-tab-unread', (_, tabId: string, unreadCount: number) => {
    const idx = appConfig.tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;
    const safeCount = Math.max(0, Math.floor(unreadCount || 0));
    if (appConfig.tabs[idx].unreadCount === safeCount) return;

    appConfig.tabs[idx].unreadCount = safeCount;
    updateUnreadBadge();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tab-unread-updated', tabId, safeCount);
    }
  });
}

// Single instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('web-contents-created', (_, contents) => {
    // Handle popups safely (allow OAuth/SSO popups, open regular links in default browser)
    contents.setWindowOpenHandler(({ url }) => {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          return { action: 'deny' };
        }
        if (isOAuthUrl(url)) {
          return {
            action: 'allow',
            overrideBrowserWindowOptions: {
              width: 520,
              height: 680,
              autoHideMenuBar: true,
              webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
              },
            },
          };
        }
        shell.openExternal(url);
        return { action: 'deny' };
      } catch {
        return { action: 'deny' };
      }
    });

    // Forward global OmniChat shortcuts even when focus is inside a guest <webview>
    if (contents.getType() === 'webview') {
      contents.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown') return;
        const mod = process.platform === 'darwin' ? input.meta : input.control;
        if (!mod || input.alt) return;

        const key = input.key.toLowerCase();
        if (key === 'k') {
          event.preventDefault();
          sendMenuAction('quick-switcher');
        } else if (key === 'b') {
          event.preventDefault();
          sendMenuAction('toggle-sidebar');
        } else if (key === 'n' && !input.shift) {
          event.preventDefault();
          sendMenuAction('new-chat');
        } else if (key === ',') {
          event.preventDefault();
          sendMenuAction('toggle-settings');
        } else if (key === 'r' && !input.shift) {
          event.preventDefault();
          sendMenuAction('reload-tab');
        } else if (key >= '1' && key <= '9' && !input.shift) {
          event.preventDefault();
          sendMenuAction(`switch-tab-${parseInt(key, 10)}`);
        }
      });
    }
  });

  app.whenReady().then(() => {
    app.userAgentFallback = getCleanUserAgent();
    appConfig = loadConfig();

    // Pre-configure default and all saved tab sessions
    configureSessionPartition('persist:default');
    for (const tab of appConfig.tabs) {
      configureSessionPartition(tab.partition);
    }

    registerIpcHandlers();
    setupMenu();
    setupTray();
    createWindow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && (!tray || isQuitting)) {
      app.quit();
    }
  });

  app.on('activate', () => {
    showMainWindow();
  });
}
