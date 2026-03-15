import { useMemo } from 'react';
import type { Occurrence } from '../api/types';
import type { AggregateItem } from '../utils/transform';
import { aggregateByLithology, aggregateByEnvironment, aggregateByTaxonomy } from '../utils/transform';

interface StratPanelProps {
  occurrences: Occurrence[] | null;
  isLoading: boolean;
  taxonColor: string;
}

export function StratPanel({ occurrences, isLoading, taxonColor }: StratPanelProps) {
  const lithology = useMemo(
    () => (occurrences ? aggregateByLithology(occurrences) : []),
    [occurrences],
  );
  const environment = useMemo(
    () => (occurrences ? aggregateByEnvironment(occurrences) : []),
    [occurrences],
  );
  const taxonomy = useMemo(
    () => (occurrences ? aggregateByTaxonomy(occurrences) : []),
    [occurrences],
  );

  if (isLoading) {
    return <SkeletonBars />;
  }

  if (!occurrences || occurrences.length === 0) {
    return (
      <div style={{ color: '#4b5563', fontSize: 12, textAlign: 'center', padding: 24 }}>
        No occurrence data available for this interval.
      </div>
    );
  }

  return (
    <div>
      {/* Top row: Lithology + Environment side by side */}
      <div style={{
        display: 'flex',
        gap: 24,
        flexWrap: 'wrap',
        marginBottom: 16,
      }}>
        <div style={{ flex: '1 1 240px', minWidth: 200 }}>
          <SectionTitle>Lithology</SectionTitle>
          <BarChart items={lithology} color="#d4a574" />
        </div>
        <div style={{ flex: '1 1 240px', minWidth: 200 }}>
          <SectionTitle>Environment</SectionTitle>
          <BarChart items={environment} color="#60a5fa" />
        </div>
      </div>

      {/* Taxonomy - full width */}
      {taxonomy.length > 0 && (
        <div>
          <SectionTitle>Taxonomic Composition</SectionTitle>
          <BarChart items={taxonomy} color={taxonColor} />
        </div>
      )}
    </div>
  );
}

function BarChart({ items, color }: { items: AggregateItem[]; color: string }) {
  if (items.length === 0) {
    return <div style={{ color: '#4b5563', fontSize: 11 }}>No data</div>;
  }

  const maxCount = items[0].count;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {items.map((item) => {
        const width = maxCount > 0 ? (item.count / maxCount) * 100 : 0;
        return (
          <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              flex: 1,
              height: 18,
              background: '#1a2332',
              borderRadius: 3,
              overflow: 'hidden',
              position: 'relative',
            }}>
              <div style={{
                width: `${width}%`,
                height: '100%',
                background: color,
                opacity: 0.6,
                borderRadius: 3,
                transition: 'width 0.3s ease',
              }} />
              <span style={{
                position: 'absolute',
                left: 6,
                top: '50%',
                transform: 'translateY(-50%)',
                fontSize: 11,
                color: '#d1d5db',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
                overflow: 'hidden',
                maxWidth: 'calc(100% - 12px)',
              }}>
                {item.name}
              </span>
            </div>
            <span style={{
              fontSize: 11,
              color: '#6b7280',
              minWidth: 60,
              textAlign: 'right',
              whiteSpace: 'nowrap',
            }}>
              {item.count} ({item.percent.toFixed(0)}%)
            </span>
          </div>
        );
      })}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      color: '#9ca3af',
      fontSize: 11,
      fontWeight: 600,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      marginBottom: 6,
    }}>
      {children}
    </div>
  );
}

function SkeletonBars() {
  return (
    <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
      {[0, 1].map((col) => (
        <div key={col} style={{ flex: '1 1 240px', minWidth: 200 }}>
          <div style={{
            width: 80,
            height: 12,
            background: '#1f2937',
            borderRadius: 3,
            marginBottom: 8,
          }} />
          {[80, 60, 45, 30, 20].map((w, i) => (
            <div key={i} style={{
              height: 18,
              width: `${w}%`,
              background: 'linear-gradient(90deg, #1f2937 25%, #293548 50%, #1f2937 75%)',
              backgroundSize: '200% 100%',
              animation: 'shimmer 1.5s infinite',
              borderRadius: 3,
              marginBottom: 4,
            }} />
          ))}
        </div>
      ))}
    </div>
  );
}
