import { useEffect, useRef, useState } from 'react';
import { fetchQuickDiversity, fetchDiversity } from '../api/pbdb';
import type { DiversityBin, TaxonQuery } from '../api/types';

export interface MultiDiversityEntry {
  query: TaxonQuery;
  data: DiversityBin[] | null;
  isLoading: boolean;
  isQuickLoading: boolean;
  error: string | null;
}

interface EntryState {
  data: DiversityBin[] | null;
  isLoading: boolean;
  isQuickLoading: boolean;
  error: string | null;
}

function makeKey(queryId: string, count: string, reso: string, envFilter: string): string {
  return `${queryId}:${count}:${reso}:${envFilter}`;
}

export function useMultiDiversity(
  queries: TaxonQuery[],
  count: 'genera' | 'families' | 'orders',
  reso: 'stage' | 'epoch' | 'period',
  envFilter: 'all' | 'marine' | 'terr',
): MultiDiversityEntry[] {
  const [stateMap, setStateMap] = useState<Record<string, EntryState>>({});
  const cancelledRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    const currentKeys = new Set(queries.map((q) => makeKey(q.id, count, reso, envFilter)));

    // Cancel fetches for removed keys
    for (const key of Object.keys(cancelledRef.current)) {
      if (!currentKeys.has(key)) {
        cancelledRef.current[key] = true;
      }
    }

    // Fetch data for new keys
    for (const query of queries) {
      const key = makeKey(query.id, count, reso, envFilter);

      // Already fetching or have data for this key
      if (cancelledRef.current[key] === false) continue;

      // Mark as active
      cancelledRef.current[key] = false;

      // Set initial loading state
      setStateMap((prev) => ({
        ...prev,
        [key]: { data: null, isLoading: true, isQuickLoading: true, error: null },
      }));

      const envtype = envFilter === 'all' ? undefined : envFilter;
      const fetchParams = { baseName: query.baseName, count, reso, envtype };

      // Phase 1: quick diversity
      fetchQuickDiversity(fetchParams)
        .then((quickData) => {
          if (cancelledRef.current[key]) return;
          setStateMap((prev) => ({
            ...prev,
            [key]: { ...prev[key], data: quickData, isQuickLoading: false },
          }));
        })
        .catch((err: unknown) => {
          if (cancelledRef.current[key]) return;
          console.warn('[EPOCH] Quick diversity failed for', query.baseName, err);
          setStateMap((prev) => ({
            ...prev,
            [key]: { ...prev[key], isQuickLoading: false },
          }));
        });

      // Phase 2: full diversity
      fetchDiversity(fetchParams)
        .then((fullData) => {
          if (cancelledRef.current[key]) return;
          setStateMap((prev) => ({
            ...prev,
            [key]: { data: fullData, isLoading: false, isQuickLoading: false, error: null },
          }));
        })
        .catch((err: unknown) => {
          if (cancelledRef.current[key]) return;
          const message = err instanceof Error ? err.message : 'Failed to load diversity data';
          console.error('[EPOCH] Full diversity failed for', query.baseName, err);
          setStateMap((prev) => ({
            ...prev,
            [key]: { ...prev[key], isLoading: false, error: message },
          }));
        });
    }

    return () => {
      // Cancel all on unmount
      for (const key of Object.keys(cancelledRef.current)) {
        cancelledRef.current[key] = true;
      }
    };
  // Re-run when queries change identity or global params change
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queries.map((q) => q.id).join(','), count, reso, envFilter]);

  // Clean up stale keys from stateMap
  useEffect(() => {
    const currentKeys = new Set(queries.map((q) => makeKey(q.id, count, reso, envFilter)));
    setStateMap((prev) => {
      const next: Record<string, EntryState> = {};
      for (const key of Object.keys(prev)) {
        if (currentKeys.has(key)) next[key] = prev[key];
      }
      // Only update if something was removed
      if (Object.keys(next).length !== Object.keys(prev).length) return next;
      return prev;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queries.map((q) => q.id).join(','), count, reso, envFilter]);

  return queries.map((query) => {
    const key = makeKey(query.id, count, reso, envFilter);
    const state = stateMap[key];
    return {
      query,
      data: state?.data ?? null,
      isLoading: state?.isLoading ?? true,
      isQuickLoading: state?.isQuickLoading ?? true,
      error: state?.error ?? null,
    };
  });
}
