// --- Raw PBDB API response types ---

export interface PBDBResponse<T> {
  records: T[];
  records_found?: number;
  records_returned?: number;
}

export interface PBDBDiversityRecord {
  interval_name: string;
  early_age: number;
  late_age: number;
  sampled_in_bin: number;
  implied: number;
  n_orig: number;
  n_ext: number;
  n_single: number;
}

export type PBDBDiversityResponse = PBDBResponse<PBDBDiversityRecord>;

export interface PBDBQuickDivRecord {
  interval_name: string;
  early_age: number;
  late_age: number;
  sampled_in_bin: number;
}

export type PBDBQuickDivResponse = PBDBResponse<PBDBQuickDivRecord>;

export interface PBDBIntervalRecord {
  interval_name: string;
  abbrev: string;
  early_age: number;
  late_age: number;
  color: string;
  parent_no: number;
  level: number;
}

export type PBDBIntervalResponse = PBDBResponse<PBDBIntervalRecord>;

export interface PBDBTaxonRecord {
  nam: string;
  rnk: string;
  noc: number;
  fea: number;
  lea: number;
  oid: number;
}

export type PBDBTaxonResponse = PBDBResponse<PBDBTaxonRecord>;

// --- Client-side models ---

export interface DiversityBin {
  interval_name: string;
  early_age: number;
  late_age: number;
  mid_age: number;
  sampled_in_bin: number;
  range_through: number;
  originations: number;
  extinctions: number;
  singletons: number;
}

export interface GeologicInterval {
  name: string;
  abbrev: string;
  early_age: number;
  late_age: number;
  color: string;
  level: number;
  parent: string;
}

export interface MassExtinction {
  name: string;
  age: number;
  magnitude: string;
  causes: string[];
  key_casualties: string[];
  survivors: string[];
}

export interface TaxonResult {
  name: string;
  rank: string;
  occurrences: number;
  firstAppearance: number;
  lastAppearance: number;
  id: number;
}

export interface TaxonQuery {
  id: string;
  baseName: string;
  label: string;
  color: string;
}

// --- PBDB Occurrence/Collection response types ---

export interface PBDBOccurrenceRecord {
  oid: number;
  tna: string;       // accepted taxon name
  rnk: number;       // rank (5=genus, 3=species, etc.)
  idn: string;       // identified name (original)
  oei: string;       // early interval
  oli: string;       // late interval
  eag: number;       // early age (Ma)
  lag: number;       // late age (Ma)
  lng: number;       // longitude
  lat: number;       // latitude
  pln: number;       // paleolongitude
  pla: number;       // paleolatitude
  cid: number;       // collection ID
  cc2: string;       // country code
  // from show=class
  phl: string;       // phylum
  cll: string;       // class
  odl: string;       // order
  fml: string;       // family
  // from show=strat
  sfm: string;       // formation
  // from show=lith
  lth: string;       // primary lithology
  // from show=env
  jev: string;       // paleoenvironment
}

export type PBDBOccurrenceResponse = PBDBResponse<PBDBOccurrenceRecord>;

// Lightweight occurrence record for SQS (genus + interval only)
export interface PBDBLightOccRecord {
  tna: string;       // accepted taxon name (genus)
  oei: string;       // early interval
  eag: number;       // early age
  lag: number;       // late age
}

export type PBDBLightOccResponse = PBDBResponse<PBDBLightOccRecord>;

export interface LightOccurrence {
  genus: string;
  interval: string;
  earlyAge: number;
  lateAge: number;
}

export interface PBDBCollectionRecord {
  oid: number;
  nam: string;       // collection name
  oei: string;       // early interval
  oli: string;       // late interval
  eag: number;       // early age
  lag: number;       // late age
  lng: number;       // longitude
  lat: number;       // latitude
  pln: number;       // paleolongitude
  pla: number;       // paleolatitude
  noc: number;       // number of occurrences
  cc2: string;       // country code
  sfm: string;       // formation name
  env: string;       // environment
}

export type PBDBCollectionResponse = PBDBResponse<PBDBCollectionRecord>;

// --- Client-side occurrence/collection models ---

export interface Occurrence {
  id: number;
  taxonName: string;
  rank: number;
  identifiedName: string;
  earlyInterval: string;
  lateInterval: string;
  earlyAge: number;
  lateAge: number;
  lng: number;
  lat: number;
  paleoLng: number;
  paleoLat: number;
  collectionId: number;
  country: string;
  phylum: string;
  taxonClass: string;
  order: string;
  family: string;
  formation: string;
  lithology: string;
  environment: string;
}

export interface Collection {
  id: number;
  name: string;
  earlyInterval: string;
  lateInterval: string;
  earlyAge: number;
  lateAge: number;
  lng: number;
  lat: number;
  paleoLng: number;
  paleoLat: number;
  occurrenceCount: number;
  country: string;
  formation: string;
  environment: string;
}

export const CURVE_COLORS = ['#60a5fa', '#34d399', '#fbbf24', '#f87171'] as const;
