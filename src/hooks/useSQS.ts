import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAllOccurrences } from '../api/pbdb';
import type { LightOccurrence } from '../api/types';
import type { SQSResult, SQSParams, SQSBinInput } from '../utils/sqs';
import { DEFAULT_SQS_PARAMS } from '../utils/sqs';
import type { SQSWorkerRequest, SQSWorkerResponse } from '../workers/sqs.worker';

export interface UseSQSResult {
  sqsData: SQSResult[] | null;
  isComputing: boolean;
  progress: number;
  error: string | null;
  params: SQSParams;
}

/**
 * Bin light occurrences by their interval name, matching a given resolution.
 * Groups occurrences into bins by their early interval.
 */
function binOccurrences(
  occurrences: LightOccurrence[],
): SQSBinInput[] {
  const byInterval = new Map<string, { earlyAge: number; lateAge: number; occs: Array<{ genus: string }> }>();

  for (const occ of occurrences) {
    if (!occ.genus || !occ.interval) continue;
    const existing = byInterval.get(occ.interval);
    if (existing) {
      existing.occs.push({ genus: occ.genus });
    } else {
      byInterval.set(occ.interval, {
        earlyAge: occ.earlyAge,
        lateAge: occ.lateAge,
        occs: [{ genus: occ.genus }],
      });
    }
  }

  return [...byInterval.entries()].map(([intervalName, data]) => ({
    intervalName,
    earlyAge: data.earlyAge,
    lateAge: data.lateAge,
    occurrences: data.occs,
  }));
}

export function useSQS(
  baseName: string | null,
  envtype?: 'marine' | 'terr',
  quorum: number = 0.5,
): UseSQSResult {
  const [sqsData, setSqsData] = useState<SQSResult[] | null>(null);
  const [isComputing, setIsComputing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [params, setParams] = useState<SQSParams>({ ...DEFAULT_SQS_PARAMS, quorum });

  // Cache fetched occurrences so quorum changes don't re-fetch
  const cachedOccRef = useRef<{ key: string; data: LightOccurrence[] } | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const cancelledRef = useRef(false);

  // Update params when quorum changes
  useEffect(() => {
    setParams((prev) => ({ ...prev, quorum }));
  }, [quorum]);

  const runSQS = useCallback(async (occurrences: LightOccurrence[], sqsParams: SQSParams) => {
    setIsComputing(true);
    setProgress(0);
    setError(null);

    // Bin the occurrences
    const bins = binOccurrences(occurrences);

    if (bins.length === 0) {
      setSqsData([]);
      setIsComputing(false);
      return;
    }

    // Terminate any existing worker
    if (workerRef.current) {
      workerRef.current.terminate();
    }

    // Create web worker
    const worker = new Worker(
      new URL('../workers/sqs.worker.ts', import.meta.url),
      { type: 'module' },
    );
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<SQSWorkerResponse>) => {
      if (cancelledRef.current) return;

      if (event.data.type === 'progress') {
        setProgress(event.data.progress ?? 0);
      } else if (event.data.type === 'result') {
        setSqsData(event.data.results ?? null);
        setIsComputing(false);
        setProgress(100);
        worker.terminate();
        workerRef.current = null;
      }
    };

    worker.onerror = (err) => {
      if (cancelledRef.current) return;
      console.warn('[EPOCH] SQS worker error', err);
      setError('SQS computation failed');
      setIsComputing(false);
      worker.terminate();
      workerRef.current = null;
    };

    const request: SQSWorkerRequest = { bins, params: sqsParams };
    worker.postMessage(request);
  }, []);

  // Fetch and compute when baseName changes or SQS is first enabled
  useEffect(() => {
    if (!baseName) {
      setSqsData(null);
      setIsComputing(false);
      setProgress(0);
      return;
    }

    cancelledRef.current = false;
    const cacheKey = `${baseName}:${envtype ?? 'all'}`;

    // If we have cached occurrences for this taxon, just re-run SQS
    if (cachedOccRef.current && cachedOccRef.current.key === cacheKey) {
      runSQS(cachedOccRef.current.data, { ...DEFAULT_SQS_PARAMS, quorum });
      return;
    }

    // Fetch occurrences
    setIsComputing(true);
    setProgress(0);

    fetchAllOccurrences({ baseName, envtype })
      .then(({ occurrences }) => {
        if (cancelledRef.current) return;
        cachedOccRef.current = { key: cacheKey, data: occurrences };
        runSQS(occurrences, { ...DEFAULT_SQS_PARAMS, quorum });
      })
      .catch((err: unknown) => {
        if (cancelledRef.current) return;
        const message = err instanceof Error ? err.message : 'Failed to fetch occurrence data for SQS';
        console.warn('[EPOCH] SQS fetch failed', err);
        setError(message);
        setIsComputing(false);
      });

    return () => {
      cancelledRef.current = true;
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseName, envtype]);

  // Re-run SQS when quorum changes (using cached data)
  useEffect(() => {
    if (!baseName || !cachedOccRef.current) return;
    const cacheKey = `${baseName}:${envtype ?? 'all'}`;
    if (cachedOccRef.current.key !== cacheKey) return;

    runSQS(cachedOccRef.current.data, { ...DEFAULT_SQS_PARAMS, quorum });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quorum]);

  return { sqsData, isComputing, progress, error, params };
}
