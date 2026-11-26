import React, { useEffect, useMemo, useState } from 'react';
import { Search, Command, CornerDownLeft, X, Keyboard } from 'lucide-react';
import { useDebouncedValue } from '../hooks/useTiming';

export interface CommandItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  commands: CommandItem[];
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  commands,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const debounced = useDebouncedValue(query, 90);

  const filtered = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q),
    );
  }, [commands, debounced]);

  useEffect(() => {
    setActiveIdx(0);
  }, [filtered.length, open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && filtered[activeIdx]) {
        e.preventDefault();
        filtered[activeIdx]!.run();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, filtered, activeIdx, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal d-block no-print"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      style={{ backgroundColor: 'rgba(24, 26, 29, 0.52)' }}
      onClick={onClose}
    >
      <div
        className="modal-dialog modal-dialog-scrollable mt-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-content border-0 shadow-lg">
          <div className="p-3 border-bottom d-flex align-items-center gap-2 bg-white">
            <Command size={17} className="text-sky" />
            <input
              type="text"
              autoFocus
              className="form-control form-control-sm border-0 shadow-none"
              placeholder="Type a command, Indian city, or tab (Ctrl+K)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-sm btn-link text-body-secondary p-1"
              onClick={onClose}
              aria-label="Close command palette"
            >
              <X size={16} />
            </button>
          </div>

          <div className="list-group list-group-flush" style={{ maxHeight: 360 }}>
            {filtered.length === 0 ? (
              <div className="p-4 text-center small text-body-secondary">
                <Search size={18} className="mb-1 text-body-secondary" />
                <div>No commands matched “{query}”.</div>
              </div>
            ) : (
              filtered.map((cmd, idx) => (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => {
                    cmd.run();
                    onClose();
                  }}
                  className={`list-group-item list-group-item-action d-flex justify-content-between align-items-center py-2 px-3 ${
                    idx === activeIdx ? 'bg-sky-soft' : ''
                  }`}
                >
                  <div>
                    <span className="badge rounded-pill bg-muted-warm text-body-secondary me-2">
                      {cmd.category}
                    </span>
                    <span className="small fw-semibold">{cmd.label}</span>
                  </div>
                  <span className="mono small text-body-secondary d-inline-flex align-items-center gap-1">
                    {cmd.shortcut && (
                      <kbd className="bg-dark text-white px-2 py-0 rounded">
                        {cmd.shortcut}
                      </kbd>
                    )}
                    {idx === activeIdx && <CornerDownLeft size={13} />}
                  </span>
                </button>
              ))
            )}
          </div>

          <div className="px-3 py-2 bg-paper-soft border-top d-flex justify-content-between small text-body-secondary">
            <span>↑↓ navigate · Enter run · Esc close</span>
            <span>Press ? anytime for shortcuts</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ShortcutsModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  if (!open) return null;
  const rows = [
    ['Ctrl + K / Cmd + K', 'Open Command Palette'],
    ['1 – 6', 'Switch Workspace Tabs'],
    ['G', 'Auto-detect Indian city via GPS/IP'],
    ['R', 'Refresh air quality & weather data'],
    ['?', 'Show / hide Keyboard Shortcuts'],
    ['Esc', 'Close modals & palettes'],
  ];

  return (
    <div
      className="modal d-block no-print"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      style={{ backgroundColor: 'rgba(24, 26, 29, 0.52)' }}
      onClick={onClose}
    >
      <div
        className="modal-dialog modal-dialog-centered"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header">
            <h5 className="modal-title d-flex align-items-center gap-2">
              <Keyboard size={18} className="text-sky" /> Keyboard Shortcuts
            </h5>
            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              aria-label="Close"
            />
          </div>
          <div className="modal-body">
            <div className="d-grid gap-2">
              {rows.map(([keys, desc]) => (
                <div
                  key={keys}
                  className="d-flex justify-content-between align-items-center p-2 rounded-2 bg-paper-soft border"
                >
                  <span className="small fw-semibold">{desc}</span>
                  <kbd className="bg-dark text-white mono small">{keys}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

