'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import Link from 'next/link';
import { Wordmark } from './Wordmark';

export function NavBar() {
  return (
    <div
      style={{
        padding: '20px 40px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid var(--line)',
      }}
    >
      <Wordmark href="/" />
      <nav style={{ display: 'flex', gap: 28, fontSize: 13, color: 'var(--ink-2)' }}>
        <Link href="/marketplace" style={{ textDecoration: 'none' }}>Marketplace</Link>
        <Link href="/docs" style={{ textDecoration: 'none' }}>SDK</Link>
        <Link href="/dashboard" style={{ textDecoration: 'none' }}>Trader dashboard</Link>
        <Link href="/receipt" style={{ textDecoration: 'none' }}>Receipt</Link>
        <Link href="/rl-demo" style={{ textDecoration: 'none' }}>RL demo</Link>
        <span className="mono" style={{ color: 'var(--ink-3)' }}>arc · USDC</span>
      </nav>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
      </div>
    </div>
  );
}
