import type { DiversityBin } from '../api/types';
import type { PerCapitaRates } from './rates';
import type { SQSResult } from './sqs';

const SVG_NS = 'http://www.w3.org/2000/svg';
const FONT = 'system-ui, -apple-system, sans-serif';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function makeFilename(taxonLabels: string[], ext: string): string {
  const date = new Date().toISOString().slice(0, 10);
  const names = taxonLabels
    .map((l) => l.toLowerCase().replace(/[^a-z0-9]+/g, '-'))
    .join('-')
    .slice(0, 60);
  return `epoch-${names}-${date}.${ext}`;
}

/**
 * Build a self-contained SVG document from the chart export area.
 * Clones all child SVGs, adds title/legend/attribution as SVG text.
 */
function buildCombinedSVG(chartContainer: HTMLElement): SVGSVGElement | null {
  const svgElements = Array.from(chartContainer.querySelectorAll(':scope > svg, :scope > div > svg'));
  if (svgElements.length === 0) return null;

  const width = chartContainer.offsetWidth;
  const combined = document.createElementNS(SVG_NS, 'svg');
  combined.setAttribute('xmlns', SVG_NS);
  combined.setAttribute('width', String(width));

  // Background
  const bg = document.createElementNS(SVG_NS, 'rect');
  bg.setAttribute('width', String(width));
  bg.setAttribute('fill', '#0a0e17');
  combined.appendChild(bg);

  let yOffset = 12;

  // Title text
  const titleEl = chartContainer.querySelector('[data-export="title"]');
  if (titleEl) {
    yOffset += 6;
    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', '14');
    text.setAttribute('y', String(yOffset + 14));
    text.setAttribute('fill', '#e5e7eb');
    text.setAttribute('font-size', '15');
    text.setAttribute('font-weight', '500');
    text.setAttribute('font-family', FONT);
    text.textContent = titleEl.textContent ?? '';
    combined.appendChild(text);
    yOffset += 24;
  }

  // Legend items
  const legendItems = chartContainer.querySelectorAll('[data-export="legend-item"]');
  if (legendItems.length > 0) {
    let lx = 14;
    const ly = yOffset + 10;
    legendItems.forEach((item) => {
      const dot = item.querySelector('[data-export="legend-dot"]') as HTMLElement | null;
      const labelEl = item.querySelector('[data-export="legend-label"]');
      const color = dot?.style?.backgroundColor ?? '#60a5fa';
      const label = labelEl?.textContent ?? '';

      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', String(lx + 5));
      circle.setAttribute('cy', String(ly));
      circle.setAttribute('r', '5');
      circle.setAttribute('fill', color);
      combined.appendChild(circle);

      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('x', String(lx + 14));
      text.setAttribute('y', String(ly + 4));
      text.setAttribute('fill', '#d1d5db');
      text.setAttribute('font-size', '13');
      text.setAttribute('font-family', FONT);
      text.textContent = label;
      combined.appendChild(text);

      lx += 14 + label.length * 7.5 + 16;
    });
    yOffset += 24;
  }

  // Clone each SVG
  for (const svg of svgElements) {
    const svgRect = svg.getBoundingClientRect();
    // Skip SVGs that aren't visible (zero height)
    if (svgRect.height < 1) continue;

    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('transform', `translate(0, ${yOffset})`);

    for (const child of Array.from(svg.childNodes)) {
      g.appendChild(child.cloneNode(true));
    }

    combined.appendChild(g);
    yOffset += svgRect.height;
  }

  // Attribution
  yOffset += 12;
  const attr = document.createElementNS(SVG_NS, 'text');
  attr.setAttribute('x', String(width / 2));
  attr.setAttribute('y', String(yOffset + 12));
  attr.setAttribute('text-anchor', 'middle');
  attr.setAttribute('fill', '#6b7280');
  attr.setAttribute('font-size', '11');
  attr.setAttribute('font-family', FONT);
  attr.textContent = `Data: Paleobiology Database (paleobiodb.org) \u00b7 EPOCH \u00b7 ${new Date().toLocaleDateString()}`;
  combined.appendChild(attr);
  yOffset += 28;

  // Finalize height
  combined.setAttribute('height', String(yOffset));
  combined.setAttribute('viewBox', `0 0 ${width} ${yOffset}`);
  bg.setAttribute('height', String(yOffset));

  // Ensure all text elements have font-family set
  combined.querySelectorAll('text').forEach((el) => {
    if (!el.getAttribute('font-family')) {
      el.setAttribute('font-family', FONT);
    }
  });

  return combined;
}

export async function exportAsSVG(
  chartContainer: HTMLElement,
  taxonLabels: string[],
): Promise<void> {
  const combined = buildCombinedSVG(chartContainer);
  if (!combined) return;

  const serializer = new XMLSerializer();
  const svgString = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(combined);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, makeFilename(taxonLabels, 'svg'));
}

// --- CSV Export ---

interface CSVDiversityDataset {
  label: string;
  data: DiversityBin[];
}

interface CSVRateDataset {
  label: string;
  rates: PerCapitaRates[];
}

function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function csvRow(values: (string | number | null)[]): string {
  return values.map((v) => v === null ? '' : escapeCSV(String(v))).join(',');
}

export function diversityToCSV(
  datasets: CSVDiversityDataset[],
  options: {
    includeRangeThrough?: boolean;
    includeOrigExt?: boolean;
    sqsData?: SQSResult[] | null;
    sqsQuorum?: number;
  } = {},
): string {
  const multiTaxon = datasets.length > 1;
  const { includeRangeThrough = true, includeOrigExt = true, sqsData, sqsQuorum } = options;

  // Build header
  const header: string[] = [];
  if (multiTaxon) header.push('taxon');
  header.push('interval', 'early_age_ma', 'late_age_ma', 'mid_age_ma', 'sampled_in_bin');
  if (includeRangeThrough) header.push('range_through');
  if (includeOrigExt) header.push('originations', 'extinctions', 'singletons');

  // SQS column only for single-taxon with SQS data
  const hasSQS = !multiTaxon && sqsData && sqsData.length > 0;
  if (hasSQS) {
    header.push(`sqs_diversity_q${(sqsQuorum ?? 0.5).toFixed(1)}`);
  }

  const sqsMap = new Map<string, number | null>();
  if (hasSQS && sqsData) {
    for (const s of sqsData) {
      sqsMap.set(s.intervalName, s.sqsDiversity);
    }
  }

  const rows: string[] = [csvRow(header)];

  for (const ds of datasets) {
    const sorted = [...ds.data].sort((a, b) => b.early_age - a.early_age);
    for (const bin of sorted) {
      const row: (string | number | null)[] = [];
      if (multiTaxon) row.push(ds.label);
      row.push(bin.interval_name, bin.early_age, bin.late_age, bin.mid_age, bin.sampled_in_bin);
      if (includeRangeThrough) row.push(bin.range_through);
      if (includeOrigExt) row.push(bin.originations, bin.extinctions, bin.singletons);
      if (hasSQS) row.push(sqsMap.get(bin.interval_name) ?? null);
      rows.push(csvRow(row));
    }
  }

  return rows.join('\n');
}

export function ratesToCSV(datasets: CSVRateDataset[], rateMethod: 'simple' | 'percapita'): string {
  const multiTaxon = datasets.length > 1;

  const header: string[] = [];
  if (multiTaxon) header.push('taxon');
  header.push('interval', 'early_age_ma', 'late_age_ma', 'mid_age_ma', 'duration_myr');

  if (rateMethod === 'percapita') {
    header.push('per_capita_orig_rate', 'per_capita_ext_rate', 'turnover_rate');
  } else {
    header.push('simple_orig_rate', 'simple_ext_rate');
  }
  header.push('nbt', 'nFt', 'nbL', 'nFL');

  const rows: string[] = [csvRow(header)];

  for (const ds of datasets) {
    const sorted = [...ds.rates].sort((a, b) => b.midAge - a.midAge);
    for (const r of sorted) {
      const row: (string | number | null)[] = [];
      if (multiTaxon) row.push(ds.label);
      row.push(r.intervalName, r.earlyAge, r.lateAge, r.midAge, r.duration);
      if (rateMethod === 'percapita') {
        row.push(
          r.perCapitaOrigRate !== null ? +r.perCapitaOrigRate.toFixed(6) : null,
          r.perCapitaExtRate !== null ? +r.perCapitaExtRate.toFixed(6) : null,
          r.turnoverRate !== null ? +r.turnoverRate.toFixed(6) : null,
        );
      } else {
        row.push(+r.simpleOrigRate.toFixed(6), +r.simpleExtRate.toFixed(6));
      }
      row.push(r.nbt, r.nFt, r.nbL, r.nFL);
      rows.push(csvRow(row));
    }
  }

  return rows.join('\n');
}

export function downloadCSV(csv: string, taxonLabels: string[], suffix: string = 'diversity'): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  downloadBlob(blob, makeFilename(taxonLabels, `${suffix}.csv`));
}

// --- Citation Generator ---

export function generateCitation(
  taxonLabels: string[],
  format: 'text' | 'bibtex' = 'text',
): string {
  const date = new Date();
  const dateStr = date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const isoDate = date.toISOString().slice(0, 10);
  const taxa = taxonLabels.join(', ');

  if (format === 'bibtex') {
    const key = `pbdb_${taxonLabels[0]?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? 'data'}_${date.getFullYear()}`;
    return `@misc{${key},
  title = {Paleobiology Database: ${taxa} diversity data},
  author = {{Paleobiology Database Contributors}},
  year = {${date.getFullYear()}},
  url = {https://paleobiodb.org/},
  note = {Accessed via EPOCH on ${isoDate}. Data generated using the PBDB diversity API.}
}`;
  }

  return `Paleobiology Database Contributors. ${taxa} diversity data. Paleobiology Database, https://paleobiodb.org/. Accessed ${dateStr} via EPOCH.`;
}

export async function exportAsPNG(
  chartContainer: HTMLElement,
  taxonLabels: string[],
  scale = 2,
): Promise<void> {
  const combined = buildCombinedSVG(chartContainer);
  if (!combined) return;

  const width = parseInt(combined.getAttribute('width') ?? '0');
  const height = parseInt(combined.getAttribute('height') ?? '0');

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(combined);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  return new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) { URL.revokeObjectURL(url); resolve(); return; }

      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);

      canvas.toBlob((pngBlob) => {
        if (pngBlob) downloadBlob(pngBlob, makeFilename(taxonLabels, 'png'));
        resolve();
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      console.warn('[EPOCH] PNG export failed — could not render SVG to canvas');
      resolve();
    };
    img.src = url;
  });
}
