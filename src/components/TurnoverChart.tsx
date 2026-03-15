import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { CHART_MARGIN } from './DiversityCurve';
import type { PerCapitaRates } from '../utils/rates';

const TURNOVER_HEIGHT = 100;

export interface TurnoverDataset {
  rates: PerCapitaRates[];
  color: string;
  label: string;
}

interface TurnoverChartProps {
  datasets: TurnoverDataset[];
  timeScale: d3.ScaleLinear<number, number>;
  width: number;
}

export function TurnoverChart({ datasets, timeScale, width }: TurnoverChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || width <= 0) return;

    const svg = d3.select(svgRef.current);
    const plotHeight = TURNOVER_HEIGHT - CHART_MARGIN.top - 5;

    // Find max absolute turnover across all datasets
    let maxAbs = 0;
    for (const ds of datasets) {
      for (const d of ds.rates) {
        if (d.turnoverRate !== null) {
          const abs = Math.abs(d.turnoverRate);
          if (abs > maxAbs) maxAbs = abs;
        }
      }
    }
    if (maxAbs === 0) maxAbs = 0.1;

    // Y scale centered on zero
    const yScale = d3.scaleLinear()
      .domain([-maxAbs * 1.1, maxAbs * 1.1])
      .range([CHART_MARGIN.top + plotHeight, CHART_MARGIN.top])
      .nice();

    const zeroY = yScale(0);

    // --- Initialize structure ---
    if (svg.select('.turnover-grid-g').empty()) {
      svg.append('g').attr('class', 'turnover-grid-g');
      svg.append('g').attr('class', 'turnover-bars-g');
      svg.append('g').attr('class', 'turnover-zero-g');
      svg.append('g').attr('class', 'turnover-axis-g');
      svg.append('text').attr('class', 'turnover-y-label');
    }

    // --- Grid ---
    const gridG = svg.select<SVGGElement>('.turnover-grid-g');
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

    // --- Zero line ---
    svg.select('.turnover-zero-g')
      .selectAll('line')
      .data([0])
      .join('line')
      .attr('x1', CHART_MARGIN.left)
      .attr('x2', width - CHART_MARGIN.right)
      .attr('y1', zeroY)
      .attr('y2', zeroY)
      .attr('stroke', '#6b7280')
      .attr('stroke-opacity', 0.4)
      .attr('stroke-width', 1)
      .attr('shape-rendering', 'crispEdges');

    // --- Y Axis ---
    const axisG = svg.select<SVGGElement>('.turnover-axis-g');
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
    svg.select('.turnover-y-label')
      .attr('transform', 'rotate(-90)')
      .attr('x', -(CHART_MARGIN.top + plotHeight / 2))
      .attr('y', 16)
      .attr('text-anchor', 'middle')
      .attr('fill', '#6b7280')
      .attr('font-size', 11)
      .text('Turnover');

    // --- Bars ---
    const barsG = svg.select<SVGGElement>('.turnover-bars-g');
    const numDatasets = datasets.length;
    const singleTaxon = numDatasets === 1;

    // Flatten all bins with dataset index for grouped bars
    interface BarDatum {
      key: string;
      dsIdx: number;
      midAge: number;
      earlyAge: number;
      lateAge: number;
      turnover: number;
      color: string;
    }

    const barData: BarDatum[] = [];
    datasets.forEach((ds, dsIdx) => {
      for (const d of ds.rates) {
        if (d.turnoverRate === null) continue;
        barData.push({
          key: `${ds.label}-${d.intervalName}`,
          dsIdx,
          midAge: d.midAge,
          earlyAge: d.earlyAge,
          lateAge: d.lateAge,
          turnover: d.turnoverRate,
          color: ds.color,
        });
      }
    });

    barsG.selectAll<SVGRectElement, BarDatum>('rect')
      .data(barData, (d) => d.key)
      .join(
        (enter) => enter.append('rect')
          .attr('x', (d) => {
            const binLeft = timeScale(d.earlyAge);
            const binRight = timeScale(d.lateAge);
            const binW = Math.abs(binRight - binLeft);
            if (singleTaxon) return Math.min(binLeft, binRight) + 1;
            const slotW = binW / numDatasets;
            return Math.min(binLeft, binRight) + d.dsIdx * slotW + 1;
          })
          .attr('width', (d) => {
            const binW = Math.abs(timeScale(d.lateAge) - timeScale(d.earlyAge));
            const w = singleTaxon ? binW - 2 : binW / numDatasets - 1;
            return Math.max(1, w);
          })
          .attr('y', zeroY)
          .attr('height', 0)
          .attr('fill', (d) => singleTaxon
            ? (d.turnover >= 0 ? '#22c55e' : '#ef4444')
            : d.color)
          .attr('fill-opacity', singleTaxon ? 0.7 : 0.6)
          .call((sel) => sel.transition().duration(500).ease(d3.easeCubicInOut)
            .attr('y', (d) => d.turnover >= 0 ? yScale(d.turnover) : zeroY)
            .attr('height', (d) => Math.abs(yScale(d.turnover) - zeroY))
          ),
        (update) => update
          .attr('fill', (d) => singleTaxon
            ? (d.turnover >= 0 ? '#22c55e' : '#ef4444')
            : d.color)
          .attr('fill-opacity', singleTaxon ? 0.7 : 0.6)
          .attr('x', (d) => {
            const binLeft = timeScale(d.earlyAge);
            const binRight = timeScale(d.lateAge);
            const binW = Math.abs(binRight - binLeft);
            if (singleTaxon) return Math.min(binLeft, binRight) + 1;
            const slotW = binW / numDatasets;
            return Math.min(binLeft, binRight) + d.dsIdx * slotW + 1;
          })
          .attr('width', (d) => {
            const binW = Math.abs(timeScale(d.lateAge) - timeScale(d.earlyAge));
            const w = singleTaxon ? binW - 2 : binW / numDatasets - 1;
            return Math.max(1, w);
          })
          .transition().duration(500).ease(d3.easeCubicInOut)
          .attr('y', (d) => d.turnover >= 0 ? yScale(d.turnover) : zeroY)
          .attr('height', (d) => Math.abs(yScale(d.turnover) - zeroY)),
        (exit) => exit.transition().duration(300).style('opacity', 0).remove(),
      );

  }, [datasets, timeScale, width]);

  useEffect(() => {
    return () => {
      if (svgRef.current) {
        d3.select(svgRef.current).selectAll('*').remove();
      }
    };
  }, []);

  return (
    <div style={{
      position: 'relative',
      borderTop: '1px solid #1f2937',
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '6px 14px 0',
      }}>
        <span style={{ color: '#6b7280', fontSize: 11, fontWeight: 500 }}>
          Net Turnover
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 10, color: '#6b7280' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 8, height: 8, background: '#22c55e', borderRadius: 2, display: 'inline-block' }} />
            Radiation
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 8, height: 8, background: '#ef4444', borderRadius: 2, display: 'inline-block' }} />
            Extinction
          </span>
        </div>
      </div>

      <svg
        ref={svgRef}
        width={width}
        height={TURNOVER_HEIGHT}
        style={{ display: 'block' }}
      />
    </div>
  );
}
