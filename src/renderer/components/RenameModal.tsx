import React, { useState, useEffect, useRef } from 'react';
import { PLATFORM_CONFIGS, Tab } from '../../shared/types';
import './RenameModal.css';

interface RenameModalProps {
  isOpen: boolean;
  onClose: () => void;
  tab: Tab | null;
  onRename: (tabId: string, newName: string) => void;
}

export const RenameModal: React.FC<RenameModalProps> = ({ isOpen, onClose, tab, onRename }) => {
  const [newName, setNewName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && tab) {
      setNewName(tab.name);
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 20);
    }
  }, [isOpen, tab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !tab) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed && trimmed !== tab.name) {
      onRename(tab.id, trimmed);
    }
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal rename-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Rename Chat</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="renameInput">Display Name</label>
            <input
              ref={inputRef}
              id="renameInput"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter chat name"
              maxLength={50}
            />
          </div>

          <div className="rename-hint">
            Renaming <strong>{tab.name}</strong> ({PLATFORM_CONFIGS[tab.platform].name}) will not affect its login session.
          </div>

          <div className="modal-buttons">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!newName.trim() || newName.trim() === tab.name}
            >
              Save Name
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
