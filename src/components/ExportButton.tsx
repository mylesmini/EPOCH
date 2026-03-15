import { useCallback, useEffect, useRef, useState } from 'react';
import { exportAsSVG, exportAsPNG } from '../utils/export';
import type { DiversityBin } from '../api/types';
import type { PerCapitaRates } from '../utils/rates';
import type { SQSResult } from '../utils/sqs';
import { DataExport } from './DataExport';

interface ExportButtonProps {
  chartContainerRef: React.RefObject<HTMLElement | null>;
  taxonLabels: string[];
  datasets?: Array<{ label: string; data: DiversityBin[] }>;
  rateDatasets?: Array<{ label: string; rates: PerCapitaRates[] }>;
  rateMethod?: 'simple' | 'percapita';
  sqsData?: SQSResult[] | null;
  sqsQuorum?: number;
  showSQS?: boolean;
}

export function ExportButton({
  chartContainerRef,
  taxonLabels,
  datasets,
  rateDatasets,
  rateMethod = 'simple',
  sqsData,
  sqsQuorum = 0.5,
  showSQS = false,
}: ExportButtonProps) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showDataExport, setShowDataExport] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const handleExport = useCallback(async (format: 'png' | 'svg') => {
    const container = chartContainerRef.current;
    if (!container) return;
    setExporting(true);
    setOpen(false);
    try {
      if (format === 'png') {
        await exportAsPNG(container, taxonLabels);
      } else {
        await exportAsSVG(container, taxonLabels);
      }
    } catch (err) {
      console.warn('[EPOCH] Export failed', err);
    }
    setExporting(false);
  }, [chartContainerRef, taxonLabels]);

  return (
    <div ref={dropdownRef} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((prev) => !prev)}
        title="Export chart (Ctrl+E)"
        disabled={exporting}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '5px 10px',
          borderRadius: 6,
          border: '1px solid #374151',
          background: '#1f2937',
          color: exporting ? '#6b7280' : '#e5e7eb',
          fontSize: 12,
          cursor: exporting ? 'wait' : 'pointer',
          transition: 'all 0.15s',
          whiteSpace: 'nowrap',
        }}
      >
        {exporting ? (
          <span style={{ fontSize: 11 }}>Exporting...</span>
        ) : (
          <>
            {/* Download icon */}
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path
                d="M7 1v8m0 0L4 6.5M7 9l3-2.5M2 11h10"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Export
          </>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute',
          top: '100%',
          right: 0,
          marginTop: 4,
          background: '#1f2937',
          border: '1px solid #374151',
          borderRadius: 8,
          padding: 4,
          zIndex: 50,
          minWidth: 200,
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
        }}>
          <DropdownItem
            label="Export as PNG"
            subtitle="High-res image for sharing"
            onClick={() => handleExport('png')}
          />
          <DropdownItem
            label="Export as SVG"
            subtitle="Vector format for editing"
            onClick={() => handleExport('svg')}
          />
          <div style={{ height: 1, background: '#374151', margin: '4px 0' }} />
          <DropdownItem
            label="Export Data (CSV)"
            subtitle="Download data + citation"
            onClick={() => { setOpen(false); setShowDataExport(true); }}
          />
        </div>
      )}

      {showDataExport && datasets && (
        <DataExport
          datasets={datasets}
          rateDatasets={rateDatasets ?? []}
          rateMethod={rateMethod}
          sqsData={sqsData ?? null}
          sqsQuorum={sqsQuorum}
          showSQS={showSQS}
          taxonLabels={taxonLabels}
          onClose={() => setShowDataExport(false)}
        />
      )}
    </div>
  );
}

function DropdownItem({ label, subtitle, onClick }: {
  label: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'block',
        width: '100%',
        padding: '8px 12px',
        background: 'transparent',
        border: 'none',
        borderRadius: 6,
        cursor: 'pointer',
        textAlign: 'left',
        color: '#e5e7eb',
        transition: 'background 0.1s',
      }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = '#293548'; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
    >
      <div style={{ fontSize: 13, fontWeight: 500 }}>{label}</div>
      <div style={{ fontSize: 11, color: '#6b7280', marginTop: 1 }}>{subtitle}</div>
    </button>
  );
}
