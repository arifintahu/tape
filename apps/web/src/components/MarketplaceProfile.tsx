'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useDecisions, useTrader } from '@/hooks/useTraders';
import type { DecisionRow, TraderStat } from '@/lib/api';
import { formatUSD, shortAddr } from '@/lib/format';
import { SubscribeModal } from './SubscribeModal';
import { WalletButton } from './WalletButton';
import { Wordmark } from './Wordmark';

export interface MarketplaceProfileProps {
  initial: {
    trader: TraderStat;
    earned_usdc: number;
    decisions: DecisionRow[];
  };
}

export function MarketplaceProfile({ initial }: MarketplaceProfileProps) {
  const traderQ = useTrader(initial.trader.address);
  const decisionsQ = useDecisions(initial.trader.address, { limit: 8, preview: true });
  const trader = traderQ.data?.trader ?? initial.trader;
  const earned = traderQ.data?.earned_usdc ?? initial.earned_usdc;
  const decisions = decisionsQ.data?.decisions ?? initial.decisions;

  const [subscribeOpen, setSubscribeOpen] = useState(false);

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', color: 'var(--ink)' }}>
      <div className="container">
        <header className="page-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            <Wordmark href="/" size={22} />
            <Link
              href="/marketplace"
              style={{ fontSize: 13, color: 'var(--ink-2)', textDecoration: 'none' }}
            >
              ← back to marketplace
            </Link>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span className="mono up" style={{ fontSize: 10, color: 'var(--ink-3)' }}>
              {trader.verified ? 'VERIFIED' : 'WHITELISTED'}
            </span>
            <WalletButton />
          </div>
        </header>

        {/* hero */}
        <section style={{ padding: '40px 0 32px', display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              width: 80,
              height: 80,
              background: trader.accent_color ?? 'var(--accent)',
              borderRadius: 4,
              flexShrink: 0,
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'repeating-linear-gradient(135deg, transparent 0 8px, rgba(0,0,0,0.18) 8px 9px)',
              }}
            />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 'clamp(28px, 4vw, 40px)', fontWeight: 500, letterSpacing: '-0.02em' }}>
              {trader.handle ?? shortAddr(trader.address)}
            </div>
            <div className="mono" style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>
              {trader.style ?? '—'} · {(trader.focus ?? []).join(' · ') || '—'}
            </div>
            <div className="mono" style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 2 }}>
              {shortAddr(trader.address, 10, 8)}
            </div>
          </div>
        </section>

        {/* responsive split */}
        <div className="split-2" style={{ paddingBottom: 48 }}>
          <div>
            {/* stats grid: 2-col on mobile, 3-col on tablet+ */}
            <StatsGrid trader={trader} earned={earned} />

            <div style={{ marginTop: 32 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  marginBottom: 12,
                  paddingBottom: 12,
                  borderBottom: '1px solid var(--ink)',
                }}
              >
                <h3 className="up mono" style={{ margin: 0, fontSize: 11, color: 'var(--ink-3)', fontWeight: 500 }}>
                  Free preview · last {decisions.length}
                </h3>
                <span className="mono" style={{ fontSize: 10, color: 'var(--ink-3)' }}>
                  delayed 24h
                </span>
              </div>
              <div className="mono tnum" style={{ fontSize: 12 }}>
                {decisions.map((d) => (
                  <PreviewDecisionRow key={d.decision_id} d={d} />
                ))}
                {decisions.length === 0 && (
                  <div style={{ padding: '20px 0', color: 'var(--ink-3)', fontSize: 12 }}>
                    No public preview decisions yet.
                  </div>
                )}
                <GatedTeaser remaining={trader.decisions - decisions.length} />
              </div>
            </div>
          </div>

          {/* subscribe panel — sticky on desktop, normal on mobile */}
          <aside
            style={{
              position: 'sticky',
              top: 24,
              alignSelf: 'flex-start',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            <div
              style={{
                padding: '24px',
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 4,
              }}
            >
              <div className="up mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 16 }}>
                SUBSCRIBE
              </div>
              <div className="mono tnum" style={{ fontSize: 32, fontWeight: 500, color: 'var(--ink)' }}>
                ${trader.price_per_decision_usdc.toFixed(2)}
              </div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4 }}>
                per decision · USDC
              </div>
              <button
                onClick={() => setSubscribeOpen(true)}
                style={{
                  marginTop: 20,
                  width: '100%',
                  padding: '14px 16px',
                  background: 'var(--ink)',
                  color: 'var(--bg)',
                  border: 'none',
                  borderRadius: 4,
                  fontFamily: 'inherit',
                  fontSize: 14,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Subscribe →
              </button>
              <div className="mono" style={{ fontSize: 10, color: 'var(--ink-3)', textAlign: 'center', marginTop: 12 }}>
                90% trader · 10% protocol
              </div>
            </div>

            <CodeSnippet addr={trader.address} />
          </aside>
        </div>
      </div>

      {subscribeOpen && <SubscribeModal trader={trader} onClose={() => setSubscribeOpen(false)} />}
    </div>
  );
}

// ─── pieces ───────────────────────────────────────────────────────────────

function StatsGrid({ trader, earned }: { trader: TraderStat; earned: number }) {
  const cells: { k: string; v: string; tone?: 'good' | 'accent' }[] = [
    { k: '30D PNL', v: pnlDisplay(trader.pnl_30d), tone: trader.pnl_30d >= 0 ? 'good' : undefined },
    { k: 'SHARPE', v: trader.sharpe.toFixed(2) },
    { k: 'WIN RATE', v: `${trader.win_rate.toFixed(1)}%` },
    { k: 'DECISIONS / MO', v: trader.decisions.toLocaleString() },
    { k: 'EARNED USDC', v: `$${earned.toFixed(2)}` },
    { k: 'PER-DECISION', v: `$${trader.price_per_decision_usdc.toFixed(2)}`, tone: 'accent' },
  ];
  return (
    <div className="split-3" style={{ gap: 1, background: 'var(--line)', border: '1px solid var(--line)' }}>
      {cells.map((c) => (
        <div key={c.k} style={{ background: 'var(--surface)', padding: '16px 20px' }}>
          <div className="mono up" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 6 }}>
            {c.k}
          </div>
          <div
            className="mono tnum"
            style={{
              fontSize: 22,
              fontWeight: 500,
              letterSpacing: '-0.01em',
              color:
                c.tone === 'good'
                  ? 'var(--positive)'
                  : c.tone === 'accent'
                  ? 'var(--accent)'
                  : 'var(--ink)',
            }}
          >
            {c.v}
          </div>
        </div>
      ))}
    </div>
  );
}

function PreviewDecisionRow({ d }: { d: DecisionRow }) {
  const isLong = d.side === 'LONG';
  const sideColor = isLong ? 'var(--positive)' : 'var(--negative)';
  const ts = new Date(d.occurred_at).toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '70px 1fr auto',
        alignItems: 'center',
        gap: 12,
        padding: '12px 0',
        borderTop: '1px solid var(--line-2)',
        fontSize: 12,
      }}
    >
      <span style={{ color: 'var(--ink-3)' }}>{ts}</span>
      <span>
        <span style={{ color: sideColor, fontWeight: 600 }}>{d.side}</span>
        <span style={{ marginLeft: 6 }}>{d.symbol}</span>
        <span style={{ color: 'var(--ink-3)', marginLeft: 6 }}>
          {d.leverage.toFixed(0)}x · {formatUSD(d.size_usd, { decimals: 0, compact: true })}
        </span>
      </span>
      <span style={{ color: 'var(--ink-3)' }}>—</span>
    </div>
  );
}

function GatedTeaser({ remaining }: { remaining: number }) {
  return (
    <div
      style={{
        padding: '16px 0',
        borderTop: '1px solid var(--line-2)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        color: 'var(--ink-3)',
      }}
    >
      <svg width="14" height="16" viewBox="0 0 12 14" fill="none">
        <path d="M2 6V4a4 4 0 018 0v2M1 6h10v7H1z" stroke="currentColor" strokeWidth="1.2" />
      </svg>
      <span style={{ flex: 1, fontFamily: 'Geist, sans-serif', fontSize: 13 }}>
        {Math.max(0, remaining).toLocaleString()} more decisions · subscribe to stream
      </span>
    </div>
  );
}

function CodeSnippet({ addr }: { addr: string }) {
  return (
    <div
      style={{
        padding: '14px 16px',
        background: 'var(--surface-2)',
        border: '1px solid var(--line)',
        borderRadius: 4,
      }}
    >
      <div className="mono up" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 8 }}>
        OR VIA PYTHON SDK
      </div>
      <div className="mono" style={{ fontSize: 11, overflowX: 'auto', whiteSpace: 'nowrap' }}>
        <span style={{ color: 'var(--ink-3)' }}>$ </span>tape.subscribe(
        <span style={{ color: 'var(--accent)' }}>"{addr}"</span>)
      </div>
    </div>
  );
}

function pnlDisplay(pnl: number): string {
  const abs = Math.abs(pnl);
  if (abs >= 1_000_000) return `${pnl >= 0 ? '+' : '-'}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${pnl >= 0 ? '+' : '-'}$${(abs / 1_000).toFixed(1)}k`;
  return formatUSD(pnl);
}
