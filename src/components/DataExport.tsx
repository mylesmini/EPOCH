import { useCallback, useState } from 'react';
import type { DiversityBin } from '../api/types';
import type { PerCapitaRates } from '../utils/rates';
import type { SQSResult } from '../utils/sqs';
import { diversityToCSV, ratesToCSV, downloadCSV, generateCitation } from '../utils/export';

interface DataExportProps {
  datasets: Array<{ label: string; data: DiversityBin[] }>;
  rateDatasets: Array<{ label: string; rates: PerCapitaRates[] }>;
  rateMethod: 'simple' | 'percapita';
  sqsData: SQSResult[] | null;
  sqsQuorum: number;
  showSQS: boolean;
  taxonLabels: string[];
  onClose: () => void;
}

export function DataExport({
  datasets,
  rateDatasets,
  rateMethod,
  sqsData,
  sqsQuorum,
  showSQS,
  taxonLabels,
  onClose,
}: DataExportProps) {
  const [copied, setCopied] = useState<'text' | 'bibtex' | null>(null);

  const handleDownloadDiversity = useCallback(() => {
    const csv = diversityToCSV(datasets, {
      includeRangeThrough: true,
      includeOrigExt: true,
      sqsData: showSQS ? sqsData : null,
      sqsQuorum,
    });
    downloadCSV(csv, taxonLabels, 'diversity');
  }, [datasets, showSQS, sqsData, sqsQuorum, taxonLabels]);

  const handleDownloadRates = useCallback(() => {
    const csv = ratesToCSV(rateDatasets, rateMethod);
    downloadCSV(csv, taxonLabels, 'rates');
  }, [rateDatasets, rateMethod, taxonLabels]);

  const handleCopyCitation = useCallback(async (format: 'text' | 'bibtex') => {
    const citation = generateCitation(taxonLabels, format);
    try {
      await navigator.clipboard.writeText(citation);
      setCopied(format);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Fallback: select-and-copy via textarea
      const ta = document.createElement('textarea');
      ta.value = citation;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(format);
      setTimeout(() => setCopied(null), 2000);
    }
  }, [taxonLabels]);

  const textCitation = generateCitation(taxonLabels, 'text');
  const bibtexCitation = generateCitation(taxonLabels, 'bibtex');

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        background: '#111827',
        border: '1px solid #374151',
        borderRadius: 12,
        padding: 24,
        maxWidth: 520,
        width: '90%',
        maxHeight: '80vh',
        overflowY: 'auto',
        boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 20,
        }}>
          <h2 style={{ color: '#e5e7eb', fontSize: 16, fontWeight: 600, margin: 0 }}>
            Export Data
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#6b7280',
              fontSize: 20,
              cursor: 'pointer',
              padding: '0 4px',
              lineHeight: 1,
            }}
          >
            &times;
          </button>
        </div>

        {/* CSV Downloads */}
        <Section title="Download CSV">
          <ExportRow
            label="Diversity data"
            description={`${datasets.length} taxon(s) — interval bins, sampled, range-through, originations, extinctions${showSQS && sqsData ? ', SQS' : ''}`}
            buttonLabel="Download"
            onClick={handleDownloadDiversity}
            disabled={datasets.length === 0}
          />
          {rateDatasets.length > 0 && (
            <ExportRow
              label={`${rateMethod === 'percapita' ? 'Per-capita' : 'Simple'} rates`}
              description="Origination, extinction, turnover rates + boundary crosser counts"
              buttonLabel="Download"
              onClick={handleDownloadRates}
            />
          )}
        </Section>

        {/* Citation */}
        <Section title="Citation">
          <div style={{
            background: '#0a0e17',
            borderRadius: 8,
            padding: 12,
            fontSize: 12,
            color: '#d1d5db',
            lineHeight: 1.5,
            marginBottom: 8,
          }}>
            {textCitation}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <CopyButton
              label={copied === 'text' ? 'Copied!' : 'Copy text'}
              onClick={() => handleCopyCitation('text')}
              active={copied === 'text'}
            />
            <CopyButton
              label={copied === 'bibtex' ? 'Copied!' : 'Copy BibTeX'}
              onClick={() => handleCopyCitation('bibtex')}
              active={copied === 'bibtex'}
            />
          </div>
          {copied === 'bibtex' && (
            <pre style={{
              background: '#0a0e17',
              borderRadius: 8,
              padding: 12,
              fontSize: 11,
              color: '#9ca3af',
              marginTop: 8,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
              lineHeight: 1.4,
            }}>
              {bibtexCitation}
            </pre>
          )}
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <h3 style={{
        color: '#9ca3af',
        fontSize: 11,
        fontWeight: 600,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        marginBottom: 10,
      }}>
        {title}
      </h3>
      {children}
    </div>
  );
}

function ExportRow({ label, description, buttonLabel, onClick, disabled }: {
  label: string;
  description: string;
  buttonLabel: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '10px 0',
      borderBottom: '1px solid #1f2937',
    }}>
      <div>
        <div style={{ color: '#e5e7eb', fontSize: 13, fontWeight: 500 }}>{label}</div>
        <div style={{ color: '#6b7280', fontSize: 11, marginTop: 2 }}>{description}</div>
      </div>
      <button
        onClick={onClick}
        disabled={disabled}
        style={{
          padding: '5px 14px',
          borderRadius: 6,
          border: '1px solid #374151',
          background: '#1f2937',
          color: disabled ? '#4b5563' : '#e5e7eb',
          fontSize: 12,
          fontWeight: 500,
          cursor: disabled ? 'not-allowed' : 'pointer',
          whiteSpace: 'nowrap',
          flexShrink: 0,
          marginLeft: 12,
        }}
      >
        {buttonLabel}
      </button>
    </div>
  );
}

function CopyButton({ label, onClick, active }: {
  label: string;
  onClick: () => void;
  active: boolean;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '5px 12px',
        borderRadius: 6,
        border: active ? '1px solid #60a5fa' : '1px solid #374151',
        background: active ? 'rgba(96, 165, 250, 0.15)' : '#1f2937',
        color: active ? '#60a5fa' : '#e5e7eb',
        fontSize: 12,
        fontWeight: 500,
        cursor: 'pointer',
        transition: 'all 0.15s',
      }}
    >
      {label}
    </button>
  );
}
