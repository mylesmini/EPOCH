/**
 * Shareholder Quorum Subsampling (SQS)
 *
 * Implements the sampling-standardization method from:
 * Alroy, J. (2010). "The Shifting Balance of Diversity Among Major Marine
 * Animal Groups." Science 329(5996): 1191–1194.
 *
 * SQS draws occurrences randomly until a target coverage level (quorum) is
 * reached, then counts the number of unique taxa seen. By standardizing
 * coverage rather than sample size, it corrects for uneven sampling effort
 * across time intervals.
 */

export interface SQSResult {
  intervalName: string;
  earlyAge: number;
  lateAge: number;
  midAge: number;
  rawDiversity: number;
  sqsDiversity: number | null;
  coverage: number;
  occurrenceCount: number;
  iterations: number;
}

export interface SQSParams {
  quorum: number;
  trials: number;
  minOccurrences: number;
}

export const DEFAULT_SQS_PARAMS: SQSParams = {
  quorum: 0.5,
  trials: 100,
  minOccurrences: 25,
};

/** Fisher-Yates shuffle (in-place) */
function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Run SQS on a single bin's occurrence data.
 *
 * Draws occurrences in random order, tracking Good's u coverage
 * (1 - singletons/total_drawn). Stops when coverage >= quorum.
 * Returns the mean number of unique taxa across all trials.
 */
export function sqsSingleBin(
  occurrences: Array<{ genus: string }>,
  quorum: number,
  trials: number,
): { diversity: number | null; coverage: number } {
  if (occurrences.length === 0) {
    return { diversity: null, coverage: 0 };
  }

  // Compute raw coverage of the full sample
  const fullCounts = new Map<string, number>();
  for (const occ of occurrences) {
    fullCounts.set(occ.genus, (fullCounts.get(occ.genus) ?? 0) + 1);
  }
  let fullSingletons = 0;
  for (const c of fullCounts.values()) {
    if (c === 1) fullSingletons++;
  }
  const fullCoverage = 1 - fullSingletons / occurrences.length;

  // If full sample can't reach the quorum, return null
  if (fullCoverage < quorum) {
    return { diversity: null, coverage: fullCoverage };
  }

  const results: number[] = [];
  const indices = Array.from({ length: occurrences.length }, (_, i) => i);

  for (let t = 0; t < trials; t++) {
    shuffle(indices);

    const taxaCounts = new Map<string, number>();
    let totalDrawn = 0;
    let singletons = 0;
    let reachedQuorum = false;

    for (const idx of indices) {
      const genus = occurrences[idx].genus;
      const prev = taxaCounts.get(genus) ?? 0;
      taxaCounts.set(genus, prev + 1);
      totalDrawn++;

      // Update singleton count
      if (prev === 0) {
        // New taxon — it's a singleton
        singletons++;
      } else if (prev === 1) {
        // Was a singleton, now has 2 — no longer singleton
        singletons--;
      }

      // Need at least 2 drawn to compute meaningful coverage
      if (totalDrawn < 2) continue;

      const coverage = 1 - singletons / totalDrawn;
      if (coverage >= quorum) {
        results.push(taxaCounts.size);
        reachedQuorum = true;
        break;
      }
    }

    // If we exhausted all occurrences without reaching quorum in this trial
    if (!reachedQuorum) {
      // Still count it if we're close (within 95% of quorum)
      const finalCov = 1 - singletons / totalDrawn;
      if (finalCov >= quorum * 0.95) {
        results.push(taxaCounts.size);
      }
    }
  }

  // If >50% of trials failed, mark as insufficient
  if (results.length < trials * 0.5) {
    return { diversity: null, coverage: fullCoverage };
  }

  const mean = results.reduce((sum, v) => sum + v, 0) / results.length;
  return { diversity: Math.round(mean * 10) / 10, coverage: fullCoverage };
}

export interface SQSBinInput {
  intervalName: string;
  earlyAge: number;
  lateAge: number;
  occurrences: Array<{ genus: string }>;
}

/**
 * Run SQS across all bins.
 *
 * @param bins - Array of bins with their occurrence data
 * @param params - SQS parameters
 * @param onProgress - Optional callback for progress (0-1)
 */
export function computeSQS(
  bins: SQSBinInput[],
  params: SQSParams,
  onProgress?: (progress: number) => void,
): SQSResult[] {
  const results: SQSResult[] = [];

  for (let i = 0; i < bins.length; i++) {
    const bin = bins[i];
    const midAge = (bin.earlyAge + bin.lateAge) / 2;

    // Count unique genera for raw diversity
    const uniqueGenera = new Set(bin.occurrences.map((o) => o.genus));

    if (bin.occurrences.length < params.minOccurrences) {
      results.push({
        intervalName: bin.intervalName,
        earlyAge: bin.earlyAge,
        lateAge: bin.lateAge,
        midAge,
        rawDiversity: uniqueGenera.size,
        sqsDiversity: null,
        coverage: 0,
        occurrenceCount: bin.occurrences.length,
        iterations: 0,
      });
    } else {
      const { diversity, coverage } = sqsSingleBin(
        bin.occurrences,
        params.quorum,
        params.trials,
      );

      results.push({
        intervalName: bin.intervalName,
        earlyAge: bin.earlyAge,
        lateAge: bin.lateAge,
        midAge,
        rawDiversity: uniqueGenera.size,
        sqsDiversity: diversity,
        coverage,
        occurrenceCount: bin.occurrences.length,
        iterations: params.trials,
      });
    }

    if (onProgress) {
      onProgress((i + 1) / bins.length);
    }
  }

  return results.sort((a, b) => b.earlyAge - a.earlyAge);
}
