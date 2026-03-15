import type {
  DiversityBin, GeologicInterval, TaxonResult, Occurrence, Collection,
  PBDBDiversityRecord, PBDBQuickDivRecord, PBDBIntervalRecord, PBDBTaxonRecord,
  PBDBOccurrenceRecord, PBDBCollectionRecord,
} from '../api/types';

export function transformDiversityResponse(records: PBDBDiversityRecord[]): DiversityBin[] {
  return sortByAge(
    records.map((r) => ({
      interval_name: r.interval_name,
      early_age: r.early_age,
      late_age: r.late_age,
      mid_age: (r.early_age + r.late_age) / 2,
      sampled_in_bin: r.sampled_in_bin,
      range_through: r.sampled_in_bin + (r.implied ?? 0),
      originations: r.n_orig ?? 0,
      extinctions: r.n_ext ?? 0,
      singletons: r.n_single ?? 0,
    }))
  );
}

export function transformQuickDivResponse(records: PBDBQuickDivRecord[]): DiversityBin[] {
  return sortByAge(
    records.map((r) => ({
      interval_name: r.interval_name,
      early_age: r.early_age,
      late_age: r.late_age,
      mid_age: (r.early_age + r.late_age) / 2,
      sampled_in_bin: r.sampled_in_bin,
      range_through: r.sampled_in_bin,
      originations: 0,
      extinctions: 0,
      singletons: 0,
    }))
  );
}

export function transformIntervalResponse(records: PBDBIntervalRecord[]): GeologicInterval[] {
  return records
    .map((r) => ({
      name: r.interval_name,
      abbrev: r.abbrev ?? '',
      early_age: r.early_age,
      late_age: r.late_age,
      color: r.color ?? '#888888',
      level: r.level,
      parent: String(r.parent_no ?? ''),
    }))
    .sort((a, b) => b.early_age - a.early_age);
}

export function transformTaxonResponse(records: PBDBTaxonRecord[]): TaxonResult[] {
  return records.map((r) => ({
    name: r.nam,
    rank: r.rnk ?? '',
    occurrences: r.noc ?? 0,
    firstAppearance: r.fea ?? 0,
    lastAppearance: r.lea ?? 0,
    id: r.oid,
  }));
}

export function sortByAge(bins: DiversityBin[]): DiversityBin[] {
  return [...bins].sort((a, b) => b.early_age - a.early_age);
}

// --- Rate computation ---

export interface RateBin {
  interval_name: string;
  mid_age: number;
  early_age: number;
  late_age: number;
  origination_rate: number;   // originations / range_through
  extinction_rate: number;    // extinctions / range_through
}

/**
 * Compute simplified per-capita origination and extinction rates.
 *
 * This is an approximation of per-capita rates (Foote 2000, Paleobiology 26(4)).
 * True per-capita rates use boundary-crosser methodology, which requires knowing
 * which specific taxa cross interval boundaries — data the PBDB diversity endpoint
 * doesn't provide at this granularity. This ratio (originations or extinctions
 * divided by range-through diversity) is the standard approximation for this
 * kind of visualization.
 */
export function computeRates(bins: DiversityBin[]): RateBin[] {
  return bins
    .filter((bin) => bin.range_through > 0)
    .map((bin) => ({
      interval_name: bin.interval_name,
      mid_age: bin.mid_age,
      early_age: bin.early_age,
      late_age: bin.late_age,
      origination_rate: bin.originations / bin.range_through,
      extinction_rate: bin.extinctions / bin.range_through,
    }));
}

// --- Extinction selectivity ---

export interface SelectivityResult {
  label: string;
  color: string;
  present: true;
  diversityBefore: number;
  diversityAfter: number;
  percentLoss: number;
  extinctionRate: number;
}

export interface SelectivityAbsent {
  label: string;
  color: string;
  present: false;
}

export type SelectivityEntry = SelectivityResult | SelectivityAbsent;

// --- Occurrence/Collection transforms ---

export function transformOccurrenceResponse(records: PBDBOccurrenceRecord[]): Occurrence[] {
  return records.map((r) => ({
    id: r.oid,
    taxonName: r.tna ?? '',
    rank: r.rnk ?? 0,
    identifiedName: r.idn ?? '',
    earlyInterval: r.oei ?? '',
    lateInterval: r.oli ?? '',
    earlyAge: r.eag ?? 0,
    lateAge: r.lag ?? 0,
    lng: r.lng ?? 0,
    lat: r.lat ?? 0,
    paleoLng: r.pln ?? r.lng ?? 0,
    paleoLat: r.pla ?? r.lat ?? 0,
    collectionId: r.cid ?? 0,
    country: r.cc2 ?? '',
    phylum: r.phl ?? '',
    taxonClass: r.cll ?? '',
    order: r.odl ?? '',
    family: r.fml ?? '',
    formation: r.sfm ?? '',
    lithology: r.lth ?? '',
    environment: r.jev ?? '',
  }));
}

export function transformCollectionResponse(records: PBDBCollectionRecord[]): Collection[] {
  return records.map((r) => ({
    id: r.oid,
    name: r.nam ?? '',
    earlyInterval: r.oei ?? '',
    lateInterval: r.oli ?? '',
    earlyAge: r.eag ?? 0,
    lateAge: r.lag ?? 0,
    lng: r.lng ?? 0,
    lat: r.lat ?? 0,
    paleoLng: r.pln ?? r.lng ?? 0,
    paleoLat: r.pla ?? r.lat ?? 0,
    occurrenceCount: r.noc ?? 0,
    country: r.cc2 ?? '',
    formation: r.sfm ?? '',
    environment: r.env ?? '',
  }));
}

export function computeSelectivity(
  datasets: Array<{ data: DiversityBin[]; label: string; color: string }>,
  extinctionAge: number,
  showRangeThrough: boolean,
): SelectivityEntry[] {
  return datasets.map(({ data, label, color }) => {
    const sorted = [...data].sort((a, b) => b.early_age - a.early_age);
    const absent: SelectivityAbsent = { label, color, present: false };

    if (sorted.length < 2) return absent;

    // Check if the taxon existed at this time
    const oldestAge = sorted[0].early_age;
    const youngestAge = sorted[sorted.length - 1].late_age;
    if (extinctionAge > oldestAge || extinctionAge < youngestAge) return absent;

    // Find the bin containing the extinction age
    let extIdx = sorted.findIndex(
      (bin) => bin.early_age >= extinctionAge && bin.late_age <= extinctionAge,
    );

    // Fallback: closest bin by mid_age
    if (extIdx === -1) {
      let minDist = Infinity;
      for (let i = 0; i < sorted.length; i++) {
        const dist = Math.abs(sorted[i].mid_age - extinctionAge);
        if (dist < minDist) {
          minDist = dist;
          extIdx = i;
        }
      }
    }

    // Need a "before" and "after" bin
    if (extIdx === -1 || extIdx >= sorted.length - 1) return absent;

    const beforeBin = sorted[extIdx];
    const afterBin = sorted[extIdx + 1];

    const getValue = (bin: DiversityBin) =>
      showRangeThrough ? bin.range_through : bin.sampled_in_bin;

    const before = getValue(beforeBin);
    const after = getValue(afterBin);

    if (before === 0) return absent;

    return {
      label,
      color,
      present: true,
      diversityBefore: before,
      diversityAfter: after,
      percentLoss: ((before - after) / before) * 100,
      extinctionRate:
        beforeBin.range_through > 0
          ? beforeBin.extinctions / beforeBin.range_through
          : 0,
    };
  });
}

// --- Occurrence aggregation ---

function groupAndCount(
  items: string[],
  maxItems: number = 8,
): Array<{ name: string; count: number; percent: number }> {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (!item) continue;
    counts.set(item, (counts.get(item) ?? 0) + 1);
  }
  const total = items.filter(Boolean).length;
  if (total === 0) return [];

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  if (sorted.length <= maxItems) {
    return sorted.map(([name, count]) => ({
      name,
      count,
      percent: (count / total) * 100,
    }));
  }

  const top = sorted.slice(0, maxItems - 1);
  const otherCount = sorted.slice(maxItems - 1).reduce((sum, [, c]) => sum + c, 0);
  return [
    ...top.map(([name, count]) => ({ name, count, percent: (count / total) * 100 })),
    { name: 'Other', count: otherCount, percent: (otherCount / total) * 100 },
  ];
}

export interface AggregateItem {
  name: string;
  count: number;
  percent: number;
}

export function aggregateByLithology(occurrences: Occurrence[]): AggregateItem[] {
  return groupAndCount(occurrences.map((o) => o.lithology));
}

export function aggregateByEnvironment(occurrences: Occurrence[]): AggregateItem[] {
  return groupAndCount(occurrences.map((o) => o.environment));
}

export function aggregateByTaxonomy(occurrences: Occurrence[]): AggregateItem[] {
  // Use the most specific available: class > order > phylum
  return groupAndCount(
    occurrences.map((o) => o.taxonClass || o.order || o.phylum),
  );
}

export interface FormationAggregate {
  formation: string;
  count: number;
  topTaxa: Array<{ name: string; count: number }>;
  lithology: string;
  environment: string;
}

export function aggregateByFormation(occurrences: Occurrence[]): FormationAggregate[] {
  const byFormation = new Map<string, Occurrence[]>();
  for (const occ of occurrences) {
    if (!occ.formation) continue;
    const list = byFormation.get(occ.formation);
    if (list) list.push(occ);
    else byFormation.set(occ.formation, [occ]);
  }

  return [...byFormation.entries()]
    .map(([formation, occs]) => {
      // Top taxa
      const taxaCounts = new Map<string, number>();
      for (const o of occs) {
        if (o.taxonName) taxaCounts.set(o.taxonName, (taxaCounts.get(o.taxonName) ?? 0) + 1);
      }
      const topTaxa = [...taxaCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([name, count]) => ({ name, count }));

      // Most common lithology and environment
      const lithology = mostCommon(occs.map((o) => o.lithology));
      const environment = mostCommon(occs.map((o) => o.environment));

      return { formation, count: occs.length, topTaxa, lithology, environment };
    })
    .sort((a, b) => b.count - a.count);
}

function mostCommon(items: string[]): string {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (!item) continue;
    counts.set(item, (counts.get(item) ?? 0) + 1);
  }
  let best = '';
  let bestCount = 0;
  for (const [name, count] of counts) {
    if (count > bestCount) { best = name; bestCount = count; }
  }
  return best;
}
