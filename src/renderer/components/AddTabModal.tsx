import React, { useState, useEffect } from 'react';
import {
  ChatPlatform,
  PLATFORM_CONFIGS,
  PLATFORM_ORDER,
  TAB_ACCENT_COLORS,
} from '../../shared/types';
import { PlatformIcon } from './PlatformIcon';
import './AddTabModal.css';

interface AddTabModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTab: (
    platform: ChatPlatform,
    name: string,
    options?: { customUrl?: string; color?: string }
  ) => void;
}

export const AddTabModal: React.FC<AddTabModalProps> = ({ isOpen, onClose, onAddTab }) => {
  const [selectedPlatform, setSelectedPlatform] = useState<ChatPlatform>('whatsapp');
  const [tabName, setTabName] = useState(PLATFORM_CONFIGS.whatsapp.defaultName);
  const [nameEditedManually, setNameEditedManually] = useState(false);
  const [customUrl, setCustomUrl] = useState('https://');
  const [accentColor, setAccentColor] = useState<string | undefined>(undefined);
  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedPlatform('whatsapp');
      setTabName(PLATFORM_CONFIGS.whatsapp.defaultName);
      setNameEditedManually(false);
      setCustomUrl('https://');
      setAccentColor(undefined);
      setUrlError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePlatformSelect = (platform: ChatPlatform) => {
    setSelectedPlatform(platform);
    setUrlError(null);
    if (!nameEditedManually) {
      setTabName(PLATFORM_CONFIGS[platform].defaultName);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = tabName.trim() || PLATFORM_CONFIGS[selectedPlatform].defaultName;

    if (selectedPlatform === 'custom') {
      const trimmedUrl = customUrl.trim();
      const candidate = /^https?:\/\//i.test(trimmedUrl) ? trimmedUrl : `https://${trimmedUrl}`;
      try {
        const parsed = new URL(candidate);
        if (!parsed.hostname || !parsed.hostname.includes('.')) {
          setUrlError('Please enter a valid web address (e.g. https://chat.example.com)');
          return;
        }
        onAddTab(selectedPlatform, trimmedName, { customUrl: parsed.toString(), color: accentColor });
      } catch {
        setUrlError('Please enter a valid web address (e.g. https://chat.example.com)');
        return;
      }
    } else {
      onAddTab(selectedPlatform, trimmedName, { color: accentColor });
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal add-tab-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Add New Chat Account</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Choose Platform</label>
            <div className="platform-grid">
              {PLATFORM_ORDER.map((key) => {
                const cfg = PLATFORM_CONFIGS[key];
                const isSelected = selectedPlatform === key;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`platform-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => handlePlatformSelect(key)}
                  >
                    <PlatformIcon platform={key} size={28} />
                    <span className="platform-card-name">{cfg.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedPlatform === 'custom' && (
            <div className="form-group">
              <label htmlFor="customUrl">Web Chat URL</label>
              <input
                id="customUrl"
                type="url"
                value={customUrl}
                onChange={(e) => {
                  setCustomUrl(e.target.value);
                  setUrlError(null);
                }}
                placeholder="https://chat.example.com"
                autoFocus
              />
              {urlError && <div className="form-error">{urlError}</div>}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="tabName">Account / Tab Name</label>
            <input
              id="tabName"
              type="text"
              value={tabName}
              onChange={(e) => {
                setTabName(e.target.value);
                setNameEditedManually(true);
              }}
              placeholder={`e.g. Work ${PLATFORM_CONFIGS[selectedPlatform].name}`}
              maxLength={50}
              autoFocus={selectedPlatform !== 'custom'}
            />
          </div>

          <div className="form-group">
            <label>Accent Color (Optional)</label>
            <div className="accent-picker">
              <button
                type="button"
                className={`accent-dot clear ${!accentColor ? 'selected' : ''}`}
                onClick={() => setAccentColor(undefined)}
                title="Default"
              >
                ×
              </button>
              {TAB_ACCENT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`accent-dot ${accentColor === color ? 'selected' : ''}`}
                  style={{ backgroundColor: color }}
                  onClick={() => setAccentColor(color)}
                  aria-label={`Color ${color}`}
                />
              ))}
            </div>
          </div>

          <div className="add-tab-session-note">
            Each tab runs in its own isolated session so you can sign into unlimited accounts side by side.
          </div>

          <div className="modal-buttons">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Add Chat
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
