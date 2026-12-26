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

export interface ElectronAPI {
  getAppInfo: () => Promise<AppInfo>;
  getConfig: () => Promise<AppConfig>;
  saveConfig: (config: AppConfig) => Promise<boolean>;
  setTheme: (theme: 'dark' | 'light' | 'auto', resolvedTheme: 'dark' | 'light') => Promise<void>;
  createTab: (
    platform: ChatPlatform,
    name: string,
    options?: { customUrl?: string; color?: string }
  ) => Promise<Tab>;
  updateTab: (tabId: string, updates: Partial<Tab>) => Promise<Tab | null>;
  deleteTab: (tabId: string) => Promise<Tab | null>;
  renameTab: (tabId: string, newName: string) => Promise<Tab | null>;
  clearTabSession: (tabId: string) => Promise<boolean>;
  openExternal: (url: string) => Promise<void>;
  showNotification: (payload: NotificationPayload) => Promise<boolean>;
  isNotificationSupported: () => Promise<boolean>;
  updateTabUnread: (tabId: string, unreadCount: number) => Promise<void>;
  onConfigChanged: (callback: (config: AppConfig) => void) => () => void;
  onTabUnreadUpdated: (callback: (tabId: string, unreadCount: number) => void) => () => void;
  onTabRenamed: (callback: (tabId: string, newName: string) => void) => () => void;
  onFocusTab: (callback: (tabId: string) => void) => () => void;
  onMenuAction: (callback: (action: MenuAction) => void) => () => void;
  onPlayNotificationSound: (callback: (payload: PlaySoundPayload) => void) => () => void;
}

export interface WebviewElement extends HTMLElement {
  src: string;
  partition: string;
  preload?: string;
  allowpopups?: boolean;
  reload(): void;
  reloadIgnoringCache(): void;
  goBack(): void;
  goForward(): void;
  canGoBack(): boolean;
  canGoForward(): boolean;
  getURL(): string;
  getTitle(): string;
  setZoomFactor(factor: number): void;
  getZoomFactor(): number;
  setAudioMuted(muted: boolean): void;
  isAudioMuted(): boolean;
  stop(): void;
  openDevTools(): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
