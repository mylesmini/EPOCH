import { useEffect, useMemo, useRef, useState } from 'react';
import type { DiversityBin, Occurrence, Collection, TaxonQuery } from '../api/types';
import { useOccurrences } from '../hooks/useOccurrences';
import { PaleoMap } from './PaleoMap';
import { StratPanel } from './StratPanel';
import { FormationExplorer } from './FormationExplorer';

type Tab = 'overview' | 'map' | 'strat' | 'formations';

interface BinDetailProps {
  bin: DiversityBin;
  queries: TaxonQuery[];
  envFilter: 'all' | 'marine' | 'terr';
  showRangeThrough: boolean;
  onClose: () => void;
}

export function BinDetail({
  bin,
  queries,
  envFilter,
  showRangeThrough,
  onClose,
}: BinDetailProps) {
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [selectedTaxonIdx, setSelectedTaxonIdx] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentWidth, setContentWidth] = useState(0);

  // Reset taxon selector if queries shrink
  useEffect(() => {
    if (selectedTaxonIdx >= queries.length) setSelectedTaxonIdx(0);
  }, [queries.length, selectedTaxonIdx]);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) setContentWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const activeQuery = queries[selectedTaxonIdx] ?? queries[0];
  const occData = useOccurrences(bin, activeQuery.baseName, envFilter, true);

  const diversity = showRangeThrough ? bin.range_through : bin.sampled_in_bin;
  const duration = bin.early_age - bin.late_age;

  // Derived from occurrence data
  const formations = useMemo(
    () => [...new Set(occData.occurrences.map((o) => o.formation).filter(Boolean))],
    [occData.occurrences],
  );
  const countries = useMemo(
    () => [...new Set([
      ...occData.occurrences.map((o) => o.country),
      ...occData.collections.map((c) => c.country),
    ].filter(Boolean))],
    [occData.occurrences, occData.collections],
  );

  const isTruncated = occData.totalOccurrencesFound > occData.occurrences.length;

  return (
    <div style={{
      margin: '0 16px',
      background: '#111827',
      borderRadius: 8,
      border: '1px solid #1f2937',
      overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '10px 14px',
        borderBottom: '1px solid #1f2937',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ color: '#e5e7eb', fontSize: 14, fontWeight: 600 }}>
            {bin.interval_name}
          </span>
          <span style={{ color: '#6b7280', fontSize: 12 }}>
            {bin.early_age.toFixed(1)}–{bin.late_age.toFixed(1)} Ma
            ({duration.toFixed(1)} Myr)
          </span>
          {/* Taxon selector for multi-taxon */}
          {queries.length > 1 && (
            <TaxonSelector
              queries={queries}
              selectedIdx={selectedTaxonIdx}
              onChange={setSelectedTaxonIdx}
            />
          )}
        </div>
        <button
          onClick={onClose}
          aria-label="Close bin detail"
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
        >
          &times;
        </button>
      </div>

      {/* Truncation warning */}
      {isTruncated && (
        <div style={{
          padding: '4px 14px',
          background: '#1c1917',
          borderBottom: '1px solid #1f2937',
          fontSize: 11,
          color: '#d97706',
        }}>
          Showing {occData.occurrences.length.toLocaleString()} of ~{occData.totalOccurrencesFound.toLocaleString()} occurrences. Results may not represent full sampling.
        </div>
      )}

      {/* Tabs */}
      <div style={{
        display: 'flex',
        borderBottom: '1px solid #1f2937',
        padding: '0 14px',
      }}>
        <TabButton label="Overview" tab="overview" active={activeTab} onClick={setActiveTab} />
        <TabButton label="Map" tab="map" active={activeTab} onClick={setActiveTab} />
        <TabButton label="Stratigraphy" tab="strat" active={activeTab} onClick={setActiveTab} />
        <TabButton label="Formations" tab="formations" active={activeTab} onClick={setActiveTab} />
      </div>

      {/* Tab content */}
      <div
        ref={contentRef}
        style={{ padding: activeTab === 'map' ? 0 : '12px 14px', minHeight: 100 }}
      >
        {activeTab === 'overview' && (
          <OverviewTab
            bin={bin}
            diversity={diversity}
            showRangeThrough={showRangeThrough}
            occurrences={occData.occurrences}
            collections={occData.collections}
            formations={formations}
            countries={countries}
            isLoading={occData.isLoading}
            error={occData.error}
          />
        )}
        {activeTab === 'map' && contentWidth > 0 && (
          <PaleoMap
            collections={occData.collections}
            occurrences={occData.occurrences}
            intervalName={bin.interval_name}
            midAge={bin.mid_age}
            isLoading={occData.isLoading}
            taxonColor={activeQuery.color}
            width={contentWidth}
            height={window.innerWidth < 768 ? 250 : 350}
          />
        )}
        {activeTab === 'strat' && (
          <StratPanel
            occurrences={occData.occurrences}
            isLoading={occData.isLoading}
            taxonColor={activeQuery.color}
          />
        )}
        {activeTab === 'formations' && (
          <FormationExplorer
            occurrences={occData.occurrences}
            isLoading={occData.isLoading}
          />
        )}
      </div>
    </div>
  );
}

function TaxonSelector({ queries, selectedIdx, onChange }: {
  queries: TaxonQuery[];
  selectedIdx: number;
  onChange: (idx: number) => void;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: '#6b7280' }}>
      <span>Showing:</span>
      <select
        value={selectedIdx}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          appearance: 'none',
          background: '#1f2937',
          color: '#e5e7eb',
          border: '1px solid #374151',
          borderRadius: 4,
          padding: '2px 20px 2px 6px',
          fontSize: 11,
          cursor: 'pointer',
          outline: 'none',
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='5'%3E%3Cpath d='M0 0l4 5 4-5z' fill='%236b7280'/%3E%3C/svg%3E")`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'right 5px center',
        }}
      >
        {queries.map((q, i) => (
          <option key={q.id} value={i}>{q.label}</option>
        ))}
      </select>
    </div>
  );
}

function TabButton({ label, tab, active, onClick }: {
  label: string;
  tab: Tab;
  active: Tab;
  onClick: (tab: Tab) => void;
}) {
  const isActive = tab === active;
  return (
    <button
      onClick={() => onClick(tab)}
      style={{
        padding: '8px 14px',
        fontSize: 12,
        fontWeight: isActive ? 600 : 400,
        color: isActive ? '#60a5fa' : '#6b7280',
        background: 'transparent',
        border: 'none',
        borderBottom: isActive ? '2px solid #60a5fa' : '2px solid transparent',
        cursor: 'pointer',
        transition: 'color 0.15s',
        marginBottom: -1,
      }}
    >
      {label}
    </button>
  );
}

function OverviewTab({ bin, diversity, showRangeThrough, occurrences, collections, formations, countries, isLoading, error }: {
  bin: DiversityBin;
  diversity: number;
  showRangeThrough: boolean;
  occurrences: Occurrence[];
  collections: Collection[];
  formations: string[];
  countries: string[];
  isLoading: boolean;
  error: string | null;
}) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
      {/* Diversity stats */}
      <div style={{ flex: '1 1 200px', minWidth: 180 }}>
        <SectionTitle>Diversity</SectionTitle>
        <StatRow label={showRangeThrough ? 'Range-through' : 'Sampled'} value={diversity.toLocaleString()} />
        {showRangeThrough && (
          <StatRow label="Sampled in bin" value={bin.sampled_in_bin.toLocaleString()} muted />
        )}
        <StatRow label="Originations" value={bin.originations.toLocaleString()} color="#22c55e" />
        <StatRow label="Extinctions" value={bin.extinctions.toLocaleString()} color="#ef4444" />
        {bin.singletons > 0 && (
          <StatRow label="Singletons" value={bin.singletons.toLocaleString()} muted />
        )}
      </div>

      {/* Occurrence/collection stats */}
      <div style={{ flex: '1 1 200px', minWidth: 180 }}>
        <SectionTitle>Occurrences</SectionTitle>
        {isLoading ? (
          <div style={{ color: '#6b7280', fontSize: 12, fontStyle: 'italic' }}>
            Loading occurrence data...
          </div>
        ) : error ? (
          <div style={{ color: '#ef4444', fontSize: 12 }}>{error}</div>
        ) : (
          <>
            <StatRow label="Occurrences" value={occurrences.length.toLocaleString()} />
            <StatRow label="Collections" value={collections.length.toLocaleString()} />
            <StatRow label="Formations" value={formations.length.toLocaleString()} />
            {countries.length > 0 && (
              <StatRow label="Countries" value={countries.length.toLocaleString()} />
            )}
          </>
        )}
      </div>

      {/* Top taxa from occurrences */}
      {!isLoading && !error && occurrences.length > 0 && (
        <div style={{ flex: '1 1 200px', minWidth: 180 }}>
          <SectionTitle>Most Frequent Taxa</SectionTitle>
          <TopTaxa occurrences={occurrences} />
        </div>
      )}
    </div>
  );
}

function TopTaxa({ occurrences }: { occurrences: Occurrence[] }) {
  const sorted = useMemo(() => {
    const counts = new Map<string, number>();
    for (const occ of occurrences) {
      if (occ.taxonName) counts.set(occ.taxonName, (counts.get(occ.taxonName) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [occurrences]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {sorted.map(([name, count]) => (
        <div key={name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
          <span style={{ color: '#d1d5db', fontStyle: 'italic' }}>{name}</span>
          <span style={{ color: '#6b7280', marginLeft: 8 }}>{count}</span>
        </div>
      ))}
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

function StatRow({ label, value, color, muted }: {
  label: string;
  value: string;
  color?: string;
  muted?: boolean;
}) {
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '2px 0',
      fontSize: 13,
    }}>
      <span style={{ color: muted ? '#4b5563' : '#9ca3af' }}>{label}</span>
      <span style={{ color: color ?? (muted ? '#4b5563' : '#e5e7eb'), fontWeight: 500 }}>
        {value}
      </span>
    </div>
  );
}
