import { useEffect, useState, useRef } from 'react';
import { searchTaxa } from '../api/pbdb';
import type { TaxonResult } from '../api/types';

interface UseTaxonSearchResult {
  results: TaxonResult[];
  isSearching: boolean;
}

export function useTaxonSearch(query: string): UseTaxonSearchResult {
  const [results, setResults] = useState<TaxonResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    clearTimeout(timerRef.current);

    if (query.length < 3) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);

    timerRef.current = setTimeout(() => {
      let cancelled = false;

      searchTaxa(query.endsWith('%') ? query : query + '%', 15)
        .then((data) => {
          if (!cancelled) {
            setResults(data);
            setIsSearching(false);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            console.warn('[EPOCH] Taxon search failed:', err);
            setResults([]);
            setIsSearching(false);
          }
        });

      return () => { cancelled = true; };
    }, 300);

    return () => clearTimeout(timerRef.current);
  }, [query]);

  return { results, isSearching };
}
