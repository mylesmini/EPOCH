export function Footer() {
  const date = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <footer style={{
      padding: '12px 24px',
      borderTop: '1px solid #1f2937',
      textAlign: 'center',
      color: '#6b7280',
      fontSize: 12,
    }}>
      Data:{' '}
      <a
        href="https://paleobiodb.org"
        target="_blank"
        rel="noopener noreferrer"
        style={{ color: '#60a5fa', textDecoration: 'none' }}
      >
        Paleobiology Database
      </a>
      {' '}(paleobiodb.org) &middot; Accessed {date}
      {' '}&middot;{' '}
      <span style={{ color: '#4b5563' }}>
        Cite PBDB data per their{' '}
        <a
          href="https://paleobiodb.org/#/faq/citing"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: '#4b5563', textDecoration: 'underline' }}
        >
          guidelines
        </a>
      </span>
    </footer>
  );
}
