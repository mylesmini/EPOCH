import type { TaxonQuery } from '../api/types';

interface CurveLegendProps {
  queries: TaxonQuery[];
  loadingIds: Set<string>;
  emptyIds: Set<string>;
  onRemove: (id: string) => void;
  sqsEnabled?: boolean;
  sqsQuorum?: number;
  sqsColor?: string;
  sqsComputing?: boolean;
}

export function CurveLegend({
  queries, loadingIds, emptyIds, onRemove,
  sqsEnabled, sqsQuorum, sqsColor, sqsComputing,
}: CurveLegendProps) {
  return (
    <div
      data-export="legend"
      style={{
        display: 'flex',
        gap: 10,
        padding: '6px 14px',
        flexWrap: 'wrap',
        alignItems: 'center',
      }}
    >
      {queries.map((q) => (
        <div
          key={q.id}
          data-export="legend-item"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 13,
            color: '#d1d5db',
          }}
        >
          <span
            data-export="legend-dot"
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              backgroundColor: q.color,
              flexShrink: 0,
            }}
          />
          <span data-export="legend-label">{q.label}</span>
          {loadingIds.has(q.id) && (
            <span style={{
              color: '#6b7280',
              fontSize: 10,
              animation: 'spin 1s linear infinite',
            }}>
              &#9696;
            </span>
          )}
          {emptyIds.has(q.id) && !loadingIds.has(q.id) && (
            <span style={{ color: '#6b7280', fontSize: 10, fontStyle: 'italic' }}>
              No data
            </span>
          )}
          {queries.length > 1 && (
            <button
              onClick={() => onRemove(q.id)}
              aria-label={`Remove ${q.label}`}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#6b7280',
                fontSize: 14,
                cursor: 'pointer',
                padding: '0 2px',
                lineHeight: 1,
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = '#e5e7eb'; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = '#6b7280'; }}
            >
              &times;
            </button>
          )}
        </div>
      ))}
      {sqsEnabled && (
        <div
          data-export="legend-item"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 13,
            color: '#d1d5db',
          }}
        >
          <svg width={16} height={10} style={{ flexShrink: 0 }}>
            <line x1={0} y1={5} x2={16} y2={5} stroke={sqsColor ?? '#93c5fd'} strokeWidth={2} strokeDasharray="4,2" />
          </svg>
          <span>SQS (q={sqsQuorum ?? 0.5})</span>
          {sqsComputing && (
            <span style={{
              color: '#6b7280',
              fontSize: 10,
              animation: 'spin 1s linear infinite',
            }}>
              &#9696;
            </span>
          )}
        </div>
      )}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
