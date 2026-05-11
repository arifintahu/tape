'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTraders } from '@/hooks/useTraders';
import type { TraderStat } from '@/lib/api';
import { formatUSD, shortAddr } from '@/lib/format';
import { WalletButton } from './WalletButton';
import { Wordmark } from './Wordmark';

const FILTERS: { id: string; label: string; predicate: (t: TraderStat) => boolean }[] = [
  { id: 'all', label: 'Top 50', predicate: () => true },
  { id: 'high-sharpe', label: 'High Sharpe', predicate: (t) => t.sharpe >= 2.5 },
  { id: 'momentum', label: 'Momentum', predicate: (t) => (t.style ?? '').includes('momentum') },
  { id: 'mean-rev', label: 'Mean rev.', predicate: (t) => (t.style ?? '').includes('mean') },
  { id: 'macro', label: 'Macro', predicate: (t) => (t.style ?? '').includes('macro') },
];

export function MarketplaceBrowse({ initial }: { initial: TraderStat[] }) {
  const tradersQ = useTraders({ limit: 50 });
  const traders = tradersQ.data?.traders ?? initial;
  const [filterId, setFilterId] = useState('all');
  const filter = FILTERS.find((f) => f.id === filterId) ?? FILTERS[0];
  const visible = traders.filter(filter.predicate);

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', color: 'var(--ink)' }}>
      <div className="container">
        <header className="page-topbar">
          <Wordmark href="/" size={22} />
          <nav style={{ display: 'flex', gap: 24, fontSize: 13, color: 'var(--ink-2)' }}>
            <Link href="/dashboard" style={{ textDecoration: 'none' }}>
              Trader dashboard
            </Link>
            <Link href="/docs" style={{ textDecoration: 'none' }}>
              SDK
            </Link>
          </nav>
          <WalletButton />
        </header>

        {/* hero */}
        <section style={{ padding: '40px 0 24px' }}>
          <h1
            style={{
              margin: 0,
              fontSize: 'clamp(36px, 6vw, 64px)',
              fontWeight: 500,
              letterSpacing: '-0.02em',
              lineHeight: 1.05,
            }}
          >
            The traders' tape.
          </h1>
          <p style={{ margin: '12px 0 0', color: 'var(--ink-2)', fontSize: 16, lineHeight: 1.45, maxWidth: '52ch' }}>
            {traders.length} top hyperliquid traders.{' '}
            <span className="serif">Decisions, priced and streamable.</span>
          </p>
        </section>

        <div className="scroll-x" style={{ display: 'flex', gap: 8, padding: '8px 0 24px' }}>
          {FILTERS.map((tab) => {
            const active = filterId === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setFilterId(tab.id)}
                className="mono"
                style={{
                  padding: '8px 14px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 500,
                  border: '1px solid ' + (active ? 'var(--ink)' : 'var(--line)'),
                  background: active ? 'var(--ink)' : 'transparent',
                  color: active ? 'var(--bg)' : 'var(--ink-2)',
                  flexShrink: 0,
                  whiteSpace: 'nowrap',
                  fontFamily: 'inherit',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* mobile: row stack with sparkline. desktop: header + flat data table. */}
        <div className="only-mobile">
          {visible.map((t, i) => (
            <MobileRow key={t.address} t={t} rank={i + 1} />
          ))}
        </div>

        <div className="only-desktop">
          <DesktopTable traders={visible} />
        </div>

        {visible.length === 0 && (
          <div style={{ padding: '60px 20px', color: 'var(--ink-3)', textAlign: 'center', fontSize: 14 }}>
            No traders match this filter.
          </div>
        )}

        <div style={{ padding: '40px 0 80px', textAlign: 'center' }}>
          <span className="serif" style={{ fontSize: 18, color: 'var(--ink-2)' }}>
            trade. record. earn.
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── mobile row ───────────────────────────────────────────────────────────

function MobileRow({ t, rank }: { t: TraderStat; rank: number }) {
  const sw = 64;
  const sh = 22;
  const path = sparkPath(t, sw, sh);
  return (
    <Link
      href={`/marketplace/${t.address}`}
      style={{
        display: 'grid',
        gridTemplateColumns: '20px 1fr auto auto',
        gap: 12,
        alignItems: 'center',
        padding: '14px 0',
        borderTop: '1px solid var(--line-2)',
        textDecoration: 'none',
        color: 'inherit',
      }}
    >
      <span className="mono tnum" style={{ fontSize: 12, color: 'var(--ink-3)' }}>
        {String(rank).padStart(2, '0')}
      </span>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 8, height: 8, background: t.accent_color ?? 'var(--accent)', borderRadius: 1, flexShrink: 0 }} />
          <span style={{ fontSize: 14, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {t.handle ?? shortAddr(t.address)}
          </span>
        </div>
        <div className="mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 3 }}>
          {(t.focus ?? []).join(' · ') || '—'} · {t.style ?? '—'}
        </div>
      </div>
      <svg viewBox={`0 0 ${sw} ${sh}`} width={sw} height={sh}>
        <path d={path} stroke="var(--positive)" strokeWidth="1.2" fill="none" />
      </svg>
      <div style={{ textAlign: 'right' }}>
        <div className="mono tnum" style={{ fontSize: 13, color: 'var(--ink)', fontWeight: 500 }}>
          {pnl30dDisplay(t.pnl_30d)}
        </div>
        <div className="mono tnum" style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 2 }}>
          ↗ {t.sharpe.toFixed(2)} sharpe
        </div>
      </div>
    </Link>
  );
}

// ─── desktop table ────────────────────────────────────────────────────────

function DesktopTable({ traders }: { traders: TraderStat[] }) {
  return (
    <div>
      <div
        className="mono up"
        style={{
          display: 'grid',
          gridTemplateColumns: '40px 2fr 1.5fr 1fr 100px 1fr 1fr 1fr',
          gap: 16,
          padding: '12px 0',
          fontSize: 9,
          color: 'var(--ink-3)',
          borderBottom: '1px solid var(--ink)',
          letterSpacing: '0.16em',
        }}
      >
        <span>RANK</span>
        <span>TRADER</span>
        <span>FOCUS / STYLE</span>
        <span style={{ textAlign: 'right' }}>30D PNL</span>
        <span style={{ textAlign: 'right' }}>EQUITY</span>
        <span style={{ textAlign: 'right' }}>SHARPE</span>
        <span style={{ textAlign: 'right' }}>WIN %</span>
        <span style={{ textAlign: 'right' }}>$/DECISION</span>
      </div>
      {traders.map((t, i) => (
        <DesktopRow key={t.address} t={t} rank={i + 1} />
      ))}
    </div>
  );
}

function DesktopRow({ t, rank }: { t: TraderStat; rank: number }) {
  const sw = 60;
  const sh = 18;
  const path = sparkPath(t, sw, sh);
  return (
    <Link
      href={`/marketplace/${t.address}`}
      style={{
        display: 'grid',
        gridTemplateColumns: '40px 2fr 1.5fr 1fr 100px 1fr 1fr 1fr',
        gap: 16,
        padding: '14px 0',
        alignItems: 'center',
        borderBottom: '1px solid var(--line-2)',
        textDecoration: 'none',
        color: 'inherit',
        fontSize: 13,
        transition: 'background-color 0.12s',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      <span className="mono tnum" style={{ fontSize: 12, color: 'var(--ink-3)' }}>
        {String(rank).padStart(2, '0')}
      </span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <div style={{ width: 8, height: 8, background: t.accent_color ?? 'var(--accent)', borderRadius: 1, flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {t.handle ?? shortAddr(t.address)}
          </div>
          <div className="mono" style={{ fontSize: 10, color: 'var(--ink-3)' }}>
            {shortAddr(t.address, 8, 6)}
          </div>
        </div>
      </div>
      <div className="mono" style={{ fontSize: 11, color: 'var(--ink-3)' }}>
        {(t.focus ?? []).join(' · ') || '—'}
        <br />
        <span style={{ color: 'var(--ink-2)' }}>{t.style ?? '—'}</span>
      </div>
      <div className="mono tnum" style={{ textAlign: 'right', color: t.pnl_30d >= 0 ? 'var(--positive)' : 'var(--negative)' }}>
        {pnl30dDisplay(t.pnl_30d)}
      </div>
      <div style={{ textAlign: 'right' }}>
        <svg viewBox={`0 0 ${sw} ${sh}`} width={sw} height={sh} style={{ display: 'block', marginLeft: 'auto' }}>
          <path d={path} stroke="var(--positive)" strokeWidth="1.2" fill="none" />
        </svg>
      </div>
      <div className="mono tnum" style={{ textAlign: 'right' }}>
        {t.sharpe.toFixed(2)}
      </div>
      <div className="mono tnum" style={{ textAlign: 'right' }}>
        {t.win_rate.toFixed(1)}%
      </div>
      <div className="mono tnum" style={{ textAlign: 'right', color: 'var(--accent)', fontWeight: 600 }}>
        ${t.price_per_decision_usdc.toFixed(2)}
      </div>
    </Link>
  );
}

// ─── helpers ──────────────────────────────────────────────────────────────

function sparkPath(t: TraderStat, w: number, h: number): string {
  // Deterministic curve seeded by the address so rows look stable across renders.
  const seed = parseInt(t.address.slice(2, 10), 16) || 1;
  const pts: number[] = [];
  let v = 50;
  for (let i = 0; i < 12; i++) {
    v += Math.sin(i * 0.9 + (seed % 7)) * 4 + Math.max(1, t.sharpe) * 0.4;
    pts.push(v);
  }
  const max = Math.max(...pts);
  const min = Math.min(...pts);
  return pts
    .map((p, i) => {
      const x = (i / (pts.length - 1)) * w;
      const y = h - ((p - min) / (max - min || 1)) * h;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

function pnl30dDisplay(pnl: number): string {
  if (Math.abs(pnl) >= 1_000_000) return `${pnl >= 0 ? '+' : '-'}$${(Math.abs(pnl) / 1_000_000).toFixed(2)}M`;
  if (Math.abs(pnl) >= 1_000) return `${pnl >= 0 ? '+' : '-'}$${(Math.abs(pnl) / 1_000).toFixed(1)}k`;
  return formatUSD(pnl);
}
