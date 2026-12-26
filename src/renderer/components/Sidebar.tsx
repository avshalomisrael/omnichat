import React, { useState, useRef, useEffect } from 'react';
import { PLATFORM_CONFIGS, Tab, TAB_ACCENT_COLORS } from '../../shared/types';
import { OmniChatLogo } from './OmniChatLogo';
import { PlatformIcon } from './PlatformIcon';
import { RenameModal } from './RenameModal';
import './Sidebar.css';

interface SidebarProps {
  tabs: Tab[];
  activeTabId: string | null;
  collapsed: boolean;
  doNotDisturb: boolean;
  isMac: boolean;
  onToggleCollapse: () => void;
  onToggleDnd: () => void;
  onTabClick: (tabId: string) => void;
  onTabClose: (tabId: string) => void;
  onAddTab: () => void;
  onTabReorder: (fromId: string, toId: string) => void;
  onTabPin: (tabId: string) => void;
  onTabMute: (tabId: string) => void;
  onTabReload: (tabId: string) => void;
  onTabClearSession: (tabId: string) => void;
  onTabColor: (tabId: string, color: string | undefined) => void;
  onTabRename: (tabId: string, newName: string) => void;
  onSettingsClick: () => void;
  onQuickSwitcherClick: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  tabs,
  activeTabId,
  collapsed,
  doNotDisturb,
  isMac,
  onToggleCollapse,
  onToggleDnd,
  onTabClick,
  onTabClose,
  onAddTab,
  onTabReorder,
  onTabPin,
  onTabMute,
  onTabReload,
  onTabClearSession,
  onTabColor,
  onTabRename,
  onSettingsClick,
  onQuickSwitcherClick,
}) => {
  const [draggedTabId, setDraggedTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    tabId: string;
  } | null>(null);
  const [renameTarget, setRenameTarget] = useState<Tab | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const sortedTabs = [...tabs].sort((a, b) => {
    if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
      return a.isPinned ? -1 : 1;
    }
    return a.order - b.order;
  });

  const filteredTabs = sortedTabs.filter((tab) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      tab.name.toLowerCase().includes(q) ||
      PLATFORM_CONFIGS[tab.platform].name.toLowerCase().includes(q)
    );
  });

  const totalUnread = tabs.reduce(
    (sum, tab) => sum + (tab.isMuted ? 0 : tab.unreadCount || 0),
    0
  );

  useEffect(() => {
    if (!contextMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [contextMenu]);

  const handleContextMenu = (e: React.MouseEvent, tabId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 210;
    const menuHeight = 310;
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 8);
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 8);
    setContextMenu({ x, y, tabId });
  };

  const contextTab = contextMenu ? tabs.find((t) => t.id === contextMenu.tabId) : null;
  const modKey = isMac ? '⌘' : 'Ctrl+';

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* Window drag strip (reserves space for macOS traffic lights) */}
      <div className={`sidebar-drag-strip ${isMac ? 'mac' : 'win'}`} />

      <div className="sidebar-header">
        <div className="brand-row">
          <div className="brand-identity" title="OmniChat">
            <OmniChatLogo size={collapsed ? 30 : 28} />
            {!collapsed && (
              <div className="brand-text">
                <span className="brand-name">OmniChat</span>
                {totalUnread > 0 && (
                  <span className="brand-unread-pill">{totalUnread}</span>
                )}
              </div>
            )}
          </div>
          {!collapsed && (
            <div className="brand-actions">
              <button
                className={`icon-btn ${doNotDisturb ? 'dnd-active' : ''}`}
                onClick={onToggleDnd}
                title={doNotDisturb ? 'Do Not Disturb: ON (click to disable)' : 'Enable Do Not Disturb'}
              >
                {doNotDisturb ? '🔕' : '🔔'}
              </button>
              <button
                className="icon-btn"
                onClick={onToggleCollapse}
                title={`Collapse sidebar (${modKey}B)`}
              >
                ‹
              </button>
            </div>
          )}
        </div>

        {!collapsed && tabs.length > 0 && (
          <div className="search-row">
            <input
              type="text"
              placeholder="Filter chats…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
            <button
              className="quick-jump-btn"
              onClick={onQuickSwitcherClick}
              title={`Quick switcher (${modKey}K)`}
            >
              {modKey}K
            </button>
          </div>
        )}

        {collapsed && (
          <button
            className="icon-btn collapse-expand-btn"
            onClick={onToggleCollapse}
            title={`Expand sidebar (${modKey}B)`}
          >
            ›
          </button>
        )}
      </div>

      <div className="tabs-list">
        {filteredTabs.map((tab, index) => {
          const isActive = tab.id === activeTabId;
          const unread = tab.unreadCount || 0;
          const isDragOver = dragOverTabId === tab.id && draggedTabId !== tab.id;
          return (
            <div
              key={tab.id}
              className={`sidebar-tab ${isActive ? 'active' : ''} ${tab.isPinned ? 'pinned' : ''} ${tab.isMuted ? 'muted' : ''} ${draggedTabId === tab.id ? 'dragging' : ''} ${isDragOver ? 'drag-over' : ''}`}
              onClick={() => onTabClick(tab.id)}
              onContextMenu={(e) => handleContextMenu(e, tab.id)}
              title={`${tab.name} — ${PLATFORM_CONFIGS[tab.platform].name}${index < 9 ? ` (${modKey}${index + 1})` : ''}`}
              draggable
              onDragStart={(e) => {
                setDraggedTabId(tab.id);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', tab.id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverTabId !== tab.id) setDragOverTabId(tab.id);
              }}
              onDragLeave={() => {
                if (dragOverTabId === tab.id) setDragOverTabId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedTabId && draggedTabId !== tab.id) {
                  onTabReorder(draggedTabId, tab.id);
                }
                setDraggedTabId(null);
                setDragOverTabId(null);
              }}
              onDragEnd={() => {
                setDraggedTabId(null);
                setDragOverTabId(null);
              }}
            >
              {tab.color && (
                <span
                  className="tab-accent-bar"
                  style={{ backgroundColor: tab.color }}
                />
              )}

              <div className="tab-icon-wrap">
                <PlatformIcon platform={tab.platform} size={collapsed ? 28 : 24} />
                {collapsed && unread > 0 && (
                  <span className={`unread-dot ${tab.isMuted ? 'muted' : ''}`}>
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </div>

              {!collapsed && (
                <>
                  <div className="tab-meta">
                    <span className="tab-name">{tab.name}</span>
                    <span className="tab-sub">
                      {PLATFORM_CONFIGS[tab.platform].name}
                      {tab.isPinned ? ' • Pinned' : ''}
                      {tab.isMuted ? ' • Muted' : ''}
                    </span>
                  </div>

                  {unread > 0 && (
                    <span className={`unread-badge ${tab.isMuted ? 'muted' : ''}`}>
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}

                  <div className="tab-hover-actions">
                    <button
                      className="tab-action-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTabPin(tab.id);
                      }}
                      title={tab.isPinned ? 'Unpin' : 'Pin'}
                    >
                      {tab.isPinned ? '★' : '☆'}
                    </button>
                    {!tab.isPinned && (
                      <button
                        className="tab-action-btn close"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTabClose(tab.id);
                        }}
                        title="Remove chat"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}

        {!collapsed && tabs.length > 0 && filteredTabs.length === 0 && (
          <div className="sidebar-empty-filter">
            No chats match "{searchQuery}"
          </div>
        )}
      </div>

      <div className="sidebar-footer">
        <button
          className="sidebar-add-btn"
          onClick={onAddTab}
          title={`Add new chat (${modKey}N)`}
        >
          <span className="sidebar-add-plus">+</span>
          {!collapsed && <span>Add Chat</span>}
        </button>

        <div className="sidebar-footer-row">
          {collapsed && (
            <button
              className={`footer-icon-btn ${doNotDisturb ? 'dnd-active' : ''}`}
              onClick={onToggleDnd}
              title={doNotDisturb ? 'Do Not Disturb: ON' : 'Do Not Disturb: OFF'}
            >
              {doNotDisturb ? '🔕' : '🔔'}
            </button>
          )}
          <button
            className="sidebar-settings-btn"
            onClick={onSettingsClick}
            title={`Settings (${modKey},)`}
          >
            <span>⚙</span>
            {!collapsed && <span>Settings</span>}
          </button>
        </div>
      </div>

      {contextMenu && contextTab && (
        <div
          ref={menuRef}
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <div className="context-menu-title">{contextTab.name}</div>
          <button
            className="context-menu-item"
            onClick={() => {
              setRenameTarget(contextTab);
              setContextMenu(null);
            }}
          >
            <span>Rename Chat</span>
          </button>
          <button
            className="context-menu-item"
            onClick={() => {
              onTabPin(contextTab.id);
              setContextMenu(null);
            }}
          >
            <span>{contextTab.isPinned ? 'Unpin Chat' : 'Pin to Top'}</span>
          </button>
          <button
            className="context-menu-item"
            onClick={() => {
              onTabMute(contextTab.id);
              setContextMenu(null);
            }}
          >
            <span>{contextTab.isMuted ? 'Unmute Notifications' : 'Mute Notifications'}</span>
          </button>
          <button
            className="context-menu-item"
            onClick={() => {
              onTabReload(contextTab.id);
              setContextMenu(null);
            }}
          >
            <span>Reload Chat</span>
          </button>

          <div className="context-menu-divider" />
          <div className="context-menu-colors">
            <button
              className={`color-swatch clear ${!contextTab.color ? 'selected' : ''}`}
              onClick={() => {
                onTabColor(contextTab.id, undefined);
                setContextMenu(null);
              }}
              title="No accent color"
            >
              ×
            </button>
            {TAB_ACCENT_COLORS.map((color) => (
              <button
                key={color}
                className={`color-swatch ${contextTab.color === color ? 'selected' : ''}`}
                style={{ backgroundColor: color }}
                onClick={() => {
                  onTabColor(contextTab.id, color);
                  setContextMenu(null);
                }}
                title={color}
              />
            ))}
          </div>

          <div className="context-menu-divider" />
          <button
            className="context-menu-item"
            onClick={() => {
              onTabClearSession(contextTab.id);
              setContextMenu(null);
            }}
          >
            <span>Clear Session / Log Out</span>
          </button>
          <button
            className="context-menu-item danger"
            onClick={() => {
              onTabClose(contextTab.id);
              setContextMenu(null);
            }}
          >
            <span>Remove Chat</span>
          </button>
        </div>
      )}

      <RenameModal
        isOpen={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        tab={renameTarget}
        onRename={onTabRename}
      />
    </aside>
  );
};
