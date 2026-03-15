import type { MassExtinction } from '../api/types';
import type { SelectivityEntry } from '../utils/transform';

interface ExtinctionPanelProps {
  extinction: MassExtinction | null;
  onClose: () => void;
  selectivity: SelectivityEntry[];
  onLearnMore?: () => void;
}

function lossColor(pct: number): string {
  if (pct > 50) return '#ef4444';
  if (pct > 25) return '#fbbf24';
  return '#22c55e';
}

export function ExtinctionPanel({ extinction, onClose, selectivity, onLearnMore }: ExtinctionPanelProps) {
  const presentEntries = selectivity.filter((e) => e.present);
  const sectionTitle =
    selectivity.length === 1 && presentEntries.length === 1
      ? `Impact on ${presentEntries[0].label}`
      : 'Selectivity Analysis';

  // Sort present entries by severity (most affected first)
  const sorted = [...selectivity].sort((a, b) => {
    if (a.present && b.present) return b.percentLoss - a.percentLoss;
    if (a.present) return -1;
    if (b.present) return 1;
    return 0;
  });

  return (
    <div style={{
      maxHeight: extinction ? 600 : 0,
      opacity: extinction ? 1 : 0,
      overflow: 'hidden',
      transition: 'max-height 0.3s ease-in-out, opacity 0.25s ease-in-out',
    }}>
      {extinction && (
        <div style={{
          background: '#111827',
          borderTop: '2px solid #ef4444',
          margin: '0 16px',
          borderRadius: '0 0 8px 8px',
          padding: '16px 20px 20px',
        }}>
          {/* Header row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: '#e5e7eb', margin: 0 }}>
                {extinction.name}
                <span style={{ color: '#6b7280', fontWeight: 400, fontSize: 14 }}>
                  {' '}(~{extinction.age} Ma)
                </span>
              </h2>
              <p style={{ color: '#f87171', fontSize: 14, marginTop: 4 }}>
                {extinction.magnitude}
              </p>
            </div>
            <button
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#6b7280',
                fontSize: 18,
                cursor: 'pointer',
                padding: '0 4px',
                lineHeight: 1,
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = '#e5e7eb'; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = '#6b7280'; }}
              aria-label="Close panel"
            >
              &times;
            </button>
          </div>

          {/* Three-column layout */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 20,
            marginTop: 16,
          }}>
            <Section title="Causes" items={extinction.causes} />
            <Section title="Key Casualties" items={extinction.key_casualties} />
            <Section title="Survivors" items={extinction.survivors} />
          </div>

          {/* Learn more link */}
          {onLearnMore && (
            <button
              onClick={onLearnMore}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                marginTop: 16,
                padding: 0,
                background: 'transparent',
                border: 'none',
                color: '#60a5fa',
                fontSize: 13,
                cursor: 'pointer',
                fontWeight: 500,
              }}
            >
              Learn more &rarr;
            </button>
          )}

          {/* Selectivity analysis */}
          {selectivity.length > 0 && (
            <div style={{ marginTop: 20, borderTop: '1px solid #1f2937', paddingTop: 16 }}>
              <h3 style={{
                fontSize: 11,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: '#6b7280',
                margin: '0 0 12px',
              }}>
                {sectionTitle}
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {sorted.map((entry) => (
                  <SelectivityBar key={entry.label} entry={entry} />
                ))}
              </div>

              {/* Legend */}
              {presentEntries.length > 0 && (
                <div style={{
                  display: 'flex',
                  gap: 16,
                  marginTop: 10,
                  fontSize: 10,
                  color: '#6b7280',
                }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{
                      width: 12,
                      height: 8,
                      borderRadius: 2,
                      background: '#60a5fa',
                      display: 'inline-block',
                    }} />
                    After extinction
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{
                      width: 12,
                      height: 8,
                      borderRadius: 2,
                      background: 'rgba(96, 165, 250, 0.3)',
                      display: 'inline-block',
                    }} />
                    Lost
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SelectivityBar({ entry }: { entry: SelectivityEntry }) {
  if (!entry.present) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{
          width: 10,
          height: 10,
          borderRadius: '50%',
          background: entry.color,
          flexShrink: 0,
          opacity: 0.4,
        }} />
        <span style={{ color: '#d1d5db', fontSize: 13, minWidth: 120 }}>{entry.label}</span>
        <span style={{ color: '#6b7280', fontSize: 12, fontStyle: 'italic' }}>Not present at this time</span>
      </div>
    );
  }

  const afterFraction = entry.diversityBefore > 0
    ? entry.diversityAfter / entry.diversityBefore
    : 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{
        width: 10,
        height: 10,
        borderRadius: '50%',
        background: entry.color,
        flexShrink: 0,
      }} />
      <span style={{ color: '#d1d5db', fontSize: 13, minWidth: 120, flexShrink: 0 }}>
        {entry.label}
      </span>

      {/* Bar */}
      <div style={{
        flex: 1,
        height: 24,
        background: `${entry.color}4d`, // 30% opacity
        borderRadius: 4,
        position: 'relative',
        overflow: 'hidden',
        minWidth: 100,
      }}>
        <div style={{
          height: '100%',
          width: `${Math.max(afterFraction * 100, 0)}%`,
          background: entry.color,
          borderRadius: 4,
          transition: 'width 0.3s ease',
        }} />
        {/* Diversity labels inside bar */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: 6,
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          fontSize: 10,
          color: '#ffffff',
          opacity: 0.8,
        }}>
          {entry.diversityAfter} / {entry.diversityBefore}
        </div>
      </div>

      {/* Percent loss */}
      <span style={{
        fontSize: 14,
        fontWeight: 700,
        color: lossColor(entry.percentLoss),
        minWidth: 50,
        textAlign: 'right',
        flexShrink: 0,
      }}>
        {entry.percentLoss > 0 ? '-' : ''}{Math.round(entry.percentLoss)}%
      </span>
    </div>
  );
}

function Section({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 style={{
        fontSize: 11,
        fontWeight: 600,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        color: '#6b7280',
        margin: '0 0 8px',
      }}>
        {title}
      </h3>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {items.map((item, i) => (
          <li key={i} style={{
            fontSize: 13,
            color: '#d1d5db',
            padding: '2px 0',
            lineHeight: 1.4,
          }}>
            <span style={{ color: '#4b5563', marginRight: 6 }}>&bull;</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
