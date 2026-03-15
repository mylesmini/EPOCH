import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import type { GeologicInterval } from '../api/types';

const MARGIN_LEFT = 60;
const MARGIN_RIGHT = 20;

const ROWS = [
  { level: 3, height: 30, fontSize: 11, label: 'Period' },
  { level: 2, height: 20, fontSize: 10, label: 'Era' },
  { level: 1, height: 12, fontSize: 9, label: 'Eon' },
] as const;

const TOTAL_HEIGHT = ROWS.reduce((sum, r) => sum + r.height, 0);

interface TimescaleAxisProps {
  width: number;
  intervals: Record<number, GeologicInterval[]>;
  timeRange?: [number, number];
}

function luminance(hex: string): number {
  const c = hex.replace('#', '');
  const r = parseInt(c.substring(0, 2), 16) / 255;
  const g = parseInt(c.substring(2, 4), 16) / 255;
  const b = parseInt(c.substring(4, 6), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function TimescaleAxis({ width, intervals, timeRange = [541, 0] }: TimescaleAxisProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || width <= 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const timeScale = d3.scaleLinear()
      .domain(timeRange)
      .range([MARGIN_LEFT, width - MARGIN_RIGHT]);

    let yOffset = 0;

    for (const row of ROWS) {
      const levelIntervals = (intervals[row.level] ?? [])
        .filter((iv) => iv.early_age > timeRange[1] && iv.late_age < timeRange[0]);

      const g = svg.append('g').attr('transform', `translate(0, ${yOffset})`);

      // Rectangles
      g.selectAll('rect')
        .data(levelIntervals)
        .join('rect')
        .attr('x', (d) => timeScale(d.early_age))
        .attr('y', 0)
        .attr('width', (d) => timeScale(d.late_age) - timeScale(d.early_age))
        .attr('height', row.height)
        .attr('fill', (d) => d.color)
        .attr('stroke', '#0a0e17')
        .attr('stroke-width', 0.5);

      // Labels
      g.selectAll('text')
        .data(levelIntervals)
        .join('text')
        .attr('x', (d) => (timeScale(d.early_age) + timeScale(d.late_age)) / 2)
        .attr('y', row.height / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'middle')
        .attr('font-size', row.fontSize)
        .attr('font-family', 'system-ui, sans-serif')
        .attr('font-weight', 500)
        .attr('pointer-events', 'none')
        .attr('fill', (d) => luminance(d.color) > 0.5 ? '#1a1a2e' : '#f0f0f0')
        .text((d) => {
          const rectWidth = timeScale(d.late_age) - timeScale(d.early_age);
          const fullWidth = d.name.length * row.fontSize * 0.6;
          const abbrevWidth = (d.abbrev?.length ?? 0) * row.fontSize * 0.6;

          if (fullWidth < rectWidth - 4) return d.name;
          if (d.abbrev && abbrevWidth < rectWidth - 4) return d.abbrev;
          return '';
        });

      yOffset += row.height;
    }
  }, [width, intervals, timeRange]);

  return (
    <svg
      ref={svgRef}
      width={width}
      height={TOTAL_HEIGHT}
      style={{ display: 'block' }}
    />
  );
}
