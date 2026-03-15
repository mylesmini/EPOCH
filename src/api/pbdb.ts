import { getCached, setCache } from './cache';
import {
  transformDiversityResponse,
  transformQuickDivResponse,
  transformIntervalResponse,
  transformTaxonResponse,
  transformOccurrenceResponse,
  transformCollectionResponse,
} from '../utils/transform';
import type {
  DiversityBin,
  GeologicInterval,
  TaxonResult,
  Occurrence,
  Collection,
  LightOccurrence,
  PBDBDiversityResponse,
  PBDBQuickDivResponse,
  PBDBIntervalResponse,
  PBDBTaxonResponse,
  PBDBOccurrenceResponse,
  PBDBCollectionResponse,
  PBDBLightOccResponse,
} from './types';

const BASE_URL = 'https://paleobiodb.org/data1.2';

class PBDBError extends Error {
  status: number;
  url: string;
  constructor(
    message: string,
    status: number,
    url: string,
  ) {
    super(message);
    this.name = 'PBDBError';
    this.status = status;
    this.url = url;
  }
}

function buildURL(endpoint: string, params: Record<string, string>): string {
  const url = new URL(`${BASE_URL}/${endpoint}`);
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }
  return url.toString();
}

async function fetchPBDB<T>(endpoint: string, params: Record<string, string>): Promise<T> {
  const url = buildURL(endpoint, params);

  const cached = await getCached<T>(url);
  if (cached) return cached;

  const response = await fetch(url);
  if (!response.ok) {
    const message = `PBDB API error: ${response.status} ${response.statusText}`;
    console.warn(`[EPOCH] ${message} — ${url}`);
    throw new PBDBError(message, response.status, url);
  }

  const data = (await response.json()) as T;
  await setCache(url, data);
  return data;
}

export async function fetchDiversity(params: {
  baseName: string;
  count?: 'genera' | 'species' | 'families' | 'orders';
  reso?: 'stage' | 'epoch' | 'period';
  envtype?: 'marine' | 'terr';
}): Promise<DiversityBin[]> {
  const queryParams: Record<string, string> = {
    base_name: params.baseName,
    count: params.count ?? 'genera',
    reso: params.reso ?? 'stage',
    show: 'time,ext',
  };
  if (params.envtype) queryParams.envtype = params.envtype;

  const data = await fetchPBDB<PBDBDiversityResponse>('occs/diversity.json', queryParams);
  return transformDiversityResponse(data.records);
}

export async function fetchQuickDiversity(params: {
  baseName: string;
  count?: 'genera' | 'species' | 'families' | 'orders';
  reso?: 'stage' | 'epoch' | 'period';
  envtype?: 'marine' | 'terr';
}): Promise<DiversityBin[]> {
  const queryParams: Record<string, string> = {
    base_name: params.baseName,
    count: params.count ?? 'genera',
    reso: params.reso ?? 'stage',
    show: 'time',
  };
  if (params.envtype) queryParams.envtype = params.envtype;

  const data = await fetchPBDB<PBDBQuickDivResponse>('occs/quickdiv.json', queryParams);
  return transformQuickDivResponse(data.records);
}

export async function fetchIntervals(scaleLevel?: number): Promise<GeologicInterval[]> {
  const params: Record<string, string> = {
    scale: '1',
  };
  if (scaleLevel !== undefined) params.scale_level = String(scaleLevel);

  const data = await fetchPBDB<PBDBIntervalResponse>('intervals/list.json', params);
  return transformIntervalResponse(data.records);
}

export async function searchTaxa(query: string, limit: number = 20): Promise<TaxonResult[]> {
  const data = await fetchPBDB<PBDBTaxonResponse>('taxa/list.json', {
    name: query,
    rank: 'order,family,genus',
    show: 'size,app',
    limit: String(limit),
  });
  return transformTaxonResponse(data.records);
}

export interface OccurrenceResult {
  occurrences: Occurrence[];
  totalFound: number;
}

export async function fetchOccurrences(params: {
  baseName: string;
  interval: string;
  envtype?: 'marine' | 'terr';
  limit?: number;
}): Promise<OccurrenceResult> {
  const limit = params.limit ?? 500;
  const queryParams: Record<string, string> = {
    base_name: params.baseName,
    interval: params.interval,
    show: 'coords,paleoloc,class,strat,lith,env',
    limit: String(limit),
  };
  if (params.envtype) queryParams.envtype = params.envtype;

  const data = await fetchPBDB<PBDBOccurrenceResponse>('occs/list.json', queryParams);
  return {
    occurrences: transformOccurrenceResponse(data.records),
    totalFound: data.records_found ?? data.records.length,
  };
}

export interface CollectionResult {
  collections: Collection[];
  totalFound: number;
}

export async function fetchCollections(params: {
  baseName: string;
  interval: string;
  envtype?: 'marine' | 'terr';
  limit?: number;
}): Promise<CollectionResult> {
  const queryParams: Record<string, string> = {
    base_name: params.baseName,
    interval: params.interval,
    show: 'loc,paleoloc,strat',
    limit: String(params.limit ?? 500),
  };
  if (params.envtype) queryParams.envtype = params.envtype;

  const data = await fetchPBDB<PBDBCollectionResponse>('colls/list.json', queryParams);
  return {
    collections: transformCollectionResponse(data.records),
    totalFound: data.records_found ?? data.records.length,
  };
}

/**
 * Fetch all occurrences for a taxon — lightweight fields only (genus + interval).
 * Used for SQS computation. Capped at `limit` records.
 */
export async function fetchAllOccurrences(params: {
  baseName: string;
  envtype?: 'marine' | 'terr';
  limit?: number;
}): Promise<{ occurrences: LightOccurrence[]; totalFound: number }> {
  const queryParams: Record<string, string> = {
    base_name: params.baseName,
    show: 'class',
    idreso: 'stage',
    limit: String(params.limit ?? 10000),
  };
  if (params.envtype) queryParams.envtype = params.envtype;

  const data = await fetchPBDB<PBDBLightOccResponse>('occs/list.json', queryParams);
  const occurrences: LightOccurrence[] = data.records.map((r) => ({
    genus: r.tna ?? '',
    interval: r.oei ?? '',
    earlyAge: r.eag ?? 0,
    lateAge: r.lag ?? 0,
  }));
  return {
    occurrences,
    totalFound: data.records_found ?? data.records.length,
  };
}
