/**
 * Default loading state for any route segment that hasn't shipped its own.
 * Mirrors the live-tape strip motion to keep a sense of "data is moving".
 */
export default function Loading() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
        color: 'var(--ink-3)',
        fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        fontSize: 12,
      }}
    >
      <span className="live-dot" style={{ marginRight: 10 }} />
      tape · loading…
    </div>
  );
}
