import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import * as d3 from 'd3';
import type { DiversityBin } from '../api/types';
import type { SQSResult } from '../utils/sqs';

export const CHART_MARGIN = { top: 20, right: 20, bottom: 5, left: 60 } as const;

const COUNT_LABELS: Record<string, string> = {
  genera: 'Genera',
  families: 'Families',
  orders: 'Orders',
};

export interface CurveDataset {
  data: DiversityBin[];
  color: string;
  label: string;
  isQuickLoading: boolean;
}

interface TooltipData {
  x: number;
  y: number;
  intervalName: string;
  age: number;
  values: Array<{ label: string; color: string; value: number; dashed?: boolean }>;
}

interface DiversityCurveProps {
  datasets: CurveDataset[];
  timeRange: [number, number];
  width: number;
  height: number;
  showRangeThrough: boolean;
  countLabel?: string;
  selectedBin: DiversityBin | null;
  onBinSelect: (bin: DiversityBin | null) => void;
  sqsData?: SQSResult[] | null;
  sqsQuorum?: number;
  revealUpTo?: number | null;
  children?: ReactNode;
}

export function DiversityCurve({
  datasets,
  timeRange,
  width,
  height,
  showRangeThrough,
  countLabel = 'genera',
  selectedBin,
  onBinSelect,
  sqsData,
  sqsQuorum,
  revealUpTo,
  children,
}: DiversityCurveProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const xScaleRef = useRef<d3.ScaleLinear<number, number> | null>(null);
  const yScaleRef = useRef<d3.ScaleLinear<number, number> | null>(null);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);

  useEffect(() => {
    if (!svgRef.current || width <= 0 || height <= 0) return;

    const svg = d3.select(svgRef.current);
    const plotHeight = height - CHART_MARGIN.top - CHART_MARGIN.bottom;

    // --- Value accessor ---
    const getValue = (d: DiversityBin, isQuick: boolean) =>
      showRangeThrough && !isQuick ? d.range_through : d.sampled_in_bin;

    // --- Scales ---
    const xScale = d3.scaleLinear()
      .domain(timeRange)
      .range([CHART_MARGIN.left, width - CHART_MARGIN.right]);

    // Y max across all datasets
    let globalMax = 0;
    for (const ds of datasets) {
      const localMax = d3.max(ds.data, (d) => getValue(d, ds.isQuickLoading)) ?? 0;
      if (localMax > globalMax) globalMax = localMax;
    }

    const yScale = d3.scaleLinear()
      .domain([0, globalMax * 1.08])
      .range([CHART_MARGIN.top + plotHeight, CHART_MARGIN.top])
      .nice();

    xScaleRef.current = xScale;
    yScaleRef.current = yScale;

    // --- Initialize structure ---
    if (svg.select('.grid-g').empty()) {
      svg.append('g').attr('class', 'grid-g');
      svg.append('g').attr('class', 'curves-g');
      svg.append('g').attr('class', 'axis-g');
      svg.append('text').attr('class', 'y-label');
    }

    // --- Grid ---
    const gridG = svg.select<SVGGElement>('.grid-g');
    const ticks = yScale.ticks(6);
    gridG.selectAll('line')
      .data(ticks)
      .join('line')
      .attr('x1', CHART_MARGIN.left)
      .attr('x2', width - CHART_MARGIN.right)
      .attr('y1', (d) => yScale(d))
      .attr('y2', (d) => yScale(d))
      .attr('stroke', '#ffffff')
      .attr('stroke-opacity', 0.06)
      .attr('shape-rendering', 'crispEdges');

    // --- Y Axis ---
    const axisG = svg.select<SVGGElement>('.axis-g');
    const yAxis = d3.axisLeft(yScale)
      .ticks(6)
      .tickSize(0)
      .tickPadding(8);

    axisG
      .attr('transform', `translate(${CHART_MARGIN.left}, 0)`)
      .transition()
      .duration(500)
      .call(yAxis);

    axisG.select('.domain').remove();
    axisG.selectAll('text')
      .attr('fill', '#6b7280')
      .attr('font-size', 11);

    // --- Y Label ---
    svg.select('.y-label')
      .attr('transform', 'rotate(-90)')
      .attr('x', -(CHART_MARGIN.top + plotHeight / 2))
      .attr('y', 16)
      .attr('text-anchor', 'middle')
      .attr('fill', '#6b7280')
      .attr('font-size', 12)
      .text(COUNT_LABELS[countLabel] ?? 'Genera');

    // --- Curves ---
    const curvesG = svg.select<SVGGElement>('.curves-g');

    // Sort: largest peak in back, smallest in front
    const sorted = [...datasets].sort((a, b) => {
      const maxA = d3.max(a.data, (d) => getValue(d, a.isQuickLoading)) ?? 0;
      const maxB = d3.max(b.data, (d) => getValue(d, b.isQuickLoading)) ?? 0;
      return maxB - maxA;
    });

    // Bind curve groups by label (stable key)
    const groups = curvesG.selectAll<SVGGElement, CurveDataset>('.curve-group')
      .data(sorted, (d) => d.label);

    groups.exit().transition().duration(300).style('opacity', 0).remove();

    const enter = groups.enter().append('g').attr('class', 'curve-group');
    enter.append('path').attr('class', 'area-path');
    enter.append('path').attr('class', 'line-path');

    const merged = enter.merge(groups);

    merged.each(function (ds) {
      const g = d3.select(this);
      const bins = [...ds.data].sort((a, b) => b.mid_age - a.mid_age);

      const areaGen = d3.area<DiversityBin>()
        .x((d) => xScale(d.mid_age))
        .y0(yScale(0))
        .y1((d) => yScale(getValue(d, ds.isQuickLoading)))
        .curve(d3.curveMonotoneX);

      const lineGen = d3.line<DiversityBin>()
        .x((d) => xScale(d.mid_age))
        .y((d) => yScale(getValue(d, ds.isQuickLoading)))
        .curve(d3.curveMonotoneX);

      const areaD = areaGen(bins) ?? '';
      const lineD = lineGen(bins) ?? '';

      g.select('.area-path')
        .attr('fill', ds.color)
        .attr('fill-opacity', datasets.length > 1 ? 0.12 : 0.15)
        .transition().duration(500).ease(d3.easeCubicInOut)
        .attr('d', areaD);

      g.select('.line-path')
        .attr('fill', 'none')
        .attr('stroke', ds.color)
        .attr('stroke-width', 2)
        .transition().duration(500).ease(d3.easeCubicInOut)
        .attr('d', lineD);
    });

    // --- SQS Curve (dashed overlay) ---
    if (sqsData && sqsData.length > 0) {
      const baseColor = datasets[0]?.color ?? '#60a5fa';
      const sqsColor = d3.color(baseColor)?.brighter(0.5)?.toString() ?? baseColor;
      const sqsBins = [...sqsData].sort((a, b) => b.midAge - a.midAge);

      const sqsLine = d3.line<SQSResult>()
        .defined((d) => d.sqsDiversity !== null)
        .x((d) => xScale(d.midAge))
        .y((d) => yScale(d.sqsDiversity!))
        .curve(d3.curveMonotoneX);

      if (curvesG.select('.sqs-line').empty()) {
        curvesG.append('path').attr('class', 'sqs-line');
      }

      curvesG.select('.sqs-line')
        .attr('fill', 'none')
        .attr('stroke', sqsColor)
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '6,3')
        .transition().duration(500).ease(d3.easeCubicInOut)
        .attr('d', sqsLine(sqsBins) ?? '');
    } else {
      curvesG.select('.sqs-line').remove();
    }

  }, [datasets, width, height, timeRange, showRangeThrough, countLabel, sqsData]);

  // --- Progressive reveal clip path ---
  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    const curvesG = svg.select<SVGGElement>('.curves-g');

    if (revealUpTo != null && xScaleRef.current) {
      const clipX = xScaleRef.current(revealUpTo);
      // Ensure defs/clipPath exist
      let defs = svg.select<SVGDefsElement>('defs');
      if (defs.empty()) defs = svg.append('defs');

      let clipPath = defs.select<SVGClipPathElement>('#reveal-clip');
      if (clipPath.empty()) {
        clipPath = defs.append('clipPath').attr('id', 'reveal-clip');
        clipPath.append('rect');
      }

      clipPath.select('rect')
        .attr('x', CHART_MARGIN.left)
        .attr('y', 0)
        .attr('width', Math.max(0, clipX - CHART_MARGIN.left))
        .attr('height', height);

      curvesG.attr('clip-path', 'url(#reveal-clip)');
    } else {
      curvesG.attr('clip-path', null);
      svg.select('#reveal-clip').remove();
    }
  }, [revealUpTo, width, height]);

  useEffect(() => {
    return () => {
      if (svgRef.current) {
        d3.select(svgRef.current).selectAll('*').remove();
      }
    };
  }, []);

  // --- Tooltip mouse handlers ---

  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const xScale = xScaleRef.current;
    const yScale = yScaleRef.current;
    if (!svg || !xScale || !yScale || datasets.length === 0) return;

    const rect = svg.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;

    if (mouseX < CHART_MARGIN.left || mouseX > width - CHART_MARGIN.right) {
      setTooltip(null);
      return;
    }

    const mouseAge = xScale.invert(mouseX);
    const getValue = (d: DiversityBin, isQuick: boolean) =>
      showRangeThrough && !isQuick ? d.range_through : d.sampled_in_bin;

    // Find closest age across all datasets
    let closestAge = 0;
    let closestDist = Infinity;
    let intervalName = '';
    for (const ds of datasets) {
      for (const bin of ds.data) {
        const dist = Math.abs(bin.mid_age - mouseAge);
        if (dist < closestDist) {
          closestDist = dist;
          closestAge = bin.mid_age;
          intervalName = bin.interval_name;
        }
      }
    }

    // Collect values from all datasets at this age
    const values: Array<{ label: string; color: string; value: number; dashed?: boolean }> = [];
    for (const ds of datasets) {
      let best: DiversityBin | null = null;
      let bestDist = Infinity;
      for (const bin of ds.data) {
        const dist = Math.abs(bin.mid_age - closestAge);
        if (dist < bestDist) {
          bestDist = dist;
          best = bin;
        }
      }
      if (best) {
        values.push({
          label: ds.label,
          color: ds.color,
          value: getValue(best, ds.isQuickLoading),
        });
      }
    }

    values.sort((a, b) => b.value - a.value);

    // Add SQS value if available
    if (sqsData) {
      let closestSQS: SQSResult | null = null;
      let sqsDist = Infinity;
      for (const pt of sqsData) {
        const dist = Math.abs(pt.midAge - closestAge);
        if (dist < sqsDist) {
          sqsDist = dist;
          closestSQS = pt;
        }
      }
      if (closestSQS && closestSQS.sqsDiversity !== null) {
        const baseColor = datasets[0]?.color ?? '#60a5fa';
        const sqsColor = d3.color(baseColor)?.brighter(0.5)?.toString() ?? baseColor;
        values.push({
          label: `SQS (q=${sqsQuorum ?? 0.5})`,
          color: sqsColor,
          value: closestSQS.sqsDiversity,
          dashed: true,
        });
      }
    }

    const maxVal = values[0]?.value ?? 0;

    setTooltip({
      x: xScale(closestAge),
      y: yScale(maxVal) - 10,
      intervalName,
      age: closestAge,
      values,
    });
  }, [datasets, width, showRangeThrough, sqsData, sqsQuorum]);

  const handleMouseLeave = useCallback(() => setTooltip(null), []);

  const handleClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const xScale = xScaleRef.current;
    if (!svg || !xScale || datasets.length === 0) return;

    const rect = svg.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;

    if (mouseX < CHART_MARGIN.left || mouseX > width - CHART_MARGIN.right) {
      onBinSelect(null);
      return;
    }

    const mouseAge = xScale.invert(mouseX);

    // Find closest bin across all datasets
    let closestBin: DiversityBin | null = null;
    let closestDist = Infinity;
    for (const ds of datasets) {
      for (const bin of ds.data) {
        const dist = Math.abs(bin.mid_age - mouseAge);
        if (dist < closestDist) {
          closestDist = dist;
          closestBin = bin;
        }
      }
    }

    if (closestBin) {
      // Toggle off if clicking the same bin
      if (selectedBin && selectedBin.interval_name === closestBin.interval_name) {
        onBinSelect(null);
      } else {
        onBinSelect(closestBin);
      }
    }
  }, [datasets, width, selectedBin, onBinSelect]);

  return (
    <div style={{ position: 'relative' }}>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        role="img"
        aria-label="Biodiversity diversity curve chart"
        style={{ display: 'block', cursor: 'crosshair' }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
      >
        {/* Selected bin highlight */}
        {selectedBin && xScaleRef.current && (
          <rect
            x={xScaleRef.current(selectedBin.early_age)}
            y={CHART_MARGIN.top}
            width={Math.abs(
              xScaleRef.current(selectedBin.late_age) - xScaleRef.current(selectedBin.early_age),
            )}
            height={height - CHART_MARGIN.top - CHART_MARGIN.bottom}
            fill="#60a5fa"
            fillOpacity={0.08}
            stroke="#60a5fa"
            strokeOpacity={0.3}
            strokeWidth={1}
            pointerEvents="none"
          />
        )}
        {children}
        {/* Crosshair line */}
        {tooltip && (
          <line
            x1={tooltip.x}
            y1={CHART_MARGIN.top}
            x2={tooltip.x}
            y2={height - CHART_MARGIN.bottom}
            stroke="#ffffff"
            strokeOpacity={0.15}
            strokeWidth={1}
            strokeDasharray="4,4"
            pointerEvents="none"
          />
        )}
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div style={{
          position: 'absolute',
          left: tooltip.x,
          top: tooltip.y,
          transform: 'translate(-50%, -100%)',
          background: '#1f2937',
          border: '1px solid #374151',
          borderRadius: 6,
          padding: '6px 10px',
          fontSize: 11,
          color: '#e5e7eb',
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
          zIndex: 10,
          boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
        }}>
          <div style={{ fontWeight: 600, marginBottom: 3 }}>
            {tooltip.intervalName} ({tooltip.age.toFixed(1)} Ma)
          </div>
          {tooltip.values.map((v) => (
            <div key={v.label} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '1px 0' }}>
              {v.dashed ? (
                <svg width={12} height={7} style={{ flexShrink: 0 }}>
                  <line x1={0} y1={3.5} x2={12} y2={3.5} stroke={v.color} strokeWidth={2} strokeDasharray="3,2" />
                </svg>
              ) : (
                <span style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: v.color,
                  flexShrink: 0,
                }} />
              )}
              <span style={{ color: '#9ca3af' }}>{v.label}:</span>
              <span style={{ fontWeight: 600 }}>{v.value.toLocaleString()}</span>
            </div>
          ))}
          <div style={{
            position: 'absolute',
            bottom: -5,
            left: '50%',
            transform: 'translateX(-50%) rotate(45deg)',
            width: 8,
            height: 8,
            background: '#1f2937',
            borderRight: '1px solid #374151',
            borderBottom: '1px solid #374151',
          }} />
        </div>
      )}
    </div>
  );
}
