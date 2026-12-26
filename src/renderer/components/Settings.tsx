import React, { useState, useEffect } from 'react';
import { AppConfig, AppInfo, NotificationSoundType, PLATFORM_CONFIGS, PLATFORM_ORDER } from '../../shared/types';
import { playNotificationSound } from '../utils/sound';
import { OmniChatLogo } from './OmniChatLogo';
import { PlatformIcon } from './PlatformIcon';
import './NotificationSettings.css';

interface NotificationSettingsProps {
  config: AppConfig;
  onChange: (next: AppConfig) => void;
}

const SOUND_OPTIONS: { value: NotificationSoundType; label: string; desc: string }[] = [
  { value: 'chime', label: 'Chime', desc: 'Warm two-note chime' },
  { value: 'bell', label: 'Bell', desc: 'Clear soft bell' },
  { value: 'pop', label: 'Pop', desc: 'Quick bubble pop' },
  { value: 'ping', label: 'Ping', desc: 'Bright subtle ping' },
];

export const NotificationSettings: React.FC<NotificationSettingsProps> = ({ config, onChange }) => {
  const notifications = config.notifications!;

  const updateNotifs = (updates: Partial<typeof notifications>) => {
    onChange({
      ...config,
      notifications: {
        ...notifications,
        ...updates,
      },
    });
  };

  const updatePlatform = (
    platform: string,
    updates: { enabled?: boolean; sound?: boolean }
  ) => {
    const current = notifications.platformSettings[platform as keyof typeof notifications.platformSettings] || {
      enabled: true,
      sound: true,
    };
    updateNotifs({
      platformSettings: {
        ...notifications.platformSettings,
        [platform]: { ...current, ...updates },
      },
    });
  };

  return (
    <div className="notif-settings">
      <div className="settings-card">
        <h4>Global Alerts</h4>

        <label className="setting-toggle-row">
          <div className="setting-row-text">
            <span className="setting-row-title">Enable Desktop Notifications</span>
            <span className="setting-row-desc">Show native alerts for incoming messages</span>
          </div>
          <input
            type="checkbox"
            checked={notifications.enabled}
            onChange={(e) => updateNotifs({ enabled: e.target.checked })}
          />
          <span className="toggle-pill" />
        </label>

        <label className="setting-toggle-row">
          <div className="setting-row-text">
            <span className="setting-row-title">Do Not Disturb</span>
            <span className="setting-row-desc">Temporarily silence all notifications and sounds</span>
          </div>
          <input
            type="checkbox"
            checked={notifications.doNotDisturb}
            disabled={!notifications.enabled}
            onChange={(e) => updateNotifs({ doNotDisturb: e.target.checked })}
          />
          <span className="toggle-pill" />
        </label>

        <label className="setting-toggle-row">
          <div className="setting-row-text">
            <span className="setting-row-title">Show Message Preview</span>
            <span className="setting-row-desc">Display sender and message text in alerts</span>
          </div>
          <input
            type="checkbox"
            checked={notifications.showPreview}
            disabled={!notifications.enabled}
            onChange={(e) => updateNotifs({ showPreview: e.target.checked })}
          />
          <span className="toggle-pill" />
        </label>

        <label className="setting-toggle-row">
          <div className="setting-row-text">
            <span className="setting-row-title">Play Notification Sound</span>
            <span className="setting-row-desc">Synthesized crisp sound across macOS & Windows</span>
          </div>
          <input
            type="checkbox"
            checked={notifications.sound}
            disabled={!notifications.enabled}
            onChange={(e) => updateNotifs({ sound: e.target.checked })}
          />
          <span className="toggle-pill" />
        </label>
      </div>

      <div className="settings-card">
        <h4>Sound</h4>
        <div className="sound-grid">
          {SOUND_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`sound-chip ${notifications.soundType === opt.value ? 'active' : ''}`}
              disabled={!notifications.enabled || !notifications.sound}
              onClick={() => {
                updateNotifs({ soundType: opt.value });
                playNotificationSound(opt.value, notifications.soundVolume);
              }}
            >
              <span className="sound-chip-title">{opt.label}</span>
              <span className="sound-chip-desc">{opt.desc}</span>
            </button>
          ))}
        </div>

        <div className="setting-inline-row">
          <span className="setting-row-title">Volume ({notifications.soundVolume}%)</span>
          <input
            type="range"
            min={0}
            max={100}
            value={notifications.soundVolume}
            disabled={!notifications.enabled || !notifications.sound}
            onChange={(e) => updateNotifs({ soundVolume: parseInt(e.target.value, 10) })}
            className="volume-range"
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={!notifications.enabled || !notifications.sound}
            onClick={() =>
              playNotificationSound(notifications.soundType, notifications.soundVolume)
            }
          >
            Test
          </button>
        </div>
      </div>

      <div className="settings-card">
        <h4>Quiet Hours</h4>
        <label className="setting-toggle-row">
          <div className="setting-row-text">
            <span className="setting-row-title">Mute During Schedule</span>
            <span className="setting-row-desc">Supports both overnight and daytime windows</span>
          </div>
          <input
            type="checkbox"
            checked={notifications.quietHours.enabled}
            disabled={!notifications.enabled}
            onChange={(e) =>
              updateNotifs({
                quietHours: { ...notifications.quietHours, enabled: e.target.checked },
              })
            }
          />
          <span className="toggle-pill" />
        </label>

        {notifications.quietHours.enabled && (
          <div className="quiet-hours-row">
            <label>
              <span>From</span>
              <input
                type="time"
                value={notifications.quietHours.start}
                onChange={(e) =>
                  updateNotifs({
                    quietHours: { ...notifications.quietHours, start: e.target.value },
                  })
                }
              />
            </label>
            <label>
              <span>Until</span>
              <input
                type="time"
                value={notifications.quietHours.end}
                onChange={(e) =>
                  updateNotifs({
                    quietHours: { ...notifications.quietHours, end: e.target.value },
                  })
                }
              />
            </label>
          </div>
        )}
      </div>

      <div className="settings-card">
        <h4>Per-Platform Controls</h4>
        <div className="platform-notif-list">
          {PLATFORM_ORDER.map((key) => {
            const pCfg = PLATFORM_CONFIGS[key];
            const pSet = notifications.platformSettings[key] || { enabled: true, sound: true };
            return (
              <div key={key} className="platform-notif-row">
                <div className="platform-notif-info">
                  <PlatformIcon platform={key} size={20} />
                  <span>{pCfg.name}</span>
                </div>
                <div className="platform-notif-controls">
                  <label className="mini-check">
                    <input
                      type="checkbox"
                      checked={pSet.enabled}
                      disabled={!notifications.enabled}
                      onChange={(e) => updatePlatform(key, { enabled: e.target.checked })}
                    />
                    Alerts
                  </label>
                  <label className="mini-check">
                    <input
                      type="checkbox"
                      checked={pSet.sound}
                      disabled={!notifications.enabled || !notifications.sound || !pSet.enabled}
                      onChange={(e) => updatePlatform(key, { sound: e.target.checked })}
                    />
                    Sound
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
  config: AppConfig;
  appInfo: AppInfo | null;
  onConfigUpdate: (config: AppConfig) => void;
}

export const Settings: React.FC<SettingsProps> = ({
  isOpen,
  onClose,
  config,
  appInfo,
  onConfigUpdate,
}) => {
  const [activeTab, setActiveTab] = useState<'general' | 'notifications' | 'data' | 'about'>(
    'general'
  );
  const [localConfig, setLocalConfig] = useState<AppConfig>(config);
  const [importMessage, setImportMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (isOpen) {
      setLocalConfig(config);
      setImportMessage(null);
    }
  }, [isOpen, config]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isMac = appInfo?.platform === 'darwin';
  const mod = isMac ? '⌘' : 'Ctrl';

  const handleExport = () => {
    const dataStr = JSON.stringify(localConfig, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `omnichat-config-v${appInfo?.version || '2.0.0'}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.target?.result || ''));
          if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.tabs)) {
            setImportMessage({ type: 'err', text: 'Invalid file: missing "tabs" array.' });
            return;
          }
          setLocalConfig({
            ...localConfig,
            ...parsed,
            notifications: parsed.notifications || localConfig.notifications,
          });
          setImportMessage({
            type: 'ok',
            text: `Loaded ${parsed.tabs.length} chat tabs. Click Save to apply.`,
          });
        } catch {
          setImportMessage({ type: 'err', text: 'Could not parse JSON configuration file.' });
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <h2>Settings</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="settings-nav">
          {(
            [
              ['general', 'General'],
              ['notifications', 'Notifications'],
              ['data', 'Data'],
              ['about', 'About'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`settings-nav-btn ${activeTab === id ? 'active' : ''}`}
              onClick={() => setActiveTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="settings-body">
          {activeTab === 'general' && (
            <div className="notif-settings">
              <div className="settings-card">
                <h4>Appearance</h4>
                <div className="theme-picker">
                  {(
                    [
                      ['dark', 'Dark', 'Deep obsidian slate'],
                      ['light', 'Light', 'Crisp daylight UI'],
                      ['auto', 'Auto', 'Match OS setting'],
                    ] as const
                  ).map(([value, title, desc]) => (
                    <button
                      key={value}
                      type="button"
                      className={`sound-chip ${(localConfig.theme || 'dark') === value ? 'active' : ''}`}
                      onClick={() => setLocalConfig({ ...localConfig, theme: value })}
                    >
                      <span className="sound-chip-title">{title}</span>
                      <span className="sound-chip-desc">{desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="settings-card">
                <h4>Window & Sidebar</h4>
                <label className="setting-toggle-row">
                  <div className="setting-row-text">
                    <span className="setting-row-title">Keep Running in Tray</span>
                    <span className="setting-row-desc">
                      Closing the window hides OmniChat to the menu bar / system tray
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={localConfig.minimizeToTray !== false}
                    onChange={(e) =>
                      setLocalConfig({ ...localConfig, minimizeToTray: e.target.checked })
                    }
                  />
                  <span className="toggle-pill" />
                </label>

                <label className="setting-toggle-row">
                  <div className="setting-row-text">
                    <span className="setting-row-title">Compact Icon Rail Sidebar</span>
                    <span className="setting-row-desc">
                      Collapse the sidebar to show icons and unread badges only
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(localConfig.sidebarCollapsed)}
                    onChange={(e) =>
                      setLocalConfig({ ...localConfig, sidebarCollapsed: e.target.checked })
                    }
                  />
                  <span className="toggle-pill" />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <NotificationSettings config={localConfig} onChange={setLocalConfig} />
          )}

          {activeTab === 'data' && (
            <div className="notif-settings">
              <div className="settings-card">
                <h4>Backup & Portability</h4>
                <p className="data-desc">
                  OmniChat is 100% local-first. Your tab list and preferences are stored only on this computer. Exporting saves your layout (not passwords or login cookies).
                </p>
                <div className="data-btn-row">
                  <button type="button" className="btn btn-primary" onClick={handleExport}>
                    Export Config JSON
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={handleImport}>
                    Import Config JSON
                  </button>
                </div>
                {importMessage && (
                  <div className={`import-feedback ${importMessage.type}`}>
                    {importMessage.text}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'about' && (
            <div className="about-panel">
              <div className="about-hero">
                <OmniChatLogo size={64} />
                <div>
                  <h3>OmniChat</h3>
                  <span className="about-version">
                    Version {appInfo?.version || '2.0.0'} • MIT License
                  </span>
                </div>
              </div>

              <div className="about-meta-grid">
                <div>
                  <span className="meta-label">Platform</span>
                  <span className="meta-value">
                    {appInfo ? `${appInfo.platform} (${appInfo.arch})` : 'Desktop'}
                  </span>
                </div>
                <div>
                  <span className="meta-label">Electron</span>
                  <span className="meta-value">{appInfo?.electronVersion || '—'}</span>
                </div>
                <div>
                  <span className="meta-label">Chromium</span>
                  <span className="meta-value">{appInfo?.chromeVersion || '—'}</span>
                </div>
                <div>
                  <span className="meta-label">Node.js</span>
                  <span className="meta-value">{appInfo?.nodeVersion || '—'}</span>
                </div>
              </div>

              <div className="settings-card shortcuts-card">
                <h4>Keyboard Shortcuts</h4>
                <div className="shortcut-grid">
                  <div><kbd>{mod}</kbd>+<kbd>N</kbd> <span>New chat</span></div>
                  <div><kbd>{mod}</kbd>+<kbd>K</kbd> <span>Quick switcher</span></div>
                  <div><kbd>{mod}</kbd>+<kbd>1</kbd>–<kbd>9</kbd> <span>Switch tab</span></div>
                  <div><kbd>{mod}</kbd>+<kbd>B</kbd> <span>Toggle sidebar</span></div>
                  <div><kbd>{mod}</kbd>+<kbd>R</kbd> <span>Reload chat</span></div>
                  <div><kbd>{mod}</kbd>+<kbd>,</kbd> <span>Settings</span></div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="settings-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onConfigUpdate(localConfig);
              onClose();
            }}
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};
