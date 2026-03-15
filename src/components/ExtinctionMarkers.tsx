import { useState } from 'react';
import type { MassExtinction } from '../api/types';
import type { ScaleLinear } from 'd3';

const MARGIN_TOP = 20;
const BAND_HALF_WIDTH = 3; // ±3 Ma

const LABELS: Record<string, string> = {
  'End-Ordovician': 'O',
  'Late Devonian (Kellwasser/Hangenberg)': 'D',
  'End-Permian (The Great Dying)': 'P',
  'End-Triassic': 'T',
  'End-Cretaceous (K-Pg)': 'K',
};

interface ExtinctionMarkersProps {
  extinctions: MassExtinction[];
  timeScale: ScaleLinear<number, number>;
  chartHeight: number;
  onSelect: (extinction: MassExtinction | null) => void;
  selectedExtinction: MassExtinction | null;
  pulsingExtinction?: string | null;
}

export function ExtinctionMarkers({
  extinctions,
  timeScale,
  chartHeight,
  onSelect,
  selectedExtinction,
  pulsingExtinction,
}: ExtinctionMarkersProps) {
  const [hoveredAge, setHoveredAge] = useState<number | null>(null);

  return (
    <g className="extinction-markers">
      {extinctions.map((ext) => {
        const x = timeScale(ext.age);
        const bandLeft = timeScale(ext.age + BAND_HALF_WIDTH);
        const bandRight = timeScale(ext.age - BAND_HALF_WIDTH);
        const bandWidth = bandRight - bandLeft;
        const isSelected = selectedExtinction?.age === ext.age;
        const isHovered = hoveredAge === ext.age;
        const isPulsing = pulsingExtinction === ext.name;
        const label = LABELS[ext.name] ?? '?';

        return (
          <g key={ext.age}>
            {/* Semi-transparent band */}
            <rect
              x={bandLeft}
              y={MARGIN_TOP}
              width={bandWidth}
              height={chartHeight - MARGIN_TOP - 5}
              fill="#ef4444"
              fillOpacity={isPulsing ? 0.25 : isSelected ? 0.14 : isHovered ? 0.12 : 0.06}
              style={{ transition: 'fill-opacity 0.15s' }}
            />

            {/* Vertical dashed line */}
            <line
              x1={x}
              y1={MARGIN_TOP}
              x2={x}
              y2={chartHeight - 5}
              stroke="#ef4444"
              strokeWidth={isSelected ? 2.5 : 2}
              strokeOpacity={isPulsing ? 1 : isSelected ? 0.8 : isHovered ? 0.6 : 0.35}
              strokeDasharray="4,4"
              style={{ transition: 'stroke-opacity 0.15s' }}
            />

            {/* Label pill at top */}
            <g transform={`translate(${x}, ${MARGIN_TOP - 2})`}>
              <rect
                x={-9}
                y={-14}
                width={18}
                height={16}
                rx={4}
                fill={isSelected ? '#ef4444' : '#1f2937'}
                stroke={isSelected ? '#ef4444' : '#374151'}
                strokeWidth={0.5}
              />
              <text
                textAnchor="middle"
                dy="-3"
                fontSize={10}
                fontWeight={600}
                fontFamily="system-ui, sans-serif"
                fill={isSelected ? '#ffffff' : '#e5e7eb'}
              >
                {label}
              </text>
            </g>

            {/* Clickable hit area */}
            <rect
              x={bandLeft - 4}
              y={0}
              width={bandWidth + 8}
              height={chartHeight}
              fill="transparent"
              cursor="pointer"
              onMouseEnter={() => setHoveredAge(ext.age)}
              onMouseLeave={() => setHoveredAge(null)}
              onClick={() => onSelect(isSelected ? null : ext)}
            />
          </g>
        );
      })}
    </g>
  );
}
