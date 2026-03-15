import type { ReactNode } from 'react';

interface ControlsProps {
  showRangeThrough: boolean;
  onToggleDiversityType: (rangeThrough: boolean) => void;
  count: 'genera' | 'families' | 'orders';
  onCountChange: (count: 'genera' | 'families' | 'orders') => void;
  reso: 'stage' | 'epoch' | 'period';
  onResoChange: (reso: 'stage' | 'epoch' | 'period') => void;
  showRates: boolean;
  onToggleRates: (show: boolean) => void;
  envFilter: 'all' | 'marine' | 'terr';
  onEnvFilterChange: (env: 'all' | 'marine' | 'terr') => void;
  rateMethod: 'simple' | 'percapita';
  onRateMethodChange: (method: 'simple' | 'percapita') => void;
  showTurnover: boolean;
  onToggleTurnover: (show: boolean) => void;
  showSQS: boolean;
  onToggleSQS: (show: boolean) => void;
  sqsQuorum: number;
  onQuorumChange: (quorum: number) => void;
  sqsProgress: number;
  sqsComputing: boolean;
  sqsError: string | null;
  multiTaxon: boolean;
  onCancelSQS: () => void;
  smoothRates: boolean;
  onToggleSmoothRates: (smooth: boolean) => void;
  children?: ReactNode;
}

const selectStyle: React.CSSProperties = {
  appearance: 'none',
  background: '#1f2937',
  color: '#e5e7eb',
  border: '1px solid #374151',
  borderRadius: 6,
  padding: '5px 28px 5px 10px',
  fontSize: 13,
  cursor: 'pointer',
  outline: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%236b7280'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 8px center',
};

export function Controls({
  showRangeThrough,
  onToggleDiversityType,
  count,
  onCountChange,
  reso,
  onResoChange,
  showRates,
  onToggleRates,
  envFilter,
  onEnvFilterChange,
  rateMethod,
  onRateMethodChange,
  showTurnover,
  onToggleTurnover,
  showSQS,
  onToggleSQS,
  sqsQuorum,
  onQuorumChange,
  sqsProgress,
  sqsComputing,
  sqsError,
  multiTaxon,
  onCancelSQS,
  smoothRates,
  onToggleSmoothRates,
  children,
}: ControlsProps) {
  const sqsDisabled = multiTaxon;
  return (
    <div className="epoch-controls" style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '8px 16px',
      gap: 10,
      flexWrap: 'wrap',
    }}>
      {/* Left group: toggles */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {/* Diversity type segmented control */}
        <div style={{ display: 'flex', borderRadius: 6, overflow: 'hidden', border: '1px solid #374151' }}>
          <SegmentButton
            label="Sampled"
            active={!showRangeThrough}
            onClick={() => onToggleDiversityType(false)}
            title="Only genera directly found in this time bin"
          />
          <SegmentButton
            label="Range-through"
            active={showRangeThrough}
            onClick={() => onToggleDiversityType(true)}
            title="Includes genera inferred present between first and last appearance"
          />
        </div>

        {/* Environment filter */}
        <div style={{ display: 'flex', borderRadius: 6, overflow: 'hidden', border: '1px solid #374151' }}>
          <SegmentButton
            label="All"
            active={envFilter === 'all'}
            onClick={() => onEnvFilterChange('all')}
            title="All environments (no filter)"
          />
          <SegmentButton
            label="Marine"
            active={envFilter === 'marine'}
            onClick={() => onEnvFilterChange('marine')}
            title="Marine occurrences only"
          />
          <SegmentButton
            label="Terr."
            active={envFilter === 'terr'}
            onClick={() => onEnvFilterChange('terr')}
            title="Terrestrial occurrences only"
          />
        </div>

        {/* Show Rates toggle */}
        <button
          onClick={() => onToggleRates(!showRates)}
          title="Show origination and extinction rate chart"
          style={{
            padding: '5px 12px',
            borderRadius: 6,
            border: showRates ? '1px solid #60a5fa' : '1px solid #374151',
            background: showRates ? 'rgba(96, 165, 250, 0.15)' : '#1f2937',
            color: showRates ? '#60a5fa' : '#9ca3af',
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'all 0.15s',
            whiteSpace: 'nowrap',
          }}
        >
          Rates
        </button>

        {/* Rate method toggle (visible when rates are shown) */}
        {showRates && (
          <div style={{ display: 'flex', borderRadius: 6, overflow: 'hidden', border: '1px solid #374151' }}>
            <SegmentButton
              label="Simple"
              active={rateMethod === 'simple'}
              onClick={() => onRateMethodChange('simple')}
              title="Simple ratio: originations or extinctions / range-through diversity"
            />
            <SegmentButton
              label="Per-capita"
              active={rateMethod === 'percapita'}
              onClick={() => onRateMethodChange('percapita')}
              title="Per-lineage-million-year rates, normalized by interval duration (Foote, 2000)"
            />
          </div>
        )}

        {/* Turnover toggle (visible when rates are shown) */}
        {showRates && (
          <button
            onClick={() => onToggleTurnover(!showTurnover)}
            title="Show net turnover (origination rate minus extinction rate)"
            style={{
              padding: '5px 12px',
              borderRadius: 6,
              border: showTurnover ? '1px solid #22c55e' : '1px solid #374151',
              background: showTurnover ? 'rgba(34, 197, 94, 0.15)' : '#1f2937',
              color: showTurnover ? '#22c55e' : '#9ca3af',
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s',
              whiteSpace: 'nowrap',
            }}
          >
            Turnover
          </button>
        )}

        {/* SQS toggle */}
        <button
          onClick={() => !sqsDisabled && onToggleSQS(!showSQS)}
          title={sqsDisabled ? 'SQS is only available for single-taxon view' : 'Shareholder Quorum Subsampling — sampling-standardized diversity'}
          style={{
            padding: '5px 12px',
            borderRadius: 6,
            border: showSQS && !sqsDisabled ? '1px solid #a78bfa' : '1px solid #374151',
            background: showSQS && !sqsDisabled ? 'rgba(167, 139, 250, 0.15)' : '#1f2937',
            color: sqsDisabled ? '#4b5563' : (showSQS ? '#a78bfa' : '#9ca3af'),
            fontSize: 12,
            fontWeight: 500,
            cursor: sqsDisabled ? 'not-allowed' : 'pointer',
            transition: 'all 0.15s',
            whiteSpace: 'nowrap',
            opacity: sqsDisabled ? 0.6 : 1,
          }}
        >
          SQS
        </button>

        {/* SQS quorum slider + controls (visible when SQS is enabled) */}
        {showSQS && !sqsDisabled && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9ca3af' }}>
            <span>q:</span>
            <input
              type="range"
              min={0.3}
              max={0.8}
              step={0.1}
              value={sqsQuorum}
              onChange={(e) => onQuorumChange(parseFloat(e.target.value))}
              title={`Quorum: ${sqsQuorum.toFixed(1)}`}
              style={{ width: 80, accentColor: '#a78bfa', cursor: 'pointer' }}
            />
            <span style={{ color: '#e5e7eb', fontWeight: 500, minWidth: 24 }}>{sqsQuorum.toFixed(1)}</span>
            {sqsComputing && sqsProgress < 100 && (
              <>
                <span style={{ color: '#a78bfa', fontSize: 10 }}>{sqsProgress}%</span>
                <button
                  onClick={onCancelSQS}
                  title="Cancel SQS computation"
                  style={{
                    padding: '1px 6px',
                    borderRadius: 4,
                    border: '1px solid #374151',
                    background: 'transparent',
                    color: '#6b7280',
                    fontSize: 10,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </>
            )}
            {sqsError && (
              <span style={{ color: '#ef4444', fontSize: 10 }} title={sqsError}>Error</span>
            )}
          </div>
        )}

        {/* Rate smoothing toggle (visible when rates are shown) */}
        {showRates && (
          <button
            onClick={() => onToggleSmoothRates(!smoothRates)}
            title="3-bin moving average smoothing for rate curves"
            style={{
              padding: '5px 12px',
              borderRadius: 6,
              border: smoothRates ? '1px solid #f59e0b' : '1px solid #374151',
              background: smoothRates ? 'rgba(245, 158, 11, 0.15)' : '#1f2937',
              color: smoothRates ? '#f59e0b' : '#9ca3af',
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s',
              whiteSpace: 'nowrap',
            }}
          >
            Smooth
          </button>
        )}
      </div>

      {/* Right group: selectors + export */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <select
          value={count}
          onChange={(e) => onCountChange(e.target.value as 'genera' | 'families' | 'orders')}
          style={selectStyle}
        >
          <option value="genera">Genera</option>
          <option value="families">Families</option>
          <option value="orders">Orders</option>
        </select>

        <select
          value={reso}
          onChange={(e) => onResoChange(e.target.value as 'stage' | 'epoch' | 'period')}
          style={selectStyle}
        >
          <option value="stage">Stage</option>
          <option value="epoch">Epoch</option>
          <option value="period">Period</option>
        </select>

        {children}
      </div>
    </div>
  );
}

function SegmentButton({ label, active, onClick, title }: {
  label: string;
  active: boolean;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      style={{
        padding: '5px 12px',
        fontSize: 12,
        fontWeight: active ? 600 : 400,
        background: active ? '#60a5fa' : '#1f2937',
        color: active ? '#ffffff' : '#9ca3af',
        border: 'none',
        cursor: 'pointer',
        transition: 'background 0.15s, color 0.15s',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </button>
  );
}
