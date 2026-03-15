import { useEffect, useState } from 'react';
import { fetchIntervals } from '../api/pbdb';
import type { GeologicInterval } from '../api/types';

export interface TimescaleData {
  all: GeologicInterval[];
  byLevel: Record<number, GeologicInterval[]>;
}

interface UseTimescaleResult {
  intervals: TimescaleData | null;
  isLoading: boolean;
  error: string | null;
}

export function useTimescale(): UseTimescaleResult {
  const [intervals, setIntervals] = useState<TimescaleData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchIntervals()
      .then((all) => {
        if (cancelled) return;
        const byLevel: Record<number, GeologicInterval[]> = {};
        for (const interval of all) {
          if (!byLevel[interval.level]) byLevel[interval.level] = [];
          byLevel[interval.level].push(interval);
        }
        setIntervals({ all, byLevel });
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Failed to load timescale';
        console.error('[EPOCH] Timescale fetch error:', err);
        setError(message);
        setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, []);

  return { intervals, isLoading, error };
}
