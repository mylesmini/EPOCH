import { useMemo, useState } from 'react';
import type { Occurrence } from '../api/types';
import { aggregateByFormation, type FormationAggregate } from '../utils/transform';

interface FormationExplorerProps {
  occurrences: Occurrence[] | null;
  isLoading: boolean;
}

const INITIAL_COUNT = 5;

export function FormationExplorer({ occurrences, isLoading }: FormationExplorerProps) {
  const formations = useMemo(
    () => (occurrences ? aggregateByFormation(occurrences) : []),
    [occurrences],
  );
  const [showAll, setShowAll] = useState(false);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);

  if (isLoading) {
    return <SkeletonCards />;
  }

  if (!occurrences || occurrences.length === 0 || formations.length === 0) {
    return (
      <div style={{ color: '#4b5563', fontSize: 12, textAlign: 'center', padding: 24 }}>
        No formation data available for this interval.
      </div>
    );
  }

  const visible = showAll ? formations : formations.slice(0, INITIAL_COUNT);

  return (
    <div>
      <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 10 }}>
        {formations.length} formation{formations.length !== 1 ? 's' : ''} with fossil occurrences
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {visible.map((fm, idx) => (
          <FormationCard
            key={fm.formation}
            formation={fm}
            expanded={expandedIdx === idx}
            onToggle={() => setExpandedIdx(expandedIdx === idx ? null : idx)}
          />
        ))}
      </div>

      {formations.length > INITIAL_COUNT && (
        <button
          onClick={() => setShowAll(!showAll)}
          style={{
            display: 'block',
            margin: '10px auto 0',
            padding: '6px 16px',
            fontSize: 12,
            color: '#60a5fa',
            background: 'transparent',
            border: '1px solid #374151',
            borderRadius: 6,
            cursor: 'pointer',
          }}
        >
          {showAll
            ? 'Show fewer'
            : `Show all ${formations.length} formations`}
        </button>
      )}
    </div>
  );
}

function FormationCard({ formation, expanded, onToggle }: {
  formation: FormationAggregate;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div style={{
      background: '#1a2332',
      border: '1px solid #2a3a4f',
      borderRadius: 6,
      overflow: 'hidden',
    }}>
      {/* Header — always visible, clickable */}
      <button
        onClick={onToggle}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: '100%',
          padding: '8px 12px',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
          color: '#e5e7eb',
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>{formation.formation}</span>
          {(formation.lithology || formation.environment) && (
            <span style={{ fontSize: 11, color: '#6b7280', marginLeft: 8 }}>
              {[formation.lithology, formation.environment].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, marginLeft: 8 }}>
          <span style={{ fontSize: 12, color: '#6b7280' }}>
            {formation.count} occ.
          </span>
          <span style={{
            fontSize: 10,
            color: '#4b5563',
            transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.15s',
          }}>
            &#9660;
          </span>
        </div>
      </button>

      {/* Expanded content */}
      {expanded && formation.topTaxa.length > 0 && (
        <div style={{
          padding: '0 12px 10px',
          borderTop: '1px solid #2a3a4f',
        }}>
          <div style={{
            color: '#9ca3af',
            fontSize: 10,
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            marginTop: 8,
            marginBottom: 4,
          }}>
            Top genera
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {formation.topTaxa.map(({ name, count }) => (
              <span
                key={name}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  padding: '2px 8px',
                  background: '#111827',
                  borderRadius: 4,
                  fontSize: 11,
                  color: '#d1d5db',
                  fontStyle: 'italic',
                }}
              >
                {name}
                <span style={{ color: '#4b5563', fontStyle: 'normal' }}>
                  {count}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SkeletonCards() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{
          height: 40,
          background: 'linear-gradient(90deg, #1f2937 25%, #293548 50%, #1f2937 75%)',
          backgroundSize: '200% 100%',
          animation: 'shimmer 1.5s infinite',
          borderRadius: 6,
        }} />
      ))}
    </div>
  );
}
