import { TaxonSearch } from './TaxonSearch';

interface HeaderProps {
  onSearchSelect: (baseName: string) => void;
  atCapacity: boolean;
}

export function Header({ onSearchSelect, atCapacity }: HeaderProps) {
  return (
    <header
      className="epoch-header"
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '14px 24px',
        borderBottom: '1px solid #1f2937',
        gap: 12,
      }}
    >
      <h1 style={{
        fontSize: 22,
        fontWeight: 700,
        letterSpacing: '0.1em',
        margin: 0,
        color: '#e5e7eb',
        flexShrink: 0,
      }}>
        EPOCH
      </h1>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {atCapacity && (
          <span style={{ color: '#6b7280', fontSize: 11, whiteSpace: 'nowrap' }}>
            Max 4 taxa
          </span>
        )}
        <TaxonSearch onSelect={onSearchSelect} />
      </div>
    </header>
  );
}
