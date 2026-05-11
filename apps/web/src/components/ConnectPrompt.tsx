'use client';

import Link from 'next/link';
import { WalletButton } from './WalletButton';

/**
 * Empty state for `/dashboard` when no wallet is connected.
 *
 * The trader dashboard is the trader's *own* management surface — earnings,
 * buyers, pricing, privacy. Showing someone else's data here would conflate
 * "your account" with "browsing." Public profile views live at
 * `/marketplace/<address>`.
 */
export function ConnectPrompt() {
  return (
    <section
      style={{
        padding: '64px 0 80px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 24,
      }}
    >
      <div className="up mono" style={{ fontSize: 10, color: 'var(--accent)' }}>
        WALLET REQUIRED
      </div>

      <h1
        style={{
          margin: 0,
          fontSize: 'clamp(40px, 6vw, 72px)',
          fontWeight: 500,
          letterSpacing: '-0.02em',
          lineHeight: 1.05,
        }}
      >
        Connect your wallet to{' '}
        <span className="serif" style={{ color: 'var(--accent)' }}>
          see your dashboard.
        </span>
      </h1>

      <p
        style={{
          margin: 0,
          maxWidth: '52ch',
          fontSize: 16,
          lineHeight: 1.55,
          color: 'var(--ink-2)',
        }}
      >
        This is the trader's own view — your live USDC earnings, the buyers
        paying you per query, your pricing tiers, your privacy controls. It's
        keyed to whichever wallet you connect, not to a public address. Browsing
        another trader's public profile? Head to the marketplace.
      </p>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 8 }}>
        <WalletButton />
        <Link
          href="/marketplace"
          className="mono"
          style={{
            fontSize: 13,
            color: 'var(--ink-2)',
            textDecoration: 'none',
          }}
        >
          browse the marketplace →
        </Link>
      </div>

      <div
        style={{
          marginTop: 32,
          padding: '20px 24px',
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          borderRadius: 4,
          maxWidth: 560,
        }}
      >
        <div className="up mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 12 }}>
          WHAT YOU'LL SEE
        </div>
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            fontSize: 13,
            color: 'var(--ink)',
          }}
        >
          <Bullet>
            <strong>Live earnings</strong> — USDC ticker, +$/min, active buyers
          </Bullet>
          <Bullet>
            <strong>Your decisions</strong> — every captured hyperliquid action, with PnL on close
          </Bullet>
          <Bullet>
            <strong>Who's buying</strong> — every wallet that paid for a decision, by spend
          </Bullet>
          <Bullet>
            <strong>Pricing tiers</strong> — discount labs, charge anonymous buyers premium
          </Bullet>
          <Bullet>
            <strong>Privacy controls</strong> — reveal delay, blackbox positions, pause feed
          </Bullet>
        </ul>
      </div>
    </section>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li style={{ display: 'grid', gridTemplateColumns: '14px 1fr', gap: 12, alignItems: 'baseline' }}>
      <span style={{ color: 'var(--accent)', fontFamily: 'JetBrains Mono, monospace', fontSize: 11 }}>
        ●
      </span>
      <span>{children}</span>
    </li>
  );
}
