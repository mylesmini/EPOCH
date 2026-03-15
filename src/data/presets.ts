export interface TaxonPreset {
  label: string;
  baseName: string;
  envtype?: 'marine' | 'terr';
}

export const PRESETS: TaxonPreset[] = [
  { label: 'Marine Invertebrates', baseName: 'Metazoa', envtype: 'marine' },
  { label: 'Dinosauria', baseName: 'Dinosauria' },
  { label: 'Mammalia', baseName: 'Mammalia' },
  { label: 'Bivalvia', baseName: 'Bivalvia' },
  { label: 'Ammonoidea', baseName: 'Ammonoidea' },
  { label: 'Trilobita', baseName: 'Trilobita' },
  { label: 'Land Plants', baseName: 'Plantae', envtype: 'terr' },
  { label: 'Foraminifera', baseName: 'Foraminifera' },
  { label: 'Crinoidea', baseName: 'Crinoidea' },
  { label: 'Reef Builders', baseName: 'Anthozoa' },
];
