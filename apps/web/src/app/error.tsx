'use client';

/**
 * Next.js error boundary for the route segment. Triggered when a server
 * component throws or a client component bubbles up past its own try/catch.
 * Page-scoped so other routes keep working while one is broken.
 */
import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error('[tape:route]', error);
  }, [error]);

  return (
    <div
      role="alert"
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        background: 'var(--bg)',
        color: 'var(--ink)',
        gap: 18,
      }}
    >
      <div className="up mono" style={{ fontSize: 11, color: 'var(--accent)' }}>
        route error
      </div>
      <h1 style={{ margin: 0, fontSize: 32, fontWeight: 500, letterSpacing: '-0.02em' }}>
        This page <span className="serif" style={{ color: 'var(--accent)' }}>skipped.</span>
      </h1>
      <p style={{ color: 'var(--ink-2)', maxWidth: '52ch', textAlign: 'center', margin: 0 }}>
        {error.message || 'An unexpected error occurred.'}
      </p>
      <button
        onClick={reset}
        style={{
          background: 'var(--ink)',
          color: 'var(--bg)',
          border: 'none',
          borderRadius: 4,
          padding: '12px 22px',
          fontSize: 14,
          fontWeight: 500,
          fontFamily: 'inherit',
        }}
      >
        Try again
      </button>
    </div>
  );
}
