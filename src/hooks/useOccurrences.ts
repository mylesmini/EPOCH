import { useEffect, useRef, useState } from 'react';
import { fetchOccurrences, fetchCollections } from '../api/pbdb';
import type { Occurrence, Collection, DiversityBin } from '../api/types';

export interface OccurrenceData {
  occurrences: Occurrence[];
  collections: Collection[];
  isLoading: boolean;
  error: string | null;
  totalOccurrencesFound: number;
  totalCollectionsFound: number;
}

export function useOccurrences(
  bin: DiversityBin | null,
  baseName: string,
  envFilter: 'all' | 'marine' | 'terr',
  enabled: boolean,
): OccurrenceData {
  const [occurrences, setOccurrences] = useState<Occurrence[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalOccurrencesFound, setTotalOccurrencesFound] = useState(0);
  const [totalCollectionsFound, setTotalCollectionsFound] = useState(0);
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!enabled || !bin) {
      setOccurrences([]);
      setCollections([]);
      setIsLoading(false);
      setError(null);
      setTotalOccurrencesFound(0);
      setTotalCollectionsFound(0);
      return;
    }

    cancelledRef.current = false;
    setIsLoading(true);
    setError(null);

    const envtype = envFilter === 'all' ? undefined : envFilter;
    const interval = bin.interval_name;

    Promise.all([
      fetchOccurrences({ baseName, interval, envtype }),
      fetchCollections({ baseName, interval, envtype }),
    ])
      .then(([occResult, collResult]) => {
        if (cancelledRef.current) return;
        setOccurrences(occResult.occurrences);
        setCollections(collResult.collections);
        setTotalOccurrencesFound(occResult.totalFound);
        setTotalCollectionsFound(collResult.totalFound);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelledRef.current) return;
        const message = err instanceof Error ? err.message : 'Failed to load occurrence data';
        console.warn('[EPOCH] Occurrence fetch failed', err);
        setError(message);
        setIsLoading(false);
      });

    return () => {
      cancelledRef.current = true;
    };
  }, [bin?.interval_name, baseName, envFilter, enabled]);

  return { occurrences, collections, isLoading, error, totalOccurrencesFound, totalCollectionsFound };
}
