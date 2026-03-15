import { useCallback, useEffect, useRef, useState } from 'react';
import type { DiversityBin, MassExtinction } from '../api/types';
import { MASS_EXTINCTIONS } from '../data/extinctions';

const TOTAL_DURATION_MS = 60000; // 60 seconds at 1× for full Phanerozoic
const EXTINCTION_PAUSE_MS = 1000;
const SPEEDS = [0.5, 1, 2, 5] as const;

interface TimelinePlayerProps {
  bins: DiversityBin[];
  onBinHighlight: (bin: DiversityBin | null) => void;
  onExtinctionReached: (ext: MassExtinction) => void;
  onTimePositionChange: (ma: number | null) => void;
}

// Sorted extinction ages from oldest to youngest
const SORTED_EXTINCTIONS = [...MASS_EXTINCTIONS].sort((a, b) => b.age - a.age);

function findIntervalLabel(ma: number): string {
  // Check if near a mass extinction
  for (const ext of MASS_EXTINCTIONS) {
    if (Math.abs(ma - ext.age) <= 5) return ext.name;
  }
  return '';
}

export function TimelinePlayer({
  bins,
  onBinHighlight,
  onExtinctionReached,
  onTimePositionChange,
}: TimelinePlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [currentMa, setCurrentMa] = useState(541);
  const [expanded, setExpanded] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);

  const rafRef = useRef<number>(0);
  const lastFrameRef = useRef<number>(0);
  const pauseUntilRef = useRef<number>(0);
  const triggeredExtinctions = useRef<Set<string>>(new Set());
  const speedMenuRef = useRef<HTMLDivElement>(null);

  const sortedBins = useRef<DiversityBin[]>([]);
  useEffect(() => {
    sortedBins.current = [...bins].sort((a, b) => b.early_age - a.early_age);
  }, [bins]);

  // Find the bin that contains the given age
  const findBinAtAge = useCallback((ma: number): DiversityBin | null => {
    for (const bin of sortedBins.current) {
      if (ma <= bin.early_age && ma >= bin.late_age) return bin;
    }
    return null;
  }, []);

  // Animation loop
  const animate = useCallback((timestamp: number) => {
    if (!lastFrameRef.current) lastFrameRef.current = timestamp;

    // Check if pausing for extinction
    if (pauseUntilRef.current > 0 && timestamp < pauseUntilRef.current) {
      rafRef.current = requestAnimationFrame(animate);
      return;
    }
    pauseUntilRef.current = 0;

    const elapsed = timestamp - lastFrameRef.current;
    lastFrameRef.current = timestamp;

    // Ma per millisecond at 1×: 541 Ma over TOTAL_DURATION_MS
    const maPerMs = (541 / TOTAL_DURATION_MS) * speed;
    const deltaMa = elapsed * maPerMs;

    setCurrentMa((prev) => {
      const next = Math.max(0, prev - deltaMa);

      // Check for extinction events crossed
      for (const ext of SORTED_EXTINCTIONS) {
        if (prev > ext.age && next <= ext.age && !triggeredExtinctions.current.has(ext.name)) {
          triggeredExtinctions.current.add(ext.name);
          onExtinctionReached(ext);
          pauseUntilRef.current = timestamp + EXTINCTION_PAUSE_MS / speed;
        }
      }

      if (next <= 0) {
        setIsPlaying(false);
        onBinHighlight(null);
        onTimePositionChange(null);
        return 0;
      }

      // Update highlighted bin
      const bin = findBinAtAge(next);
      onBinHighlight(bin);
      onTimePositionChange(next);
      return next;
    });

    rafRef.current = requestAnimationFrame(animate);
  }, [speed, findBinAtAge, onBinHighlight, onExtinctionReached, onTimePositionChange]);

  useEffect(() => {
    if (isPlaying) {
      lastFrameRef.current = 0;
      rafRef.current = requestAnimationFrame(animate);
    } else {
      cancelAnimationFrame(rafRef.current);
    }
    return () => cancelAnimationFrame(rafRef.current);
  }, [isPlaying, animate]);

  const handlePlayToggle = useCallback(() => {
    if (!isPlaying && currentMa <= 0) {
      // Reset to beginning
      setCurrentMa(541);
      triggeredExtinctions.current.clear();
      onTimePositionChange(541);
    }
    setIsPlaying((prev) => !prev);
    setExpanded(true);
  }, [isPlaying, currentMa, onTimePositionChange]);

  const handleStop = useCallback(() => {
    setIsPlaying(false);
    setCurrentMa(541);
    triggeredExtinctions.current.clear();
    onBinHighlight(null);
    onTimePositionChange(null);
    setExpanded(false);
  }, [onBinHighlight, onTimePositionChange]);

  // Skip to previous/next mass extinction
  const skipToPrevExtinction = useCallback(() => {
    const older = SORTED_EXTINCTIONS.find((e) => e.age > currentMa + 1);
    if (older) {
      setCurrentMa(older.age);
      onBinHighlight(findBinAtAge(older.age));
      onTimePositionChange(older.age);
    }
  }, [currentMa, findBinAtAge, onBinHighlight, onTimePositionChange]);

  const skipToNextExtinction = useCallback(() => {
    const younger = [...SORTED_EXTINCTIONS].reverse().find((e) => e.age < currentMa - 1);
    if (younger) {
      setCurrentMa(younger.age);
      onBinHighlight(findBinAtAge(younger.age));
      onTimePositionChange(younger.age);
    }
  }, [currentMa, findBinAtAge, onBinHighlight, onTimePositionChange]);

  // Step one bin forward/backward
  const stepForward = useCallback(() => {
    const sorted = sortedBins.current;
    const idx = sorted.findIndex((b) => currentMa <= b.early_age && currentMa >= b.late_age);
    const next = sorted[idx + 1];
    if (next) {
      setCurrentMa(next.mid_age);
      onBinHighlight(next);
      onTimePositionChange(next.mid_age);
    }
  }, [currentMa, onBinHighlight, onTimePositionChange]);

  const stepBackward = useCallback(() => {
    const sorted = sortedBins.current;
    const idx = sorted.findIndex((b) => currentMa <= b.early_age && currentMa >= b.late_age);
    const prev = sorted[idx - 1];
    if (prev) {
      setCurrentMa(prev.mid_age);
      onBinHighlight(prev);
      onTimePositionChange(prev.mid_age);
    }
  }, [currentMa, onBinHighlight, onTimePositionChange]);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Don't capture when typing in inputs
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === ' ' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handlePlayToggle();
      } else if (e.key === 'ArrowRight' && e.shiftKey) {
        e.preventDefault();
        skipToNextExtinction();
      } else if (e.key === 'ArrowLeft' && e.shiftKey) {
        e.preventDefault();
        skipToPrevExtinction();
      } else if (e.key === 'ArrowRight' && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        stepForward();
      } else if (e.key === 'ArrowLeft' && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        stepBackward();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePlayToggle, skipToNextExtinction, skipToPrevExtinction, stepForward, stepBackward]);

  // Close speed menu on outside click
  useEffect(() => {
    if (!showSpeedMenu) return;
    function handleClick(e: MouseEvent) {
      if (speedMenuRef.current && !speedMenuRef.current.contains(e.target as Node)) {
        setShowSpeedMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showSpeedMenu]);

  const intervalLabel = findIntervalLabel(currentMa);
  const currentBin = findBinAtAge(currentMa);

  // Collapsed: just a play button
  if (!expanded && !isPlaying) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '4px 16px',
      }}>
        <button
          onClick={handlePlayToggle}
          title="Play timeline (Space)"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '4px 12px',
            borderRadius: 6,
            border: '1px solid #374151',
            background: '#1f2937',
            color: '#9ca3af',
            fontSize: 12,
            cursor: 'pointer',
            transition: 'all 0.15s',
          }}
        >
          <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor">
            <polygon points="0,0 10,6 0,12" />
          </svg>
          Play Timeline
        </button>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '6px 16px',
      borderBottom: '1px solid #1f2937',
      flexWrap: 'wrap',
    }}>
      {/* Skip backward */}
      <button
        onClick={skipToPrevExtinction}
        title="Previous mass extinction (Shift+Left)"
        style={iconButtonStyle}
      >
        <svg width="12" height="10" viewBox="0 0 12 10" fill="currentColor">
          <rect x="0" y="0" width="2" height="10" />
          <polygon points="12,0 4,5 12,10" />
        </svg>
      </button>

      {/* Play / Pause */}
      <button
        onClick={handlePlayToggle}
        title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
        style={{
          ...iconButtonStyle,
          background: isPlaying ? 'rgba(96, 165, 250, 0.15)' : '#1f2937',
          border: isPlaying ? '1px solid #60a5fa' : '1px solid #374151',
          color: isPlaying ? '#60a5fa' : '#e5e7eb',
          padding: '4px 10px',
        }}
      >
        {isPlaying ? (
          <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor">
            <rect x="0" y="0" width="3" height="12" />
            <rect x="7" y="0" width="3" height="12" />
          </svg>
        ) : (
          <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor">
            <polygon points="0,0 10,6 0,12" />
          </svg>
        )}
      </button>

      {/* Skip forward */}
      <button
        onClick={skipToNextExtinction}
        title="Next mass extinction (Shift+Right)"
        style={iconButtonStyle}
      >
        <svg width="12" height="10" viewBox="0 0 12 10" fill="currentColor">
          <polygon points="0,0 8,5 0,10" />
          <rect x="10" y="0" width="2" height="10" />
        </svg>
      </button>

      {/* Scrubber */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, minWidth: 120 }}>
        <input
          type="range"
          min={0}
          max={541}
          step={0.5}
          value={541 - currentMa}
          onChange={(e) => {
            const ma = 541 - parseFloat(e.target.value);
            setCurrentMa(ma);
            const bin = findBinAtAge(ma);
            onBinHighlight(bin);
            onTimePositionChange(ma);
          }}
          style={{
            flex: 1,
            accentColor: '#60a5fa',
            cursor: 'pointer',
            height: 4,
          }}
        />
      </div>

      {/* Position label */}
      <span style={{
        color: '#e5e7eb',
        fontSize: 12,
        fontWeight: 500,
        minWidth: 60,
        textAlign: 'right',
        whiteSpace: 'nowrap',
      }}>
        {currentMa.toFixed(0)} Ma
      </span>
      {(intervalLabel || currentBin) && (
        <span style={{ color: '#6b7280', fontSize: 11, whiteSpace: 'nowrap' }}>
          {intervalLabel || currentBin?.interval_name || ''}
        </span>
      )}

      {/* Speed selector */}
      <div ref={speedMenuRef} style={{ position: 'relative' }}>
        <button
          onClick={() => setShowSpeedMenu((prev) => !prev)}
          style={{
            padding: '3px 8px',
            borderRadius: 4,
            border: '1px solid #374151',
            background: '#1f2937',
            color: '#9ca3af',
            fontSize: 11,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {speed}x
        </button>
        {showSpeedMenu && (
          <div style={{
            position: 'absolute',
            bottom: '100%',
            right: 0,
            marginBottom: 4,
            background: '#1f2937',
            border: '1px solid #374151',
            borderRadius: 6,
            padding: 2,
            zIndex: 50,
            boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
          }}>
            {SPEEDS.map((s) => (
              <button
                key={s}
                onClick={() => { setSpeed(s); setShowSpeedMenu(false); }}
                style={{
                  display: 'block',
                  width: '100%',
                  padding: '4px 16px',
                  background: s === speed ? '#293548' : 'transparent',
                  border: 'none',
                  borderRadius: 4,
                  color: s === speed ? '#60a5fa' : '#e5e7eb',
                  fontSize: 12,
                  cursor: 'pointer',
                  textAlign: 'left',
                  whiteSpace: 'nowrap',
                }}
              >
                {s}x
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Stop button */}
      <button
        onClick={handleStop}
        title="Stop and reset"
        style={{
          ...iconButtonStyle,
          color: '#6b7280',
        }}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor">
          <rect x="0" y="0" width="10" height="10" rx="1" />
        </svg>
      </button>
    </div>
  );
}

const iconButtonStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '4px 6px',
  borderRadius: 4,
  border: '1px solid #374151',
  background: '#1f2937',
  color: '#9ca3af',
  cursor: 'pointer',
  transition: 'all 0.15s',
  flexShrink: 0,
};
