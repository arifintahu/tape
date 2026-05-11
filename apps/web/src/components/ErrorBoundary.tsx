'use client';

import React from 'react';

/**
 * Last-line-of-defence error boundary for the SPA shell.
 *
 * Per-page errors should bubble to Next.js's `error.tsx` files; this catches
 * the rare leak that bypasses both (e.g. a render-time exception inside a
 * React-Query data hook). Renders the same earthy/Bloomberg shell as the
 * rest of the app so the user doesn't see a white screen.
 */
type State = { error: Error | null };

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: (e: Error) => React.ReactNode },
  State
> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('[tape] uncaught error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(this.state.error);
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
          fontFamily: 'Geist, ui-sans-serif, system-ui, sans-serif',
        }}
      >
        <div
          className="up mono"
          style={{ fontSize: 11, color: 'var(--accent)', marginBottom: 16 }}
        >
          something snapped
        </div>
        <h1
          style={{
            margin: 0,
            fontSize: 36,
            fontWeight: 500,
            letterSpacing: '-0.02em',
            textAlign: 'center',
          }}
        >
          The tape <span className="serif" style={{ color: 'var(--accent)' }}>skipped.</span>
        </h1>
        <p style={{ marginTop: 16, color: 'var(--ink-2)', maxWidth: '52ch', textAlign: 'center' }}>
          Reload to try again. If this keeps happening, the listener at{' '}
          <code className="mono">/health</code> may be unreachable.
        </p>
        <pre
          className="mono"
          style={{
            marginTop: 24,
            padding: 14,
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            borderRadius: 4,
            fontSize: 11,
            color: 'var(--ink-3)',
            maxWidth: '60ch',
            overflow: 'auto',
          }}
        >
          {this.state.error.message}
        </pre>
      </div>
    );
  }
}
