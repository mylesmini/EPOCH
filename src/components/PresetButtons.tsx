import { PRESETS, type TaxonPreset } from '../data/presets';
import type { TaxonQuery } from '../api/types';

interface PresetButtonsProps {
  queries: TaxonQuery[];
  compareMode: boolean;
  onSelect: (preset: TaxonPreset) => void;
  onToggleCompare: () => void;
}

export function PresetButtons({ queries, compareMode, onSelect, onToggleCompare }: PresetButtonsProps) {
  const activeBaseNames = new Set(queries.map((q) => q.baseName));

  return (
    <div
      className="epoch-presets"
      style={{
        display: 'flex',
        gap: 8,
        padding: '8px 24px',
        overflowX: 'auto',
        scrollbarWidth: 'none',
        alignItems: 'center',
      }}
    >
      {/* Compare mode toggle */}
      <button
        onClick={onToggleCompare}
        style={{
          flexShrink: 0,
          padding: '5px 12px',
          borderRadius: 20,
          border: compareMode ? '1px solid #34d399' : '1px solid #374151',
          background: compareMode ? 'rgba(52, 211, 153, 0.15)' : '#1f2937',
          color: compareMode ? '#34d399' : '#6b7280',
          fontSize: 12,
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'all 0.15s',
          whiteSpace: 'nowrap',
        }}
      >
        {compareMode ? 'Compare' : 'Single'}
      </button>

      <div style={{ width: 1, height: 20, background: '#374151', flexShrink: 0 }} />

      {PRESETS.map((p) => {
        const isActive = activeBaseNames.has(p.baseName);
        return (
          <button
            key={p.label}
            onClick={() => onSelect(p)}
            style={{
              flexShrink: 0,
              padding: '5px 14px',
              borderRadius: 20,
              border: isActive ? '1px solid transparent' : '1px solid #374151',
              background: isActive ? '#60a5fa' : '#1f2937',
              color: isActive ? '#ffffff' : '#e5e7eb',
              fontSize: 13,
              cursor: 'pointer',
              transition: 'background 0.15s, border-color 0.15s',
              whiteSpace: 'nowrap',
            }}
            onMouseEnter={(e) => {
              if (!isActive) (e.currentTarget as HTMLElement).style.background = '#293548';
            }}
            onMouseLeave={(e) => {
              if (!isActive) (e.currentTarget as HTMLElement).style.background = '#1f2937';
            }}
          >
            {compareMode && !isActive ? '+ ' : ''}{p.label}
          </button>
        );
      })}
    </div>
  );
}
