import { useState, useRef, useEffect } from 'react';
import { useTaxonSearch } from '../hooks/useTaxonSearch';

interface TaxonSearchProps {
  onSelect: (baseName: string) => void;
}

export function TaxonSearch({ onSelect }: TaxonSearchProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const { results, isSearching } = useTaxonSearch(query);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Reset active index when results change
  useEffect(() => { setActiveIndex(0); }, [results]);

  const showDropdown = isOpen && query.length >= 3 && (results.length > 0 || isSearching);

  function handleSelect(name: string) {
    onSelect(name);
    setQuery('');
    setIsOpen(false);
    inputRef.current?.blur();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results.length > 0) {
      e.preventDefault();
      handleSelect(results[activeIndex].name);
    }
  }

  return (
    <div ref={containerRef} className="epoch-search" style={{ position: 'relative', width: 280 }}>
      <div style={{ position: 'relative' }}>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setIsOpen(true); }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search taxon..."
          aria-label="Search taxonomic groups"
          style={{
            width: '100%',
            padding: '8px 32px 8px 12px',
            background: '#1f2937',
            color: '#e5e7eb',
            border: '1px solid #374151',
            borderRadius: 6,
            fontSize: 14,
            outline: 'none',
            boxSizing: 'border-box',
            transition: 'border-color 0.15s',
          }}
          onFocusCapture={(e) => {
            (e.target as HTMLInputElement).style.borderColor = '#60a5fa';
          }}
          onBlurCapture={(e) => {
            (e.target as HTMLInputElement).style.borderColor = '#374151';
          }}
        />
        {isSearching && (
          <span style={{
            position: 'absolute',
            right: 10,
            top: '50%',
            transform: 'translateY(-50%)',
            color: '#6b7280',
            fontSize: 12,
            animation: 'spin 1s linear infinite',
          }}>
            &#9696;
          </span>
        )}
      </div>

      {showDropdown && (
        <div
          role="listbox"
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: 4,
            background: '#1f2937',
            border: '1px solid #374151',
            borderRadius: 6,
            maxHeight: 280,
            overflowY: 'auto',
            zIndex: 50,
            boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
          }}
        >
          {results.map((r, i) => (
            <button
              key={r.id ?? i}
              role="option"
              aria-selected={i === activeIndex}
              onClick={() => handleSelect(r.name)}
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: 8,
                width: '100%',
                padding: '8px 12px',
                background: i === activeIndex ? '#374151' : 'transparent',
                border: 'none',
                borderBottom: i < results.length - 1 ? '1px solid #293548' : 'none',
                color: '#e5e7eb',
                fontSize: 14,
                cursor: 'pointer',
                textAlign: 'left',
              }}
              onMouseEnter={() => setActiveIndex(i)}
            >
              <span style={{ fontWeight: 500 }}>{r.name}</span>
              <span style={{ color: '#6b7280', fontSize: 11 }}>{r.rank}</span>
              <span style={{ marginLeft: 'auto', color: '#6b7280', fontSize: 11 }}>
                {r.occurrences.toLocaleString()} occ.
              </span>
            </button>
          ))}
          {isSearching && results.length === 0 && (
            <div style={{ padding: '12px', color: '#6b7280', fontSize: 13, textAlign: 'center' }}>
              Searching...
            </div>
          )}
        </div>
      )}

      <style>{`
        @keyframes spin {
          from { transform: translateY(-50%) rotate(0deg); }
          to { transform: translateY(-50%) rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
