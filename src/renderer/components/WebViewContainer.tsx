import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { extractUnreadFromTitle, PLATFORM_CONFIGS, Tab } from '../../shared/types';
import { WebviewElement } from '../electron';
import { PlatformIcon } from './PlatformIcon';
import './WebViewContainer.css';

export interface WebViewHandle {
  reloadTab: (tabId: string) => void;
  zoomTab: (tabId: string, delta: number | 'reset') => void;
}

interface WebViewPaneProps {
  tab: Tab;
  isActive: boolean;
  preloadUrl: string;
  registerRef: (tabId: string, el: WebviewElement | null) => void;
  onLoadingChange: (tabId: string, loading: boolean) => void;
}

const WebViewPane: React.FC<WebViewPaneProps> = ({
  tab,
  isActive,
  preloadUrl,
  registerRef,
  onLoadingChange,
}) => {
  const ref = useRef<WebviewElement | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const webview = ref.current;
    registerRef(tab.id, webview);
    if (!webview) return;

    const handleStartLoading = () => {
      setLoadError(null);
      onLoadingChange(tab.id, true);
    };

    const handleStopLoading = () => {
      onLoadingChange(tab.id, false);
    };

    const handleFinishLoad = () => {
      setHasLoadedOnce(true);
      onLoadingChange(tab.id, false);
      try {
        if (tab.zoomFactor && tab.zoomFactor !== 1) {
          webview.setZoomFactor(tab.zoomFactor);
        }
        webview.setAudioMuted(Boolean(tab.isMuted));
      } catch {
        // Ignore if guest frame isn't ready
      }
    };

    const handleFailLoad = (rawEvent: Event) => {
      const event = rawEvent as Event & {
        errorCode: number;
        errorDescription: string;
        isMainFrame: boolean;
      };
      // Ignore aborted navigations (-3) and subframe errors
      if (!event.isMainFrame || event.errorCode === -3) return;
      onLoadingChange(tab.id, false);
      setLoadError(event.errorDescription || `Connection error (${event.errorCode})`);
    };

    const handleTitleUpdated = (rawEvent: Event) => {
      const event = rawEvent as Event & { title: string };
      const count = extractUnreadFromTitle(event.title);
      window.electronAPI.updateTabUnread(tab.id, count);
    };

    const handleIpcMessage = (rawEvent: Event) => {
      const event = rawEvent as Event & { channel: string; args: unknown[] };
      if (event.channel === 'omnichat-notification' && event.args[0]) {
        const payload = event.args[0] as { title?: string; body?: string };
        if (!tab.isMuted) {
          window.electronAPI.showNotification({
            title: payload.title || `${tab.name} — ${PLATFORM_CONFIGS[tab.platform].name}`,
            body: payload.body || 'New message received',
            platform: tab.platform,
            tabId: tab.id,
          });
        }
      }
    };

    webview.addEventListener('did-start-loading', handleStartLoading);
    webview.addEventListener('did-stop-loading', handleStopLoading);
    webview.addEventListener('did-finish-load', handleFinishLoad);
    webview.addEventListener('did-fail-load', handleFailLoad);
    webview.addEventListener('page-title-updated', handleTitleUpdated);
    webview.addEventListener('ipc-message', handleIpcMessage);

    return () => {
      registerRef(tab.id, null);
      webview.removeEventListener('did-start-loading', handleStartLoading);
      webview.removeEventListener('did-stop-loading', handleStopLoading);
      webview.removeEventListener('did-finish-load', handleFinishLoad);
      webview.removeEventListener('did-fail-load', handleFailLoad);
      webview.removeEventListener('page-title-updated', handleTitleUpdated);
      webview.removeEventListener('ipc-message', handleIpcMessage);
    };
  }, [tab.id, tab.platform, tab.name, tab.isMuted, tab.zoomFactor, registerRef, onLoadingChange]);

  // Sync mute state immediately when toggled
  useEffect(() => {
    const webview = ref.current;
    if (!webview || !hasLoadedOnce) return;
    try {
      webview.setAudioMuted(Boolean(tab.isMuted));
    } catch {
      // Ignore
    }
  }, [tab.isMuted, hasLoadedOnce]);

  // Sync zoom factor immediately when changed
  useEffect(() => {
    const webview = ref.current;
    if (!webview || !hasLoadedOnce) return;
    try {
      webview.setZoomFactor(tab.zoomFactor || 1);
    } catch {
      // Ignore
    }
  }, [tab.zoomFactor, hasLoadedOnce]);

  return (
    <div className={`webview-pane ${isActive ? 'active' : 'hidden'}`}>
      {!hasLoadedOnce && !loadError && (
        <div className="loading-overlay">
          <PlatformIcon platform={tab.platform} size={44} />
          <div className="spinner" />
          <div className="loading-text">Connecting to {tab.name}…</div>
        </div>
      )}

      {loadError && (
        <div className="error-overlay">
          <PlatformIcon platform={tab.platform} size={44} />
          <h3>Unable to load {tab.name}</h3>
          <p>{loadError}</p>
          <p className="error-url">{tab.url}</p>
          <div className="error-actions">
            <button
              className="btn btn-primary"
              onClick={() => {
                setLoadError(null);
                ref.current?.reload();
              }}
            >
              Try Again
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => window.electronAPI.openExternal(tab.url)}
            >
              Open in Browser
            </button>
          </div>
        </div>
      )}

      <webview
        ref={(el) => {
          ref.current = el as unknown as WebviewElement | null;
        }}
        src={tab.url}
        partition={tab.partition}
        preload={preloadUrl || undefined}
        allowpopups={true}
        webpreferences="contextIsolation=true, sandbox=true"
        className="webview"
      />
    </div>
  );
};

interface WebViewContainerProps {
  tabs: Tab[];
  activeTabId: string | null;
  preloadUrl: string;
  isWin: boolean;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onToggleMute: (tabId: string) => void;
  onZoomChange: (tabId: string, zoomFactor: number) => void;
}

export const WebViewContainer = React.forwardRef<WebViewHandle, WebViewContainerProps>(
  (
    {
      tabs,
      activeTabId,
      preloadUrl,
      isWin,
      sidebarCollapsed,
      onToggleSidebar,
      onToggleMute,
      onZoomChange,
    },
    forwardedRef
  ) => {
    const webviewsRef = useRef<Map<string, WebviewElement>>(new Map());
    const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});

    const registerRef = React.useCallback((tabId: string, el: WebviewElement | null) => {
      if (el) {
        webviewsRef.current.set(tabId, el);
      } else {
        webviewsRef.current.delete(tabId);
      }
    }, []);

    const handleLoadingChange = React.useCallback((tabId: string, loading: boolean) => {
      setLoadingMap((prev) => (prev[tabId] === loading ? prev : { ...prev, [tabId]: loading }));
    }, []);

    const reloadTab = React.useCallback((tabId: string) => {
      webviewsRef.current.get(tabId)?.reload();
    }, []);

    const zoomTab = React.useCallback(
      (tabId: string, delta: number | 'reset') => {
        const target = tabs.find((t) => t.id === tabId);
        const current = target?.zoomFactor || 1;
        const next =
          delta === 'reset'
            ? 1
            : Math.round(Math.max(0.6, Math.min(1.8, current + delta)) * 10) / 10;
        onZoomChange(tabId, next);
      },
      [tabs, onZoomChange]
    );

    useImperativeHandle(forwardedRef, () => ({ reloadTab, zoomTab }), [reloadTab, zoomTab]);

    const activeTab = tabs.find((t) => t.id === activeTabId) || null;
    const isActiveLoading = activeTab ? Boolean(loadingMap[activeTab.id]) : false;

    const handleOpenExternal = () => {
      if (!activeTab) return;
      const wv = webviewsRef.current.get(activeTab.id);
      const currentUrl = wv ? wv.getURL() || activeTab.url : activeTab.url;
      window.electronAPI.openExternal(currentUrl);
    };

    return (
      <div className="webview-shell">
        {activeTab && (
          <header className={`chat-toolbar ${isWin ? 'win-overlay-pad' : ''}`}>
            <div className="toolbar-left">
              {sidebarCollapsed && (
                <button
                  className="toolbar-btn"
                  onClick={onToggleSidebar}
                  title="Expand sidebar"
                >
                  ☰
                </button>
              )}
              <PlatformIcon platform={activeTab.platform} size={20} />
              <span className="toolbar-title">{activeTab.name}</span>
              <span className="toolbar-platform">
                {PLATFORM_CONFIGS[activeTab.platform].name}
              </span>
              {activeTab.isMuted && <span className="toolbar-badge">Muted</span>}
            </div>

            <div className="toolbar-actions">
              <button
                className="toolbar-btn"
                onClick={() => webviewsRef.current.get(activeTab.id)?.goBack()}
                title="Back"
              >
                ←
              </button>
              <button
                className="toolbar-btn"
                onClick={() => webviewsRef.current.get(activeTab.id)?.goForward()}
                title="Forward"
              >
                →
              </button>
              <button
                className={`toolbar-btn ${isActiveLoading ? 'spinning' : ''}`}
                onClick={() => reloadTab(activeTab.id)}
                title="Reload"
              >
                ↻
              </button>

              <span className="toolbar-sep" />

              <button
                className="toolbar-btn"
                onClick={() => zoomTab(activeTab.id, -0.1)}
                title="Zoom out"
              >
                −
              </button>
              <button
                className="toolbar-zoom-readout"
                onClick={() => zoomTab(activeTab.id, 'reset')}
                title="Reset zoom"
              >
                {Math.round((activeTab.zoomFactor || 1) * 100)}%
              </button>
              <button
                className="toolbar-btn"
                onClick={() => zoomTab(activeTab.id, 0.1)}
                title="Zoom in"
              >
                +
              </button>

              <span className="toolbar-sep" />

              <button
                className={`toolbar-btn ${activeTab.isMuted ? 'active-warn' : ''}`}
                onClick={() => onToggleMute(activeTab.id)}
                title={activeTab.isMuted ? 'Unmute tab audio & notifications' : 'Mute tab audio & notifications'}
              >
                {activeTab.isMuted ? '🔇' : '🔊'}
              </button>
              <button
                className="toolbar-btn"
                onClick={handleOpenExternal}
                title="Open in default browser"
              >
                ↗
              </button>
            </div>

            {isActiveLoading && <div className="toolbar-progress-bar" />}
          </header>
        )}

        <div className="webview-stack">
          {tabs.map((tab) => (
            <WebViewPane
              key={tab.id}
              tab={tab}
              isActive={tab.id === activeTabId}
              preloadUrl={preloadUrl}
              registerRef={registerRef}
              onLoadingChange={handleLoadingChange}
            />
          ))}
        </div>
      </div>
    );
  }
);

WebViewContainer.displayName = 'WebViewContainer';
