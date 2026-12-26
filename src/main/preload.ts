import { contextBridge, ipcRenderer } from 'electron';
import { AppConfig, AppInfo, ChatPlatform, NotificationSoundType, Tab } from '../shared/types';

export type MenuAction =
  | 'new-chat'
  | 'quick-switcher'
  | 'toggle-sidebar'
  | 'toggle-settings'
  | 'reload-tab'
  | 'zoom-in'
  | 'zoom-out'
  | 'zoom-reset'
  | 'toggle-dnd'
  | `switch-tab-${number}`;

export interface NotificationPayload {
  title: string;
  body: string;
  platform?: ChatPlatform;
  tabId?: string;
}

export interface PlaySoundPayload {
  soundType: NotificationSoundType;
  volume: number;
}

const subscribe = <T extends unknown[]>(
  channel: string,
  callback: (...args: T) => void
): (() => void) => {
  const listener = (_event: Electron.IpcRendererEvent, ...args: unknown[]) => {
    callback(...(args as T));
  };
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
};

export const electronAPI = {
  // App metadata
  getAppInfo: (): Promise<AppInfo> => ipcRenderer.invoke('get-app-info'),

  // Config operations
  getConfig: (): Promise<AppConfig> => ipcRenderer.invoke('get-config'),
  saveConfig: (config: AppConfig): Promise<boolean> => ipcRenderer.invoke('save-config', config),
  setTheme: (theme: 'dark' | 'light' | 'auto', resolvedTheme: 'dark' | 'light'): Promise<void> =>
    ipcRenderer.invoke('set-theme', theme, resolvedTheme),

  // Tab operations
  createTab: (
    platform: ChatPlatform,
    name: string,
    options?: { customUrl?: string; color?: string }
  ): Promise<Tab> => ipcRenderer.invoke('create-tab', platform, name, options),
  updateTab: (tabId: string, updates: Partial<Tab>): Promise<Tab | null> =>
    ipcRenderer.invoke('update-tab', tabId, updates),
  deleteTab: (tabId: string): Promise<Tab | null> => ipcRenderer.invoke('delete-tab', tabId),
  renameTab: (tabId: string, newName: string): Promise<Tab | null> =>
    ipcRenderer.invoke('rename-tab', tabId, newName),
  clearTabSession: (tabId: string): Promise<boolean> =>
    ipcRenderer.invoke('clear-tab-session', tabId),

  // Utility
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('open-external', url),

  // Notifications
  showNotification: (payload: NotificationPayload): Promise<boolean> =>
    ipcRenderer.invoke('show-notification', payload),
  isNotificationSupported: (): Promise<boolean> => ipcRenderer.invoke('is-notification-supported'),
  updateTabUnread: (tabId: string, unreadCount: number): Promise<void> =>
    ipcRenderer.invoke('update-tab-unread', tabId, unreadCount),

  // Events (all return unsubscribe functions)
  onConfigChanged: (callback: (config: AppConfig) => void) =>
    subscribe<[AppConfig]>('config-changed', callback),
  onTabUnreadUpdated: (callback: (tabId: string, unreadCount: number) => void) =>
    subscribe<[string, number]>('tab-unread-updated', callback),
  onTabRenamed: (callback: (tabId: string, newName: string) => void) =>
    subscribe<[string, string]>('tab-renamed', callback),
  onFocusTab: (callback: (tabId: string) => void) =>
    subscribe<[string]>('focus-tab', callback),
  onMenuAction: (callback: (action: MenuAction) => void) =>
    subscribe<[MenuAction]>('menu-action', callback),
  onPlayNotificationSound: (callback: (payload: PlaySoundPayload) => void) =>
    subscribe<[PlaySoundPayload]>('play-notification-sound', callback),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);

declare global {
  interface Window {
    electronAPI: typeof electronAPI;
  }
}
