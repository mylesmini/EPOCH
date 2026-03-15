import { useEffect, useRef } from 'react';
import type { ExtinctionNarrative } from '../data/narratives';

interface NarrativePanelProps {
  narrative: ExtinctionNarrative | null;
  onClose: () => void;
}

export function NarrativePanel({ narrative, onClose }: NarrativePanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    if (!narrative) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [narrative, onClose]);

  // Scroll to top when narrative changes
  useEffect(() => {
    if (narrative && panelRef.current) {
      panelRef.current.scrollTop = 0;
    }
  }, [narrative]);

  if (!narrative) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.65)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        zIndex: 100,
        overflowY: 'auto',
        padding: '40px 16px',
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-label={`${narrative.subtitle} extinction narrative`}
        style={{
          background: '#111827',
          border: '1px solid #374151',
          borderRadius: 12,
          maxWidth: 800,
          width: '100%',
          overflow: 'hidden',
          boxShadow: '0 24px 80px rgba(0,0,0,0.6)',
        }}
      >
        {/* Red accent bar */}
        <div style={{ height: 3, background: '#ef4444' }} />

        {/* Header */}
        <div style={{ padding: '24px 28px 0' }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}>
            <div>
              <h2 style={{
                color: '#e5e7eb',
                fontSize: 24,
                fontWeight: 700,
                margin: 0,
                letterSpacing: '-0.01em',
              }}>
                {narrative.subtitle.toUpperCase()}
              </h2>
              <p style={{
                color: '#6b7280',
                fontSize: 13,
                margin: '4px 0 0',
              }}>
                {narrative.extinctionName}
              </p>
            </div>
            <button
              onClick={onClose}
              aria-label="Close narrative panel"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#6b7280',
                fontSize: 24,
                cursor: 'pointer',
                padding: '0 4px',
                lineHeight: 1,
                flexShrink: 0,
              }}
            >
              &times;
            </button>
          </div>

          {/* Summary */}
          <p style={{
            color: '#d1d5db',
            fontSize: 14,
            lineHeight: 1.7,
            margin: '16px 0 0',
          }}>
            {narrative.summary}
          </p>
        </div>

        {/* Timeline */}
        <div style={{ padding: '24px 28px' }}>
          <SectionHeader>Timeline</SectionHeader>
          <div style={{ paddingLeft: 16, position: 'relative' }}>
            {/* Vertical line */}
            <div style={{
              position: 'absolute',
              left: 5,
              top: 6,
              bottom: 6,
              width: 2,
              background: '#1f2937',
              borderRadius: 1,
            }} />

            {narrative.timeline.map((step, i) => (
              <div key={i} style={{
                position: 'relative',
                paddingLeft: 24,
                paddingBottom: i < narrative.timeline.length - 1 ? 20 : 0,
              }}>
                {/* Dot */}
                <div style={{
                  position: 'absolute',
                  left: 0,
                  top: 6,
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  background: '#ef4444',
                  border: '2px solid #111827',
                  zIndex: 1,
                }} />
                <div style={{
                  color: '#e5e7eb',
                  fontSize: 13,
                  fontWeight: 600,
                }}>
                  {step.label}
                  {step.ageMa !== undefined && (
                    <span style={{ color: '#6b7280', fontWeight: 400, marginLeft: 6 }}>
                      ~{step.ageMa} Ma
                    </span>
                  )}
                </div>
                <p style={{
                  color: '#9ca3af',
                  fontSize: 13,
                  lineHeight: 1.6,
                  margin: '4px 0 0',
                }}>
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Recovery */}
        <div style={{ padding: '0 28px 20px' }}>
          <SectionHeader>Recovery</SectionHeader>
          <p style={{
            color: '#d1d5db',
            fontSize: 13,
            lineHeight: 1.7,
            margin: '8px 0 0',
          }}>
            {narrative.aftermath}
          </p>
        </div>

        {/* Modern relevance */}
        <div style={{ padding: '0 28px 20px' }}>
          <SectionHeader>Why It Matters Today</SectionHeader>
          <p style={{
            color: '#d1d5db',
            fontSize: 13,
            lineHeight: 1.7,
            margin: '8px 0 0',
          }}>
            {narrative.modernRelevance}
          </p>
        </div>

        {/* Fun fact */}
        <div style={{ padding: '0 28px 28px' }}>
          <div style={{
            background: '#1a2332',
            borderRadius: 8,
            border: '1px solid #1f2937',
            padding: '14px 16px',
          }}>
            <span style={{
              color: '#6b7280',
              fontSize: 10,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}>
              Fun Fact
            </span>
            <p style={{
              color: '#d1d5db',
              fontSize: 13,
              lineHeight: 1.6,
              margin: '6px 0 0',
            }}>
              {narrative.funFact}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      marginBottom: 12,
    }}>
      <span style={{
        color: '#6b7280',
        fontSize: 10,
        fontWeight: 600,
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
        whiteSpace: 'nowrap',
      }}>
        {children}
      </span>
      <div style={{ flex: 1, height: 1, background: '#1f2937' }} />
    </div>
  );
}
