import { useEffect, useState } from 'react';
import { fetchQuickDiversity, fetchDiversity } from '../api/pbdb';
import type { DiversityBin } from '../api/types';

export interface UseDiversityParams {
  baseName: string;
  count: 'genera' | 'families' | 'orders';
  reso: 'stage' | 'epoch' | 'period';
  envtype?: 'marine' | 'terr';
  _retry?: number;
}

interface UseDiversityResult {
  data: DiversityBin[] | null;
  isLoading: boolean;
  isQuickLoading: boolean;
  error: string | null;
}

export function useDiversity(params: UseDiversityParams): UseDiversityResult {
  const [data, setData] = useState<DiversityBin[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isQuickLoading, setIsQuickLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { baseName, count, reso, envtype, _retry } = params;

  useEffect(() => {
    let cancelled = false;

    setData(null);
    setIsLoading(true);
    setIsQuickLoading(true);
    setError(null);

    const fetchParams = { baseName, count, reso, envtype };

    // Phase 1: quick diversity (fast, sampled-in-bin only)
    fetchQuickDiversity(fetchParams)
      .then((quickData) => {
        if (cancelled) return;
        setData(quickData);
        setIsQuickLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.warn('[EPOCH] Quick diversity failed:', err);
        setIsQuickLoading(false);
      });

    // Phase 2: full diversity (slower, with originations/extinctions/range-through)
    fetchDiversity(fetchParams)
      .then((fullData) => {
        if (cancelled) return;
        setData(fullData);
        setIsLoading(false);
        setIsQuickLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Failed to load diversity data';
        console.error('[EPOCH] Full diversity failed:', err);
        setError(message);
        setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, [baseName, count, reso, envtype, _retry]);

  return { data, isLoading, isQuickLoading, error };
}
