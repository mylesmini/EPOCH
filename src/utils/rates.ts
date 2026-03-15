import type { DiversityBin } from '../api/types';

export interface PerCapitaRates {
  intervalName: string;
  earlyAge: number;
  lateAge: number;
  midAge: number;
  duration: number;                    // interval length in Myr
  // Simple rates (Phase 2 style)
  simpleOrigRate: number;              // n_orig / range_through
  simpleExtRate: number;               // n_ext / range_through
  // Per-capita rates (Foote 2000)
  perCapitaOrigRate: number | null;    // null if undefined (edge cases)
  perCapitaExtRate: number | null;
  // Turnover rate
  turnoverRate: number | null;         // orig rate - ext rate
  // Boundary crosser counts (approximated from PBDB diversity data)
  nbt: number;                         // taxa crossing bottom AND top of interval
  nFt: number;                         // taxa crossing bottom but not top (extinctions)
  nbL: number;                         // taxa crossing top but not bottom (originations)
  nFL: number;                         // singletons (neither boundary crossed)
}

/**
 * Compute per-capita origination and extinction rates (Foote, 2000).
 *
 * Formula (simplified, per-lineage-million-year):
 *   per_capita_orig = -ln(1 - n_orig / range_through) / duration
 *   per_capita_ext  = -ln(1 - n_ext / range_through) / duration
 *
 * Dividing by interval duration (early_age - late_age in Myr) normalizes
 * rates to be independent of interval length, enabling comparison across
 * intervals of different durations.
 *
 * Boundary crosser approximation from PBDB diversity fields:
 *   nFL = singletons
 *   nbL = originations - singletons (first appearances, not singletons)
 *   nFt = extinctions - singletons (last appearances, not singletons)
 *   nbt = range_through - originations - extinctions + singletons
 */
/**
 * Apply a 3-bin moving average to smooth rate curves.
 * Averages each rate with its neighbors. Null values are skipped.
 */
export function smoothRates(rates: PerCapitaRates[], windowSize: number = 3): PerCapitaRates[] {
  if (rates.length < 3) return rates;
  const half = Math.floor(windowSize / 2);

  function avgNullable(values: (number | null)[]): number | null {
    const valid = values.filter((v): v is number => v !== null);
    if (valid.length === 0) return null;
    return valid.reduce((a, b) => a + b, 0) / valid.length;
  }

  return rates.map((r, i) => {
    const start = Math.max(0, i - half);
    const end = Math.min(rates.length - 1, i + half);
    const window = rates.slice(start, end + 1);

    return {
      ...r,
      simpleOrigRate: avgNullable(window.map((w) => w.simpleOrigRate)) ?? r.simpleOrigRate,
      simpleExtRate: avgNullable(window.map((w) => w.simpleExtRate)) ?? r.simpleExtRate,
      perCapitaOrigRate: avgNullable(window.map((w) => w.perCapitaOrigRate)),
      perCapitaExtRate: avgNullable(window.map((w) => w.perCapitaExtRate)),
      turnoverRate: avgNullable(window.map((w) => w.turnoverRate)),
    };
  });
}

export function computePerCapitaRates(bins: DiversityBin[]): PerCapitaRates[] {
  return bins
    .filter((bin) => bin.range_through > 0)
    .map((bin) => {
      const duration = bin.early_age - bin.late_age;
      const rt = bin.range_through;
      const orig = bin.originations;
      const ext = bin.extinctions;
      const singles = bin.singletons;

      // Simple rates
      const simpleOrigRate = orig / rt;
      const simpleExtRate = ext / rt;

      // Boundary crosser approximation
      const nFL = singles;
      const nbL = Math.max(0, orig - singles);
      const nFt = Math.max(0, ext - singles);
      const nbt = Math.max(0, rt - orig - ext + singles);

      // Per-capita rates (Foote 2000)
      let perCapitaOrigRate: number | null = null;
      let perCapitaExtRate: number | null = null;

      if (duration > 0 && rt > 0) {
        const origRatio = orig / rt;
        const extRatio = ext / rt;

        // ln argument must be > 0 (ratio must be < 1)
        if (origRatio < 1) {
          perCapitaOrigRate = -Math.log(1 - origRatio) / duration;
        }
        if (extRatio < 1) {
          perCapitaExtRate = -Math.log(1 - extRatio) / duration;
        }
      }

      // Turnover = origination - extinction (positive = net diversification)
      let turnoverRate: number | null = null;
      if (perCapitaOrigRate !== null && perCapitaExtRate !== null) {
        turnoverRate = perCapitaOrigRate - perCapitaExtRate;
      }

      return {
        intervalName: bin.interval_name,
        earlyAge: bin.early_age,
        lateAge: bin.late_age,
        midAge: bin.mid_age,
        duration,
        simpleOrigRate,
        simpleExtRate,
        perCapitaOrigRate,
        perCapitaExtRate,
        turnoverRate,
        nbt,
        nFt,
        nbL,
        nFL,
      };
    });
}
