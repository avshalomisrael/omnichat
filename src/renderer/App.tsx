import { useState, useEffect, useCallback, useRef } from 'react';
import {
  AppConfig,
  AppInfo,
  ChatPlatform,
  createDefaultNotifications,
  PLATFORM_CONFIGS,
  Tab,
} from '../shared/types';
import { Sidebar } from './components/Sidebar';
import { WebViewContainer, WebViewHandle } from './components/WebViewContainer';
import { AddTabModal } from './components/AddTabModal';
import { QuickSwitcher } from './components/QuickSwitcher';
import { Settings } from './components/Settings';
import { OmniChatLogo } from './components/OmniChatLogo';
import { PlatformIcon } from './components/PlatformIcon';
import { playNotificationSound } from './utils/sound';
import './App.css';

const QUICK_ADD_PLATFORMS: ChatPlatform[] = [
  'whatsapp',
  'telegram',
  'discord',
  'slack',
  'messenger',
  'matrix',
];

function createEmptyConfig(): AppConfig {
  return {
    tabs: [],
    theme: 'dark',
    sidebarCollapsed: false,
    minimizeToTray: true,
    notifications: createDefaultNotifications(),
    groups: [],
  };
}

function resolveTheme(theme: 'dark' | 'light' | 'auto'): 'dark' | 'light' {
  if (theme === 'auto') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return theme;
}

function App() {
  const [config, setConfig] = useState<AppConfig>(createEmptyConfig);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isQuickSwitcherOpen, setIsQuickSwitcherOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const webviewRef = useRef<WebViewHandle | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const configRef = useRef<AppConfig>(config);
  const activeTabIdRef = useRef<string | null>(activeTabId);

  configRef.current = config;
  activeTabIdRef.current = activeTabId;

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Load initial config & app info
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [info, loaded] = await Promise.all([
          window.electronAPI.getAppInfo(),
          window.electronAPI.getConfig(),
        ]);
        if (!mounted) return;
        setAppInfo(info);
        const normalized: AppConfig = {
          ...createEmptyConfig(),
          ...loaded,
          notifications: {
            ...createDefaultNotifications(),
            ...(loaded.notifications || {}),
          },
        };
        setConfig(normalized);

        if (normalized.tabs.length > 0) {
          const active = normalized.tabs.find((t) => t.isActive) || normalized.tabs[0];
          setActiveTabId(active.id);
        }
      } catch (error) {
        console.error('Failed to initialize OmniChat:', error);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Apply theme & react to OS theme changes when set to 'auto'
  useEffect(() => {
    const mode = config.theme || 'dark';
    const apply = () => {
      const resolved = resolveTheme(mode);
      document.documentElement.setAttribute('data-theme', resolved);
      window.electronAPI.setTheme(mode, resolved).catch(() => {});
    };
    apply();

    if (mode !== 'auto') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [config.theme]);

  const persistConfig = useCallback(async (updater: (prev: AppConfig) => AppConfig) => {
    let nextConfig!: AppConfig;
    setConfig((prev) => {
      nextConfig = updater(prev);
      return nextConfig;
    });
    try {
      await window.electronAPI.saveConfig(nextConfig);
    } catch (error) {
      console.error('Failed to save config:', error);
    }
  }, []);

  const switchTab = useCallback(
    (tabId: string) => {
      if (tabId === activeTabIdRef.current) return;
      setActiveTabId(tabId);
      persistConfig((prev) => ({
        ...prev,
        tabs: prev.tabs.map((t) => ({ ...t, isActive: t.id === tabId })),
      }));
    },
    [persistConfig]
  );

  const createTab = useCallback(
    async (
      platform: ChatPlatform,
      name: string,
      options?: { customUrl?: string; color?: string }
    ) => {
      try {
        const newTab = await window.electronAPI.createTab(platform, name, options);
        setConfig((prev) => ({
          ...prev,
          tabs: [...prev.tabs.map((t) => ({ ...t, isActive: false })), newTab],
        }));
        setActiveTabId(newTab.id);
        setIsAddModalOpen(false);
        showToast(`Added ${newTab.name}`);
      } catch (error) {
        console.error('Failed to create tab:', error);
      }
    },
    [showToast]
  );

  const deleteTab = useCallback(
    async (tabId: string) => {
      try {
        const deleted = await window.electronAPI.deleteTab(tabId);
        if (!deleted) return;
        setConfig((prev) => {
          const remaining = prev.tabs.filter((t) => t.id !== tabId);
          if (activeTabIdRef.current === tabId) {
            const nextActive = remaining[0]?.id || null;
            setActiveTabId(nextActive);
            return {
              ...prev,
              tabs: remaining.map((t) => ({ ...t, isActive: t.id === nextActive })),
            };
          }
          return { ...prev, tabs: remaining };
        });
        showToast(`Removed ${deleted.name}`);
      } catch (error) {
        console.error('Failed to delete tab:', error);
      }
    },
    [showToast]
  );

  const updateTabField = useCallback(
    async (tabId: string, updates: Partial<Tab>) => {
      setConfig((prev) => ({
        ...prev,
        tabs: prev.tabs.map((t) => (t.id === tabId ? { ...t, ...updates } : t)),
      }));
      await window.electronAPI.updateTab(tabId, updates);
    },
    []
  );

  const reorderTabs = useCallback(
    (fromId: string, toId: string) => {
      persistConfig((prev) => {
        const sorted = [...prev.tabs].sort((a, b) => {
          if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
          return a.order - b.order;
        });
        const fromIdx = sorted.findIndex((t) => t.id === fromId);
        const toIdx = sorted.findIndex((t) => t.id === toId);
        if (fromIdx === -1 || toIdx === -1) return prev;
        const [moved] = sorted.splice(fromIdx, 1);
        sorted.splice(toIdx, 0, moved);
        const orderMap = new Map(sorted.map((t, i) => [t.id, i]));
        return {
          ...prev,
          tabs: prev.tabs.map((t) => ({ ...t, order: orderMap.get(t.id) ?? t.order })),
        };
      });
    },
    [persistConfig]
  );

  const togglePinTab = useCallback(
    (tabId: string) => {
      const tab = configRef.current.tabs.find((t) => t.id === tabId);
      if (tab) updateTabField(tabId, { isPinned: !tab.isPinned });
    },
    [updateTabField]
  );

  const toggleMuteTab = useCallback(
    (tabId: string) => {
      const tab = configRef.current.tabs.find((t) => t.id === tabId);
      if (!tab) return;
      const next = !tab.isMuted;
      updateTabField(tabId, { isMuted: next });
      showToast(next ? `Muted ${tab.name}` : `Unmuted ${tab.name}`);
    },
    [updateTabField, showToast]
  );

  const clearTabSession = useCallback(
    async (tabId: string) => {
      const tab = configRef.current.tabs.find((t) => t.id === tabId);
      if (!tab) return;
      const ok = await window.electronAPI.clearTabSession(tabId);
      if (ok) {
        webviewRef.current?.reloadTab(tabId);
        showToast(`Cleared session for ${tab.name}`);
      }
    },
    [showToast]
  );

  const renameTab = useCallback(
    async (tabId: string, newName: string) => {
      const updated = await window.electronAPI.renameTab(tabId, newName);
      if (updated) {
        setConfig((prev) => ({
          ...prev,
          tabs: prev.tabs.map((t) => (t.id === tabId ? { ...t, name: updated.name } : t)),
        }));
      }
    },
    []
  );

  const toggleSidebar = useCallback(() => {
    persistConfig((prev) => ({ ...prev, sidebarCollapsed: !prev.sidebarCollapsed }));
  }, [persistConfig]);

  const toggleDnd = useCallback(() => {
    persistConfig((prev) => {
      const current = prev.notifications || createDefaultNotifications();
      const nextDnd = !current.doNotDisturb;
      showToast(nextDnd ? 'Do Not Disturb enabled' : 'Do Not Disturb disabled');
      return {
        ...prev,
        notifications: { ...current, doNotDisturb: nextDnd },
      };
    });
  }, [persistConfig, showToast]);

  // Subscribe to main-process events cleanly with unsubscribes
  useEffect(() => {
    const unsubUnread = window.electronAPI.onTabUnreadUpdated((tabId, unreadCount) => {
      setConfig((prev) => ({
        ...prev,
        tabs: prev.tabs.map((t) => (t.id === tabId ? { ...t, unreadCount } : t)),
      }));
    });

    const unsubFocus = window.electronAPI.onFocusTab((tabId) => {
      switchTab(tabId);
    });

    const unsubSound = window.electronAPI.onPlayNotificationSound((payload) => {
      playNotificationSound(payload.soundType, payload.volume);
    });

    const unsubMenu = window.electronAPI.onMenuAction((action) => {
      if (action === 'new-chat') setIsAddModalOpen(true);
      else if (action === 'quick-switcher') setIsQuickSwitcherOpen((o) => !o);
      else if (action === 'toggle-sidebar') toggleSidebar();
      else if (action === 'toggle-settings') setIsSettingsOpen((o) => !o);
      else if (action === 'toggle-dnd') toggleDnd();
      else if (action === 'reload-tab' && activeTabIdRef.current) {
        webviewRef.current?.reloadTab(activeTabIdRef.current);
      } else if (action === 'zoom-in' && activeTabIdRef.current) {
        webviewRef.current?.zoomTab(activeTabIdRef.current, 0.1);
      } else if (action === 'zoom-out' && activeTabIdRef.current) {
        webviewRef.current?.zoomTab(activeTabIdRef.current, -0.1);
      } else if (action === 'zoom-reset' && activeTabIdRef.current) {
        webviewRef.current?.zoomTab(activeTabIdRef.current, 'reset');
      } else if (action.startsWith('switch-tab-')) {
        const idx = parseInt(action.replace('switch-tab-', ''), 10) - 1;
        const sorted = [...configRef.current.tabs].sort((a, b) => {
          if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
          return a.order - b.order;
        });
        if (sorted[idx]) switchTab(sorted[idx].id);
      }
    });

    return () => {
      unsubUnread();
      unsubFocus();
      unsubSound();
      unsubMenu();
    };
  }, [switchTab, toggleSidebar, toggleDnd]);

  // Global keyboard shortcuts when renderer itself has focus
  useEffect(() => {
    const isMac = appInfo?.platform === 'darwin';
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = isMac ? e.metaKey : e.ctrlKey;
      if (!mod || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        setIsQuickSwitcherOpen((o) => !o);
      } else if (key === 'n' && !e.shiftKey) {
        e.preventDefault();
        setIsAddModalOpen(true);
      } else if (key === 'b') {
        e.preventDefault();
        toggleSidebar();
      } else if (key === ',') {
        e.preventDefault();
        setIsSettingsOpen((o) => !o);
      } else if (key >= '1' && key <= '9') {
        e.preventDefault();
        const idx = parseInt(key, 10) - 1;
        const sorted = [...configRef.current.tabs].sort((a, b) => {
          if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
          return a.order - b.order;
        });
        if (sorted[idx]) switchTab(sorted[idx].id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appInfo?.platform, switchTab, toggleSidebar]);

  const isMac = appInfo ? appInfo.platform === 'darwin' : navigator.userAgent.includes('Mac');
  const isWin = appInfo ? appInfo.platform === 'win32' : navigator.userAgent.includes('Win');
  const modLabel = isMac ? '⌘' : 'Ctrl';

  return (
    <div className="app">
      <Sidebar
        tabs={config.tabs}
        activeTabId={activeTabId}
        collapsed={Boolean(config.sidebarCollapsed)}
        doNotDisturb={Boolean(config.notifications?.doNotDisturb)}
        isMac={isMac}
        onToggleCollapse={toggleSidebar}
        onToggleDnd={toggleDnd}
        onTabClick={switchTab}
        onTabClose={deleteTab}
        onAddTab={() => setIsAddModalOpen(true)}
        onTabReorder={reorderTabs}
        onTabPin={togglePinTab}
        onTabMute={toggleMuteTab}
        onTabReload={(id) => webviewRef.current?.reloadTab(id)}
        onTabClearSession={clearTabSession}
        onTabColor={(id, color) => updateTabField(id, { color })}
        onTabRename={renameTab}
        onSettingsClick={() => setIsSettingsOpen(true)}
        onQuickSwitcherClick={() => setIsQuickSwitcherOpen(true)}
      />

      <main className="content">
        {config.tabs.length > 0 ? (
          <WebViewContainer
            ref={webviewRef}
            tabs={config.tabs}
            activeTabId={activeTabId}
            preloadUrl={appInfo?.webviewPreloadUrl || ''}
            isWin={isWin}
            sidebarCollapsed={Boolean(config.sidebarCollapsed)}
            onToggleSidebar={toggleSidebar}
            onToggleMute={toggleMuteTab}
            onZoomChange={(id, zoomFactor) => updateTabField(id, { zoomFactor })}
          />
        ) : (
          <div className="empty-state">
            <div className="empty-state-drag" />
            <OmniChatLogo size={76} className="empty-state-logo" />
            <h2>Welcome to OmniChat</h2>
            <p className="empty-state-subtitle">
              All your messengers in one fast, private desktop workspace. Every tab stays signed in with its own isolated session.
            </p>

            <div className="quick-add-grid">
              {QUICK_ADD_PLATFORMS.map((platform) => (
                <button
                  key={platform}
                  type="button"
                  className="quick-add-card"
                  onClick={() => createTab(platform, PLATFORM_CONFIGS[platform].defaultName)}
                >
                  <PlatformIcon platform={platform} size={24} />
                  <span>{PLATFORM_CONFIGS[platform].name}</span>
                </button>
              ))}
            </div>

            <div className="empty-state-actions">
              <button className="btn btn-primary" onClick={() => setIsAddModalOpen(true)}>
                + Add Custom or More Platforms
              </button>
            </div>

            <div className="empty-state-hints">
              <span><kbd>{modLabel}</kbd>+<kbd>N</kbd> New chat</span>
              <span><kbd>{modLabel}</kbd>+<kbd>K</kbd> Quick switch</span>
              <span><kbd>{modLabel}</kbd>+<kbd>1</kbd>–<kbd>9</kbd> Jump to tab</span>
              <span><kbd>{modLabel}</kbd>+<kbd>B</kbd> Toggle rail</span>
            </div>
          </div>
        )}
      </main>

      <AddTabModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddTab={createTab}
      />

      <QuickSwitcher
        tabs={config.tabs}
        activeTabId={activeTabId}
        isOpen={isQuickSwitcherOpen}
        onClose={() => setIsQuickSwitcherOpen(false)}
        onTabSelect={switchTab}
      />

      <Settings
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        config={config}
        appInfo={appInfo}
        onConfigUpdate={(next) => {
          persistConfig(() => next);
          showToast('Settings saved');
        }}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

export default App;
