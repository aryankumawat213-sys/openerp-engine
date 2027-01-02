import { useEffect, useState } from 'react';

export interface CommandItem {
  id: string;
  label: string;
  category: string;
  keywords?: string;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
}

export function CommandPalette({ open, onClose, items }: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.keywords?.toLowerCase().includes(q) ?? false)
      )
    : items;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cmd-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-input-wrap">
          <input
            autoFocus
            className="cmd-input"
            placeholder="Jump to a module, switch organization, or toggle theme..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className="kbd">ESC</span>
        </div>
        <div className="cmd-list">
          {filtered.length === 0 ? (
            <div className="empty-state" style={{ padding: '20px 12px' }}>
              No matching commands
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                className="cmd-item"
                onClick={() => {
                  item.action();
                  onClose();
                }}
              >
                <span>{item.label}</span>
                <span className="badge">{item.category}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
