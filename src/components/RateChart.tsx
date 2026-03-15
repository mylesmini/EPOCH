import { useCallback, useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { CHART_MARGIN } from './DiversityCurve';
import { MASS_EXTINCTIONS } from '../data/extinctions';
import type { PerCapitaRates } from '../utils/rates';

const RATE_HEIGHT = 150;

export interface RateDataset {
  rates: PerCapitaRates[];
  color: string;
  label: string;
}

interface RateChartProps {
  datasets: RateDataset[];
  timeScale: d3.ScaleLinear<number, number>;
  width: number;
  rateMethod: 'simple' | 'percapita';
}

interface TooltipState {
  x: number;
  y: number;
  interval: string;
  age: number;
  origRate: number | null;
  extRate: number | null;
  extinction: string | null;
}

function findExtinction(age: number): string | null {
  for (const ext of MASS_EXTINCTIONS) {
    if (Math.abs(age - ext.age) <= 8) return ext.name;
  }
  return null;
}

export function RateChart({ datasets, timeScale, width, rateMethod }: RateChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const yScaleRef = useRef<d3.ScaleLinear<number, number> | null>(null);

  const getOrigRate = (d: PerCapitaRates) =>
    rateMethod === 'percapita' ? d.perCapitaOrigRate : d.simpleOrigRate;
  const getExtRate = (d: PerCapitaRates) =>
    rateMethod === 'percapita' ? d.perCapitaExtRate : d.simpleExtRate;

  useEffect(() => {
    if (!svgRef.current || width <= 0) return;

    const svg = d3.select(svgRef.current);
    const plotHeight = RATE_HEIGHT - CHART_MARGIN.top - 5;

    // Y max across all datasets
    let globalMax = 0;
    for (const ds of datasets) {
      for (const d of ds.rates) {
        const orig = getOrigRate(d);
        const ext = getExtRate(d);
        if (orig !== null && orig > globalMax) globalMax = orig;
        if (ext !== null && ext > globalMax) globalMax = ext;
      }
    }

    const yScale = d3.scaleLinear()
      .domain([0, globalMax * 1.1])
      .range([CHART_MARGIN.top + plotHeight, CHART_MARGIN.top])
      .nice();

    yScaleRef.current = yScale;

    // --- Initialize structure ---
    if (svg.select('.rate-grid-g').empty()) {
      svg.append('g').attr('class', 'rate-grid-g');
      svg.append('g').attr('class', 'rate-curves-g');
      svg.append('g').attr('class', 'rate-axis-g');
      svg.append('text').attr('class', 'rate-y-label');
    }

    // --- Grid ---
    const gridG = svg.select<SVGGElement>('.rate-grid-g');
    const ticks = yScale.ticks(4);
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
    const axisG = svg.select<SVGGElement>('.rate-axis-g');
    const yAxis = d3.axisLeft(yScale)
      .ticks(4)
      .tickSize(0)
      .tickPadding(8)
      .tickFormat(d3.format('.2f'));

    axisG
      .attr('transform', `translate(${CHART_MARGIN.left}, 0)`)
      .transition()
      .duration(500)
      .call(yAxis);

    axisG.select('.domain').remove();
    axisG.selectAll('text')
      .attr('fill', '#6b7280')
      .attr('font-size', 10);

    // --- Y Label ---
    svg.select('.rate-y-label')
      .attr('transform', 'rotate(-90)')
      .attr('x', -(CHART_MARGIN.top + plotHeight / 2))
      .attr('y', 16)
      .attr('text-anchor', 'middle')
      .attr('fill', '#6b7280')
      .attr('font-size', 11)
      .text(rateMethod === 'percapita' ? 'Rate (per Lmy)' : 'Rate (per bin)');

    // --- Rate curves ---
    const curvesG = svg.select<SVGGElement>('.rate-curves-g');

    const groups = curvesG.selectAll<SVGGElement, RateDataset>('.rate-group')
      .data(datasets, (d) => d.label);

    groups.exit().transition().duration(300).style('opacity', 0).remove();

    const enter = groups.enter().append('g').attr('class', 'rate-group');
    enter.append('path').attr('class', 'orig-line');
    enter.append('path').attr('class', 'ext-line');

    const merged = enter.merge(groups);

    merged.each(function (ds) {
      const g = d3.select(this);
      const bins = [...ds.rates].sort((a, b) => b.midAge - a.midAge);

      const origLine = d3.line<PerCapitaRates>()
        .defined((d) => getOrigRate(d) !== null)
        .x((d) => timeScale(d.midAge))
        .y((d) => yScale(getOrigRate(d) ?? 0))
        .curve(d3.curveMonotoneX);

      const extLine = d3.line<PerCapitaRates>()
        .defined((d) => getExtRate(d) !== null)
        .x((d) => timeScale(d.midAge))
        .y((d) => yScale(getExtRate(d) ?? 0))
        .curve(d3.curveMonotoneX);

      g.select('.orig-line')
        .attr('fill', 'none')
        .attr('stroke', ds.color)
        .attr('stroke-width', 1.5)
        .transition().duration(500).ease(d3.easeCubicInOut)
        .attr('d', origLine(bins) ?? '');

      g.select('.ext-line')
        .attr('fill', 'none')
        .attr('stroke', ds.color)
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '6,3')
        .transition().duration(500).ease(d3.easeCubicInOut)
        .attr('d', extLine(bins) ?? '');
    });

  }, [datasets, timeScale, width, rateMethod]);

  useEffect(() => {
    return () => {
      if (svgRef.current) {
        d3.select(svgRef.current).selectAll('*').remove();
      }
    };
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg || datasets.length === 0) return;

    const rect = svg.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseAge = timeScale.invert(mouseX);

    let closestBin: PerCapitaRates | null = null;
    let closestDist = Infinity;
    for (const ds of datasets) {
      for (const bin of ds.rates) {
        const dist = Math.abs(bin.midAge - mouseAge);
        if (dist < closestDist) {
          closestDist = dist;
          closestBin = bin;
        }
      }
    }

    if (!closestBin || mouseX < CHART_MARGIN.left || mouseX > width - CHART_MARGIN.right) {
      setTooltip(null);
      return;
    }

    const orig = getOrigRate(closestBin);
    const ext = getExtRate(closestBin);
    const yScale = yScaleRef.current;
    const maxRate = Math.max(orig ?? 0, ext ?? 0);

    setTooltip({
      x: timeScale(closestBin.midAge),
      y: yScale ? yScale(maxRate) - 10 : CHART_MARGIN.top,
      interval: closestBin.intervalName,
      age: closestBin.midAge,
      origRate: orig,
      extRate: ext,
      extinction: findExtinction(closestBin.midAge),
    });
  }, [datasets, timeScale, width, rateMethod]);

  const handleMouseLeave = useCallback(() => setTooltip(null), []);

  const rateLabel = rateMethod === 'percapita' ? 'Per-capita rate' : 'Rate';

  return (
    <div style={{
      position: 'relative',
      borderTop: '1px solid #1f2937',
    }}>
      {/* Chart header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '6px 14px 0',
      }}>
        <span style={{ color: '#6b7280', fontSize: 11, fontWeight: 500 }}>
          Origination &amp; Extinction Rates
          {rateMethod === 'percapita' && (
            <span style={{ fontWeight: 400 }}> (Foote, 2000)</span>
          )}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 10, color: '#6b7280' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <svg width="16" height="2"><line x1="0" y1="1" x2="16" y2="1" stroke="#9ca3af" strokeWidth="1.5" /></svg>
            Origination
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <svg width="16" height="2"><line x1="0" y1="1" x2="16" y2="1" stroke="#9ca3af" strokeWidth="1.5" strokeDasharray="4,2" /></svg>
            Extinction
          </span>
        </div>
      </div>

      <svg
        ref={svgRef}
        width={width}
        height={RATE_HEIGHT}
        style={{ display: 'block' }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      />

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
          <div style={{ fontWeight: 600, marginBottom: 2 }}>
            {tooltip.interval} ({tooltip.age.toFixed(1)} Ma)
          </div>
          {tooltip.extinction && (
            <div style={{ color: '#ef4444', fontSize: 10, marginBottom: 2 }}>
              {tooltip.extinction}
            </div>
          )}
          <div>{rateLabel} orig: {tooltip.origRate !== null ? tooltip.origRate.toFixed(3) : '—'}</div>
          <div>{rateLabel} ext: {tooltip.extRate !== null ? tooltip.extRate.toFixed(3) : '—'}</div>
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
