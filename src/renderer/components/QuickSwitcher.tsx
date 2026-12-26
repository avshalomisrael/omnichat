import React, { useState, useEffect, useRef } from 'react';
import { PLATFORM_CONFIGS, Tab } from '../../shared/types';
import { PlatformIcon } from './PlatformIcon';
import './QuickSwitcher.css';

interface QuickSwitcherProps {
  tabs: Tab[];
  activeTabId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onTabSelect: (tabId: string) => void;
}

export const QuickSwitcher: React.FC<QuickSwitcherProps> = ({
  tabs,
  activeTabId,
  isOpen,
  onClose,
  onTabSelect,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const sortedTabs = [...tabs]
    .sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      return a.order - b.order;
    })
    .filter((tab) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        tab.name.toLowerCase().includes(q) ||
        PLATFORM_CONFIGS[tab.platform].name.toLowerCase().includes(q)
      );
    });

  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  // Clamp selectedIndex when filtered list shrinks
  useEffect(() => {
    if (selectedIndex >= sortedTabs.length) {
      setSelectedIndex(Math.max(0, sortedTabs.length - 1));
    }
  }, [sortedTabs.length, selectedIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (sortedTabs.length > 0) {
          setSelectedIndex((prev) => (prev + 1) % sortedTabs.length);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (sortedTabs.length > 0) {
          setSelectedIndex((prev) => (prev === 0 ? sortedTabs.length - 1 : prev - 1));
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const picked = sortedTabs[selectedIndex];
        if (picked) {
          onTabSelect(picked.id);
          onClose();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, sortedTabs, onTabSelect, onClose]);

  if (!isOpen) return null;

  return (
    <div className="quick-switcher-overlay" onClick={onClose}>
      <div className="quick-switcher" onClick={(e) => e.stopPropagation()}>
        <div className="quick-switcher-header">
          <input
            ref={inputRef}
            type="text"
            placeholder="Jump to a chat account…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="quick-switcher-input"
          />
        </div>

        <div className="quick-switcher-list">
          {sortedTabs.map((tab, index) => (
            <button
              key={tab.id}
              type="button"
              className={`quick-switcher-item ${index === selectedIndex ? 'selected' : ''} ${tab.id === activeTabId ? 'active' : ''}`}
              onMouseEnter={() => setSelectedIndex(index)}
              onClick={() => {
                onTabSelect(tab.id);
                onClose();
              }}
            >
              <PlatformIcon platform={tab.platform} size={22} />
              <span className="quick-switcher-name">{tab.name}</span>
              <span className="quick-switcher-platform">
                {PLATFORM_CONFIGS[tab.platform].name}
              </span>
              {tab.isPinned && <span className="quick-switcher-meta">★</span>}
              {tab.isMuted && <span className="quick-switcher-meta">🔇</span>}
              {tab.unreadCount && tab.unreadCount > 0 ? (
                <span className="quick-switcher-unread">{tab.unreadCount}</span>
              ) : null}
            </button>
          ))}

          {sortedTabs.length === 0 && (
            <div className="quick-switcher-empty">
              {tabs.length === 0
                ? 'No chat tabs yet — add one to get started.'
                : `No chats match "${searchQuery}"`}
            </div>
          )}
        </div>

        <div className="quick-switcher-footer">
          <span>↑↓ Navigate</span>
          <span>•</span>
          <span>Enter Switch</span>
          <span>•</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  );
};
