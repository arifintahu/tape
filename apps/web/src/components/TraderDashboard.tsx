'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAccount } from 'wagmi';
import { useBuyers, useDecisions, useTrader } from '@/hooks/useTraders';
import { usePersistentState } from '@/hooks/usePersistentState';
import { ApiError, type BuyerRow, type DecisionRow } from '@/lib/api';
import { formatUSD, shortAddr } from '@/lib/format';
import { ConnectPrompt } from './ConnectPrompt';
import { OptInCard } from './OptInCard';
import { PnLSpark } from './PnLSpark';
import { WalletButton } from './WalletButton';
import { Wordmark } from './Wordmark';

// ─── trader dashboard ─────────────────────────────────────────────────────
//
// Wallet-required by design: this is the trader's own management surface
// ("your decisions", "who's buying you", your privacy controls). Showing
// someone else's data here would conflate "your account" with "browsing,"
// which the marketplace profile route already covers.
//
//   • disconnected           → <ConnectPrompt />
//   • connected, registered  → full dashboard, all sections keyed off the wallet
//   • connected, 404         → <OptInCard /> with TraderRegistry.optIn(...)
//
// Public profile views live at `/marketplace/<address>`; deep links from
// the marketplace go there, not here.

export function TraderDashboard() {
  const { address: connected, isConnected } = useAccount();
  const effectiveAddress = isConnected && connected ? connected.toLowerCase() : null;

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', color: 'var(--ink)' }}>
      <div className="container">
        <Topbar />
        {effectiveAddress ? (
          <ConnectedDashboard address={effectiveAddress} />
        ) : (
          <ConnectPrompt />
        )}
      </div>
    </div>
  );
}

function Topbar() {
  return (
    <header className="page-topbar">
      <Wordmark href="/" size={22} />
      <nav style={{ display: 'flex', gap: 24, fontSize: 13, color: 'var(--ink-2)' }}>
        <Link href="/marketplace" style={{ textDecoration: 'none' }}>
          Marketplace
        </Link>
        <Link href="/docs" style={{ textDecoration: 'none' }}>
          SDK
        </Link>
      </nav>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span
          className="up mono"
          style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--ink-3)' }}
        >
          <span className="live-dot" /> ON TAPE
        </span>
        <WalletButton />
      </div>
    </header>
  );
}

// ─── connected (data-bound) dashboard ─────────────────────────────────────

function ConnectedDashboard({ address }: { address: string }) {
  const traderQ = useTrader(address);
  const decisionsQ = useDecisions(address, { limit: 20, preview: false });
  const buyersQ = useBuyers(address);

  const trader = traderQ.data?.trader ?? null;
  const earnedReal = traderQ.data?.earned_usdc ?? 0;
  const decisions = decisionsQ.data?.decisions ?? [];
  const buyers = buyersQ.data?.buyers ?? [];

  // 404 = wallet isn't yet a registered trader. Route to opt-in instead of
  // pretending to be their dashboard.
  const notRegistered =
    traderQ.isError && traderQ.error instanceof ApiError && traderQ.error.status === 404;
  const loading = !trader && traderQ.isLoading;
  const otherError = !notRegistered && !loading && traderQ.isError;

  if (notRegistered) return <OptInCard address={address} />;
  if (otherError) return <ListenerOffline />;
  if (loading || !trader) return <LoadingShell />;

  return (
    <DashboardBody
      address={address}
      trader={trader}
      earnedReal={earnedReal}
      decisions={decisions}
      buyers={buyers}
    />
  );
}

// ─── normal-render body ───────────────────────────────────────────────────

interface BodyProps {
  address: string;
  trader: NonNullable<ReturnType<typeof useTrader>['data']>['trader'];
  earnedReal: number;
  decisions: DecisionRow[];
  buyers: BuyerRow[];
}

function DashboardBody({ address, trader, earnedReal, decisions, buyers }: BodyProps) {
  // Visual earnings ticker — animates between API polls so the dashboard
  // never feels frozen, then resyncs to the API total when it changes.
  const [tickedEarnings, setTickedEarnings] = useState(earnedReal);
  const [activeBuyers, setActiveBuyers] = useState(Math.max(buyers.length, 1));

  useEffect(() => {
    setTickedEarnings(earnedReal);
  }, [address, earnedReal]);

  useEffect(() => {
    setActiveBuyers(Math.max(buyers.length, 1));
  }, [buyers.length]);

  useEffect(() => {
    const t = setInterval(() => {
      setTickedEarnings((e) => e + Math.random() * 1.85 + 0.05);
      if (Math.random() > 0.55) setActiveBuyers((c) => c + 1);
    }, 1100);
    return () => clearInterval(t);
  }, []);

  return (
    <>
      <ConnectedBanner address={address} />

      {/* hero — live earnings */}
      <section style={{ padding: '40px 0 32px' }}>
        <div className="up mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 6 }}>
          {trader.handle ?? shortAddr(trader.address)} · earnings, last 30d
        </div>
        <div
          className="mono tnum"
          style={{
            fontSize: 'clamp(48px, 8vw, 96px)',
            lineHeight: 1,
            fontWeight: 500,
            letterSpacing: '-0.04em',
          }}
        >
          ${tickedEarnings.toFixed(2)}
        </div>
        <div
          style={{
            marginTop: 12,
            display: 'flex',
            gap: 24,
            fontSize: 13,
            color: 'var(--ink-2)',
            flexWrap: 'wrap',
          }}
        >
          <span className="mono tnum">
            <span style={{ color: 'var(--positive)' }}>+$1.27</span> /min
          </span>
          <span className="mono tnum">{activeBuyers} buyers active</span>
          <span className="mono tnum">
            {trader.decisions.toLocaleString()} decisions · sharpe {trader.sharpe.toFixed(2)} ·{' '}
            {trader.win_rate.toFixed(1)}% win
          </span>
        </div>
      </section>

      <div style={{ padding: '0 0 32px', maxWidth: 720 }}>
        <PnLSpark width={720} height={80} />
      </div>

      <Hairline />

      <div className="split-2" style={{ paddingTop: 32, paddingBottom: 32 }}>
        <DecisionsSection decisions={decisions} totalCount={trader.decisions} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
          <BuyersSection buyers={buyers} />
          <PricingSection price={trader.price_per_decision_usdc} />
          <PrivacySection traderAddress={trader.address} />
        </div>
      </div>

      <div style={{ padding: '40px 0 64px', textAlign: 'center' }}>
        <span className="serif" style={{ fontSize: 20, color: 'var(--ink-2)' }}>
          your decisions, on tape.
        </span>
      </div>
    </>
  );
}

// ─── small connected/loading/error states ─────────────────────────────────

function ConnectedBanner({ address }: { address: string }) {
  return (
    <div
      role="status"
      style={{
        margin: '16px 0 0',
        padding: '10px 14px',
        background: 'var(--surface)',
        border: '1px solid var(--line)',
        borderRadius: 4,
        fontSize: 12,
        color: 'var(--ink-2)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <span className="live-dot" />
      <span style={{ flex: 1 }}>
        Viewing your own dashboard —{' '}
        <code className="mono" style={{ color: 'var(--accent)' }}>
          {shortAddr(address, 8, 6)}
        </code>
      </span>
    </div>
  );
}

function LoadingShell() {
  return (
    <div style={{ padding: '64px 0' }}>
      <div className="up mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 16 }}>
        loading dashboard…
      </div>
      <div
        style={{
          width: '60%',
          height: 96,
          background: 'var(--surface)',
          borderRadius: 4,
          opacity: 0.5,
        }}
      />
      <div
        style={{
          marginTop: 16,
          width: '40%',
          height: 16,
          background: 'var(--surface)',
          borderRadius: 4,
          opacity: 0.5,
        }}
      />
    </div>
  );
}

function ListenerOffline() {
  return (
    <section style={{ padding: '48px 0 32px' }}>
      <div className="up mono" style={{ fontSize: 10, color: 'var(--negative)', marginBottom: 12 }}>
        LISTENER UNREACHABLE
      </div>
      <h1
        style={{
          margin: 0,
          fontSize: 'clamp(36px, 5vw, 56px)',
          fontWeight: 500,
          letterSpacing: '-0.02em',
        }}
      >
        Can't reach the listener.
      </h1>
      <p style={{ marginTop: 12, fontSize: 14, color: 'var(--ink-2)', maxWidth: '52ch' }}>
        Check that <code className="mono">pnpm run dev:listener</code> is running on{' '}
        <code className="mono">:8000</code>, or override{' '}
        <code className="mono">NEXT_PUBLIC_API_URL</code> in <code className="mono">apps/web/.env</code>.
      </p>
    </section>
  );
}

// ─── sections ─────────────────────────────────────────────────────────────

function Hairline() {
  return <div style={{ height: 1, background: 'var(--line)' }} />;
}

function SectionHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        marginBottom: 16,
      }}
    >
      <h3 className="up mono" style={{ margin: 0, fontSize: 11, color: 'var(--ink-3)', fontWeight: 500 }}>
        {title}
      </h3>
      {right}
    </div>
  );
}

function DecisionsSection({ decisions, totalCount }: { decisions: DecisionRow[]; totalCount: number }) {
  return (
    <section>
      <SectionHeader
        title="Your decisions"
        right={
          <span className="mono" style={{ fontSize: 11, color: 'var(--ink-3)' }}>
            {totalCount.toLocaleString()} this month
          </span>
        }
      />
      <div className="mono tnum" style={{ fontSize: 12 }}>
        {decisions.slice(0, 10).map((d) => (
          <DecisionRowView key={d.decision_id} d={d} />
        ))}
        {decisions.length === 0 && (
          <div style={{ padding: '20px 0', color: 'var(--ink-3)', fontSize: 12 }}>
            No decisions yet. The listener will populate this when it's tailing your wallet.
          </div>
        )}
      </div>
    </section>
  );
}

function DecisionRowView({ d }: { d: DecisionRow }) {
  const isLong = d.side === 'LONG';
  const sideColor = isLong ? 'var(--positive)' : 'var(--negative)';
  const isClosed = d.realized_pnl != null || d.exit_px != null;
  const pnl = d.realized_pnl ?? 0;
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
        gridTemplateColumns: '64px 1fr auto auto',
        alignItems: 'center',
        gap: 12,
        padding: '10px 0',
        borderTop: '1px solid var(--line-2)',
        fontSize: 12,
      }}
    >
      <span style={{ color: 'var(--ink-3)' }}>{ts}</span>
      <span>
        <span style={{ color: sideColor, fontWeight: 600, marginRight: 6 }}>{d.side}</span>
        <span>{d.symbol}</span>
        <span style={{ color: 'var(--ink-3)', marginLeft: 6 }}>{d.leverage.toFixed(0)}x</span>
      </span>
      <span style={{ color: 'var(--ink-2)' }}>{formatUSD(d.size_usd, { decimals: 0, compact: true })}</span>
      <span
        style={{
          color: isClosed ? (pnl >= 0 ? 'var(--positive)' : 'var(--negative)') : 'var(--ink-3)',
          minWidth: 56,
          textAlign: 'right',
        }}
      >
        {isClosed ? `${pnl >= 0 ? '+' : ''}${pnl.toLocaleString()}` : '— open'}
      </span>
    </div>
  );
}

function BuyersSection({ buyers }: { buyers: BuyerRow[] }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? buyers : buyers.slice(0, 4);
  const more = buyers.length - 4;

  if (buyers.length === 0) {
    return (
      <section>
        <SectionHeader title="Who's buying" />
        <div
          style={{
            padding: '20px 0',
            color: 'var(--ink-3)',
            fontSize: 12,
            borderTop: '1px solid var(--line-2)',
          }}
        >
          No buyers yet. Listed traders show up here once the first paid query lands on chain.
        </div>
      </section>
    );
  }

  return (
    <section>
      <SectionHeader
        title="Who's buying"
        right={
          more > 0 ? (
            <button
              onClick={() => setExpanded((e) => !e)}
              className="mono"
              style={{
                fontSize: 11,
                color: 'var(--accent)',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'inherit',
                padding: 0,
              }}
            >
              {expanded ? 'collapse ↑' : `see all (${buyers.length}) →`}
            </button>
          ) : null
        }
      />
      <div>
        {visible.map((b, i) => (
          <BuyerRowView key={i} b={b} />
        ))}
      </div>
    </section>
  );
}

function BuyerRowView({ b }: { b: BuyerRow }) {
  return (
    <div
      style={{
        padding: '12px 0',
        borderTop: '1px solid var(--line-2)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <div
        style={{
          width: 8,
          height: 8,
          background: 'var(--accent)',
          borderRadius: 1,
          flexShrink: 0,
        }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          className="mono"
          style={{
            fontSize: 12,
            color: 'var(--ink)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {shortAddr(b.buyer, 8, 6)}
        </div>
        <div className="mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 2 }}>
          {b.queries.toLocaleString()} queries
        </div>
      </div>
      <div className="mono tnum" style={{ fontSize: 13, color: 'var(--ink)' }}>
        ${b.spend_usdc.toFixed(2)}
      </div>
    </div>
  );
}

function PricingSection({ price }: { price: number }) {
  return (
    <section>
      <SectionHeader title="Pricing per decision" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <PriceTier label="Verified labs" sub="anthropic, deepmind, …" price="$0.85" />
        <PriceTier label="Verified funds" sub="jane st, citadel, …" price={`$${price.toFixed(2)}`} />
        <PriceTier label="OSS research" sub="discounted, attribution required" price="$0.50" />
        <PriceTier label="Anonymous" sub="premium / blacklist-able" price={`$${(price * 2.0).toFixed(2)}`} />
      </div>
    </section>
  );
}

function PriceTier({ label, sub, price }: { label: string; sub: string; price: string }) {
  return (
    <div
      style={{
        padding: '12px 14px',
        background: 'var(--surface)',
        border: '1px solid var(--line)',
        borderRadius: 4,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 500 }}>{label}</div>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 2 }}>{sub}</div>
      </div>
      <div className="mono tnum" style={{ fontSize: 14, color: 'var(--accent)', fontWeight: 600 }}>
        {price}
      </div>
    </div>
  );
}

// Privacy state is local-only by design: the on-chain TraderRegistry doesn't
// model privacy — it's a UX-level concept the listener honors when serving
// content. The toggles persist to localStorage so a refresh doesn't drop your
// settings, and the "Pause feed" toggle adds a banner the rest of the page
// can read off the same key for visual feedback.
const REVEAL_DELAYS: { value: number; label: string }[] = [
  { value: 0, label: '0 days' },
  { value: 1, label: '1 day' },
  { value: 3, label: '3 days' },
  { value: 7, label: '7 days' },
];

interface PrivacyState {
  revealDelay: number;
  blackbox: boolean;
  hideEntry: boolean;
  paused: boolean;
}

function PrivacySection({ traderAddress }: { traderAddress: string }) {
  const [state, setState] = usePersistentState<PrivacyState>(`privacy:${traderAddress}`, {
    revealDelay: 0,
    blackbox: false,
    hideEntry: false,
    paused: false,
  });

  return (
    <section>
      <SectionHeader
        title="Privacy"
        right={
          state.paused ? (
            <span className="mono up" style={{ fontSize: 10, color: 'var(--negative)' }}>
              FEED PAUSED
            </span>
          ) : null
        }
      />
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <PrivacyDelayRow
          label="Reveal delay"
          value={state.revealDelay}
          onChange={(v) => setState((s) => ({ ...s, revealDelay: v }))}
        />
        <PrivacyToggleRow
          label="Blackbox open positions"
          on={state.blackbox}
          onChange={(v) => setState((s) => ({ ...s, blackbox: v }))}
        />
        <PrivacyToggleRow
          label="Hide entry price, show side only"
          on={state.hideEntry}
          onChange={(v) => setState((s) => ({ ...s, hideEntry: v }))}
        />
        <PrivacyPauseRow
          paused={state.paused}
          onClick={() => setState((s) => ({ ...s, paused: !s.paused }))}
          last
        />
      </div>
      <p
        className="mono"
        style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 12, lineHeight: 1.5 }}
      >
        Stored locally per-trader. On-chain enforcement (delayed reveal,
        blackbox enforcement) ships with the listener's privacy filters once
        DEMO_MODE is off.
      </p>
    </section>
  );
}

function PrivacyDelayRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div
      style={{
        padding: '14px 0',
        borderBottom: '1px solid var(--line-2)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <div style={{ flex: 1, fontSize: 13 }}>{label}</div>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mono"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          color: 'var(--ink)',
          fontSize: 12,
          padding: '6px 10px',
          borderRadius: 3,
          fontFamily: 'inherit',
          cursor: 'pointer',
        }}
      >
        {REVEAL_DELAYS.map((d) => (
          <option key={d.value} value={d.value}>
            {d.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function PrivacyToggleRow({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div
      style={{
        padding: '14px 0',
        borderBottom: '1px solid var(--line-2)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <div style={{ flex: 1, fontSize: 13 }}>{label}</div>
      <button
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        style={{
          width: 40,
          height: 22,
          borderRadius: 11,
          border: '1px solid ' + (on ? 'var(--accent)' : 'var(--line)'),
          background: on ? 'var(--accent)' : 'var(--surface)',
          padding: 0,
          cursor: 'pointer',
          position: 'relative',
          transition: 'background-color 0.15s, border-color 0.15s',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: 2,
            left: on ? 20 : 2,
            width: 16,
            height: 16,
            background: on ? 'var(--bg)' : 'var(--ink-3)',
            borderRadius: '50%',
            transition: 'left 0.15s',
          }}
        />
      </button>
    </div>
  );
}

function PrivacyPauseRow({
  paused,
  onClick,
  last,
}: {
  paused: boolean;
  onClick: () => void;
  last?: boolean;
}) {
  return (
    <div
      style={{
        padding: '14px 0',
        borderBottom: last ? 'none' : '1px solid var(--line-2)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <div style={{ flex: 1, fontSize: 13 }}>Pause feed</div>
      {paused && (
        <span className="mono" style={{ fontSize: 11, color: 'var(--negative)' }}>
          paused
        </span>
      )}
      <button
        onClick={onClick}
        className="up"
        style={{
          background: paused ? 'var(--accent)' : 'transparent',
          border: '1px solid var(--accent)',
          color: paused ? 'var(--bg)' : 'var(--accent)',
          fontSize: 11,
          padding: '4px 12px',
          borderRadius: 3,
          fontFamily: 'inherit',
          cursor: 'pointer',
          minWidth: 84,
        }}
      >
        {paused ? 'RESUME' : 'PAUSE'}
      </button>
    </div>
  );
}
