import Link from 'next/link';

export function Wordmark({
  size = 22,
  variant = 'default',
  href,
}: {
  size?: number;
  variant?: 'default' | 'bracketed' | 'recording' | 'slashed' | 'caret';
  href?: string;
}) {
  const inner = (
    <span className="wordmark" data-variant={variant} style={{ fontSize: size }}>
      {variant === 'bracketed' && <span style={{ color: 'var(--ink-3)', marginRight: 2 }}>[</span>}
      {variant === 'recording' && (
        <span style={{ color: 'var(--accent)', marginRight: '0.4em', fontSize: '0.6em', transform: 'translateY(-0.15em)' }}>●</span>
      )}
      {variant === 'caret' && <span style={{ color: 'var(--accent)', marginRight: 4 }}>▸</span>}
      tape
      <span className="wordmark-dot">.</span>
      {variant === 'slashed' && <span style={{ color: 'var(--accent)', marginLeft: 1 }}>/</span>}
      {variant === 'bracketed' && <span style={{ color: 'var(--ink-3)', marginLeft: 2 }}>]</span>}
    </span>
  );
  return href ? (
    <Link href={href} style={{ textDecoration: 'none', color: 'inherit' }}>
      {inner}
    </Link>
  ) : (
    inner
  );
}
