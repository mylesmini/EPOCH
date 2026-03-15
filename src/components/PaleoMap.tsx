import { useCallback, useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import * as topojson from 'topojson-client';
import type { Topology } from 'topojson-specification';
import type { Collection, Occurrence } from '../api/types';

interface PaleoMapProps {
  collections: Collection[] | null;
  occurrences: Occurrence[] | null;
  intervalName: string;
  midAge: number;
  isLoading: boolean;
  taxonColor: string;
  width: number;
  height: number;
}

interface MapTooltip {
  x: number;
  y: number;
  collection: Collection;
  topGenera: string[];
}

// Circle radius scaled by sqrt(occurrence count)
function dotRadius(occCount: number): number {
  return Math.max(3, Math.min(12, 2 + Math.sqrt(occCount) * 1.5));
}

let worldDataCache: GeoJSON.FeatureCollection | null = null;

async function loadWorldData(): Promise<GeoJSON.FeatureCollection> {
  if (worldDataCache) return worldDataCache;
  const resp = await fetch('/world-110m.json');
  const topo = (await resp.json()) as Topology;
  const objKey = Object.keys(topo.objects)[0];
  worldDataCache = topojson.feature(topo, topo.objects[objKey]) as unknown as GeoJSON.FeatureCollection;
  return worldDataCache;
}

export function PaleoMap({
  collections,
  occurrences,
  intervalName,
  midAge: _midAge,
  isLoading,
  taxonColor,
  width,
  height,
}: PaleoMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const projectionRef = useRef<d3.GeoProjection | null>(null);
  const [worldGeo, setWorldGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [worldError, setWorldError] = useState(false);
  const [tooltip, setTooltip] = useState<MapTooltip | null>(null);

  // Load world data once
  useEffect(() => {
    loadWorldData()
      .then(setWorldGeo)
      .catch(() => setWorldError(true));
  }, []);

  // Build occurrence-by-collection lookup
  const occByCollection = useRef(new Map<number, Occurrence[]>());
  useEffect(() => {
    const map = new Map<number, Occurrence[]>();
    if (occurrences) {
      for (const occ of occurrences) {
        const list = map.get(occ.collectionId);
        if (list) list.push(occ);
        else map.set(occ.collectionId, [occ]);
      }
    }
    occByCollection.current = map;
  }, [occurrences]);

  // Render base map (landmasses + graticule)
  useEffect(() => {
    if (!svgRef.current || !worldGeo || width <= 0 || height <= 0) return;

    const svg = d3.select(svgRef.current);
    const projection = d3.geoNaturalEarth1()
      .fitSize([width, height], { type: 'Sphere' })
      .precision(0.1);
    projectionRef.current = projection;

    const path = d3.geoPath(projection);
    const graticule = d3.geoGraticule().step([30, 30]);

    // Initialize structure once
    let baseG = svg.select<SVGGElement>('.base-map');
    if (baseG.empty()) {
      baseG = svg.append('g').attr('class', 'base-map');
      baseG.append('path').attr('class', 'sphere');
      baseG.append('path').attr('class', 'graticule');
      baseG.append('g').attr('class', 'land-g');
    }

    // Sphere background
    baseG.select('.sphere')
      .attr('d', path({ type: 'Sphere' }) ?? '')
      .attr('fill', '#0d1520')
      .attr('stroke', '#1f2937')
      .attr('stroke-width', 0.5);

    // Graticule
    baseG.select('.graticule')
      .attr('d', path(graticule()) ?? '')
      .attr('fill', 'none')
      .attr('stroke', '#ffffff')
      .attr('stroke-opacity', 0.03)
      .attr('stroke-width', 0.5);

    // Land masses
    const landG = baseG.select<SVGGElement>('.land-g');
    landG.selectAll<SVGPathElement, GeoJSON.Feature>('path')
      .data(worldGeo.features)
      .join('path')
      .attr('d', (d) => path(d) ?? '')
      .attr('fill', '#1a2332')
      .attr('stroke', '#2a3a4f')
      .attr('stroke-width', 0.5);

    // Ensure occurrence layer exists
    if (svg.select('.occurrences').empty()) {
      svg.append('g').attr('class', 'occurrences');
    }
  }, [worldGeo, width, height]);

  // Render occurrence dots (separate from base map)
  useEffect(() => {
    if (!svgRef.current || !projectionRef.current) return;

    const svg = d3.select(svgRef.current);
    let occsG = svg.select<SVGGElement>('.occurrences');
    if (occsG.empty()) {
      occsG = svg.append('g').attr('class', 'occurrences');
    }

    const projection = projectionRef.current;
    const validCollections = (collections ?? []).filter((c) => {
      const coords = projection([c.paleoLng, c.paleoLat]);
      return coords !== null;
    });

    const circles = occsG.selectAll<SVGCircleElement, Collection>('circle')
      .data(validCollections, (d) => String(d.id));

    circles.exit()
      .transition().duration(200)
      .attr('r', 0)
      .remove();

    circles.enter()
      .append('circle')
      .attr('cx', (d) => projection([d.paleoLng, d.paleoLat])![0])
      .attr('cy', (d) => projection([d.paleoLng, d.paleoLat])![1])
      .attr('r', 0)
      .attr('fill', taxonColor)
      .attr('fill-opacity', 0.6)
      .attr('stroke', taxonColor)
      .attr('stroke-width', 1)
      .attr('cursor', 'pointer')
      .transition().duration(400)
      .attr('r', (d) => dotRadius(d.occurrenceCount));

    circles
      .transition().duration(300)
      .attr('cx', (d) => projection([d.paleoLng, d.paleoLat])![0])
      .attr('cy', (d) => projection([d.paleoLng, d.paleoLat])![1])
      .attr('r', (d) => dotRadius(d.occurrenceCount))
      .attr('fill', taxonColor)
      .attr('stroke', taxonColor);

  }, [collections, taxonColor, width, height]);

  // Mouse handlers for tooltips
  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const projection = projectionRef.current;
    if (!svg || !projection || !collections || collections.length === 0) return;

    const rect = svg.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Find nearest collection dot
    let closest: Collection | null = null;
    let closestDist = Infinity;
    for (const c of collections) {
      const coords = projection([c.paleoLng, c.paleoLat]);
      if (!coords) continue;
      const dist = Math.hypot(coords[0] - mouseX, coords[1] - mouseY);
      const r = dotRadius(c.occurrenceCount);
      if (dist < r + 4 && dist < closestDist) {
        closestDist = dist;
        closest = c;
      }
    }

    if (!closest) {
      setTooltip(null);
      return;
    }

    // Get top genera for this collection
    const colOccs = occByCollection.current.get(closest.id) ?? [];
    const genusCounts = new Map<string, number>();
    for (const occ of colOccs) {
      genusCounts.set(occ.taxonName, (genusCounts.get(occ.taxonName) ?? 0) + 1);
    }
    const topGenera = [...genusCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name);

    setTooltip({
      x: mouseX,
      y: mouseY,
      collection: closest,
      topGenera,
    });
  }, [collections]);

  const handleMouseLeave = useCallback(() => setTooltip(null), []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (svgRef.current) {
        d3.select(svgRef.current).selectAll('*').remove();
      }
    };
  }, []);

  const hasData = collections && collections.length > 0;
  const showEmpty = !isLoading && collections && collections.length === 0;

  return (
    <div style={{ position: 'relative' }}>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        style={{ display: 'block' }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      />

      {/* Loading overlay */}
      {isLoading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(10, 14, 23, 0.6)',
        }}>
          <span style={{
            color: '#6b7280',
            fontSize: 12,
            animation: 'pulse-opacity 1.5s ease-in-out infinite',
          }}>
            Loading fossil localities...
          </span>
        </div>
      )}

      {/* Empty state */}
      {showEmpty && (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}>
          <span style={{ color: '#4b5563', fontSize: 12, textAlign: 'center', padding: '0 20px' }}>
            No fossil localities found for the {intervalName}
          </span>
        </div>
      )}

      {/* World data error */}
      {worldError && (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <span style={{ color: '#ef4444', fontSize: 12 }}>
            Failed to load base map
          </span>
        </div>
      )}

      {/* Legend */}
      {hasData && (
        <div style={{
          position: 'absolute',
          bottom: 24,
          left: 8,
          background: 'rgba(17, 24, 39, 0.85)',
          borderRadius: 6,
          padding: '6px 10px',
          fontSize: 10,
          color: '#6b7280',
          pointerEvents: 'none',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <LegendDot color={taxonColor} r={dotRadius(1)} label="1" />
            <LegendDot color={taxonColor} r={dotRadius(10)} label="10" />
            <LegendDot color={taxonColor} r={dotRadius(50)} label="50+" />
            <span style={{ marginLeft: 2 }}>occ.</span>
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div style={{
        position: 'absolute',
        bottom: 4,
        right: 8,
        fontSize: 9,
        color: '#374151',
        pointerEvents: 'none',
      }}>
        Modern coastlines shown. Coordinates plate-reconstructed by PBDB.
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div style={{
          position: 'absolute',
          left: tooltip.x,
          top: tooltip.y,
          transform: 'translate(-50%, -100%) translateY(-12px)',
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
          maxWidth: 250,
        }}>
          {tooltip.collection.formation && (
            <div style={{ fontWeight: 600, marginBottom: 2 }}>
              {tooltip.collection.formation}
            </div>
          )}
          {tooltip.collection.environment && (
            <div style={{ color: '#9ca3af', marginBottom: 2 }}>
              {tooltip.collection.environment}
            </div>
          )}
          <div style={{ marginBottom: tooltip.topGenera.length > 0 ? 3 : 0 }}>
            {tooltip.collection.occurrenceCount} occurrence{tooltip.collection.occurrenceCount !== 1 ? 's' : ''}
          </div>
          {tooltip.topGenera.length > 0 && (
            <div style={{ borderTop: '1px solid #374151', paddingTop: 3 }}>
              {tooltip.topGenera.map((name) => (
                <div key={name} style={{ color: '#9ca3af', fontStyle: 'italic' }}>{name}</div>
              ))}
            </div>
          )}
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

      <style>{`
        @keyframes pulse-opacity {
          0%, 100% { opacity: 0.5; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}

function LegendDot({ color, r, label }: { color: string; r: number; label: string }) {
  const size = r * 2;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
      <svg width={size} height={size}>
        <circle
          cx={r}
          cy={r}
          r={r}
          fill={color}
          fillOpacity={0.6}
          stroke={color}
          strokeWidth={1}
        />
      </svg>
      <span>{label}</span>
    </div>
  );
}
