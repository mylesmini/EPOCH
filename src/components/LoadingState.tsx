import { CHART_MARGIN } from './DiversityCurve';

interface SkeletonProps {
  type: 'skeleton';
  width: number;
  height: number;
}

interface ErrorProps {
  type: 'error';
  message: string;
  onRetry: () => void;
}

interface EmptyProps {
  type: 'empty';
  taxonName: string;
  reso: string;
}

type LoadingStateProps = SkeletonProps | ErrorProps | EmptyProps;

export function LoadingState(props: LoadingStateProps) {
  if (props.type === 'skeleton') {
    return <SkeletonChart width={props.width} height={props.height} />;
  }

  if (props.type === 'error') {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        gap: 12,
        minHeight: 300,
      }}>
        <p style={{ color: '#ef4444', fontSize: 14 }}>
          Failed to load diversity data.
        </p>
        <p style={{ color: '#6b7280', fontSize: 13 }}>
          The PBDB API may be temporarily unavailable.
        </p>
        <button
          onClick={props.onRetry}
          style={{
            marginTop: 8,
            padding: '6px 20px',
            background: '#1f2937',
            color: '#e5e7eb',
            border: '1px solid #374151',
            borderRadius: 6,
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 40,
      gap: 8,
      minHeight: 300,
    }}>
      <p style={{ color: '#9ca3af', fontSize: 14 }}>
        No diversity data found for <strong>{props.taxonName}</strong> at {props.reso} resolution.
      </p>
      <p style={{ color: '#6b7280', fontSize: 13 }}>
        Try a broader taxonomic group or coarser resolution.
      </p>
    </div>
  );
}

function SkeletonChart({ width, height }: { width: number; height: number }) {
  const left = CHART_MARGIN.left;
  const right = width - CHART_MARGIN.right;
  const top = CHART_MARGIN.top;
  const bottom = height - CHART_MARGIN.bottom;
  const plotWidth = right - left;

  // A rough diversity-curve-shaped path
  const points = [
    [0, 0.85], [0.05, 0.7], [0.12, 0.45], [0.2, 0.35], [0.28, 0.5],
    [0.35, 0.55], [0.42, 0.3], [0.5, 0.25], [0.58, 0.35], [0.65, 0.2],
    [0.72, 0.15], [0.8, 0.1], [0.88, 0.05], [0.95, 0.08], [1, 0.12],
  ];

  const plotHeight = bottom - top;
  const pathD = points
    .map(([px, py], i) => {
      const x = left + (px ?? 0) * plotWidth;
      const y = top + (py ?? 0) * plotHeight;
      return `${i === 0 ? 'M' : 'L'}${x},${y}`;
    })
    .join(' ');

  const areaD = pathD + ` L${right},${bottom} L${left},${bottom} Z`;

  return (
    <div style={{ position: 'relative' }}>
      <svg width={width} height={height} style={{ display: 'block' }}>
        <defs>
          <linearGradient id="skeleton-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1f2937">
              <animate attributeName="offset" values="-1;2" dur="1.5s" repeatCount="indefinite" />
            </stop>
            <stop offset="50%" stopColor="#293548">
              <animate attributeName="offset" values="-0.5;2.5" dur="1.5s" repeatCount="indefinite" />
            </stop>
            <stop offset="100%" stopColor="#1f2937">
              <animate attributeName="offset" values="0;3" dur="1.5s" repeatCount="indefinite" />
            </stop>
          </linearGradient>
        </defs>
        <path d={areaD} fill="url(#skeleton-grad)" opacity={0.6} />
        <path d={pathD} fill="none" stroke="#293548" strokeWidth={2} />
      </svg>
      <div style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <p style={{ color: '#6b7280', fontSize: 14 }}>Loading diversity data...</p>
      </div>
    </div>
  );
}
