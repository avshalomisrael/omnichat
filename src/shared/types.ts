export type ChatPlatform =
  | 'whatsapp'
  | 'telegram'
  | 'discord'
  | 'slack'
  | 'messenger'
  | 'matrix'
  | 'teams'
  | 'gchat'
  | 'x'
  | 'custom';

export interface Tab {
  id: string;
  name: string;
  platform: ChatPlatform;
  url: string;
  partition: string;
  isActive: boolean;
  order: number;
  isPinned?: boolean;
  isMuted?: boolean;
  color?: string;
  unreadCount?: number;
  zoomFactor?: number;
  groupId?: string;
}

export interface TabGroup {
  id: string;
  name: string;
  color: string;
  collapsed?: boolean;
}

export type NotificationSoundType = 'chime' | 'bell' | 'pop' | 'ping';

export interface PlatformNotificationSettings {
  enabled: boolean;
  sound: boolean;
}

export interface QuietHoursConfig {
  enabled: boolean;
  start: string; // HH:MM
  end: string;   // HH:MM
}

export interface NotificationConfig {
  enabled: boolean;
  sound: boolean;
  doNotDisturb: boolean;
  soundVolume: number; // 0-100
  soundType: NotificationSoundType;
  showPreview: boolean;
  groupSimilar: boolean;
  quietHours: QuietHoursConfig;
  platformSettings: Partial<Record<ChatPlatform, PlatformNotificationSettings>>;
}

export interface WindowBounds {
  width: number;
  height: number;
  x?: number;
  y?: number;
  isMaximized?: boolean;
}

export interface AppConfig {
  tabs: Tab[];
  windowBounds?: WindowBounds;
  theme?: 'dark' | 'light' | 'auto';
  sidebarCollapsed?: boolean;
  minimizeToTray?: boolean;
  notifications?: NotificationConfig;
  groups?: TabGroup[];
}

export interface AppInfo {
  version: string;
  platform: NodeJS.Platform;
  arch: string;
  electronVersion: string;
  chromeVersion: string;
  nodeVersion: string;
  webviewPreloadUrl: string;
}

export interface PlatformConfig {
  name: string;
  defaultName: string;
  url: string;
  color: string;
  description: string;
}

export const PLATFORM_ORDER: ChatPlatform[] = [
  'whatsapp',
  'telegram',
  'discord',
  'slack',
  'messenger',
  'matrix',
  'teams',
  'gchat',
  'x',
  'custom',
];

export const PLATFORM_CONFIGS: Record<ChatPlatform, PlatformConfig> = {
  whatsapp: {
    name: 'WhatsApp',
    defaultName: 'WhatsApp',
    url: 'https://web.whatsapp.com/',
    color: '#25D366',
    description: 'WhatsApp Web messaging',
  },
  telegram: {
    name: 'Telegram',
    defaultName: 'Telegram',
    url: 'https://web.telegram.org/k/',
    color: '#2AABEE',
    description: 'Telegram Web (K)',
  },
  discord: {
    name: 'Discord',
    defaultName: 'Discord',
    url: 'https://discord.com/channels/@me',
    color: '#5865F2',
    description: 'Servers, DMs & voice',
  },
  slack: {
    name: 'Slack',
    defaultName: 'Slack',
    url: 'https://app.slack.com/client',
    color: '#E01E5A',
    description: 'Team workspaces',
  },
  messenger: {
    name: 'Messenger',
    defaultName: 'Messenger',
    url: 'https://www.messenger.com/',
    color: '#0084FF',
    description: 'Facebook Messenger',
  },
  matrix: {
    name: 'Matrix',
    defaultName: 'Element',
    url: 'https://app.element.io/',
    color: '#0DBD8B',
    description: 'Element / Matrix client',
  },
  teams: {
    name: 'Teams',
    defaultName: 'Teams',
    url: 'https://teams.microsoft.com/',
    color: '#6264A7',
    description: 'Microsoft Teams Web',
  },
  gchat: {
    name: 'Google Chat',
    defaultName: 'Google Chat',
    url: 'https://chat.google.com/',
    color: '#00AC47',
    description: 'Google Workspace Chat',
  },
  x: {
    name: 'X Messages',
    defaultName: 'X DMs',
    url: 'https://x.com/messages',
    color: '#94A3B8',
    description: 'Direct messages on X',
  },
  custom: {
    name: 'Custom URL',
    defaultName: 'Web Chat',
    url: 'https://',
    color: '#38BDF8',
    description: 'Any web chat or app URL',
  },
};

export const TAB_ACCENT_COLORS = [
  '#22D3EE',
  '#38BDF8',
  '#6366F1',
  '#A855F7',
  '#EC4899',
  '#F43F5E',
  '#F59E0B',
  '#10B981',
] as const;

export function createDefaultNotifications(): NotificationConfig {
  const platformSettings: Partial<Record<ChatPlatform, PlatformNotificationSettings>> = {};
  for (const platform of PLATFORM_ORDER) {
    platformSettings[platform] = { enabled: true, sound: true };
  }
  return {
    enabled: true,
    sound: true,
    doNotDisturb: false,
    soundVolume: 65,
    soundType: 'chime',
    showPreview: true,
    groupSimilar: true,
    quietHours: {
      enabled: false,
      start: '22:00',
      end: '08:00',
    },
    platformSettings,
  };
}

export function normalizePlatform(platform: string): ChatPlatform {
  if (platform in PLATFORM_CONFIGS) {
    return platform as ChatPlatform;
  }
  // Gracefully map legacy 'signal' or unknown platforms to 'custom'
  return 'custom';
}

export function extractUnreadFromTitle(title: string): number {
  if (!title) return 0;
  // Matches "(3) WhatsApp", "[12] Slack", "• (5) Discord"
  const parenMatch = title.match(/[(\[](\d+)\+?[)\]]/);
  if (parenMatch) {
    const num = parseInt(parenMatch[1], 10);
    if (!Number.isNaN(num) && num >= 0) return num;
  }
  // Matches leading bullet indicator on Discord/Slack
  if (/^[•●]\s/.test(title.trim())) {
    return 1;
  }
  return 0;
}
