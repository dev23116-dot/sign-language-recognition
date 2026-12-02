import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { PREDEFINED_VOCABULARY } from '../recognition/vocabulary.js';

export default function VocabularyPanel({ mode, activeSignId, onQuickInsert }) {
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const targetMode = mode === 'custom' ? 'words' : mode;
    return PREDEFINED_VOCABULARY.filter((item) => {
      if (item.mode !== targetMode) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.howTo.toLowerCase().includes(q)
      );
    });
  }, [mode, query]);

  return (
    <div>
      <div style={{ position: 'relative' }}>
        <Search
          size={15}
          style={{
            position: 'absolute',
            left: 10,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--text-muted)',
          }}
        />
        <input
          type="text"
          className="text-input"
          style={{ width: '100%', paddingLeft: 32 }}
          placeholder="Search vocabulary or handshape..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="vocab-grid">
        {items.map((item) => {
          const isDetected = activeSignId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`vocab-item ${isDetected ? 'detected' : ''}`}
              onClick={() => onQuickInsert?.(item)}
              title="Click to insert into transcript"
            >
              <div className="vocab-item-top">
                <span className="vocab-label">{item.label}</span>
                <span>{item.emoji}</span>
              </div>
              <div className="vocab-howto">{item.howTo}</div>
            </button>
          );
        })}
      </div>

      {items.length === 0 && (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginTop: 12 }}>
          No matching signs found.
        </p>
      )}
    </div>
  );
}
