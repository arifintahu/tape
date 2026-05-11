import Link from 'next/link';
import { LiveTape } from '@/components/LiveTape';
import { Wordmark } from '@/components/Wordmark';
import { api, type GlobalStats } from '@/lib/api';

async function loadStats(): Promise<GlobalStats | null> {
  try {
    return await api.stats();
  } catch {
    return null;
  }
}

const FALLBACK_STATS: GlobalStats = {
  traders: 7,
  decisions_30d: 8_628,
  volume_30d_usd: 6_230_000,
  paid_out_usdc: 45_100,
};

export const dynamic = 'force-dynamic';

export default async function LandingPage() {
  const stats = (await loadStats()) ?? FALLBACK_STATS;
  const cards: [string, string][] = [
    ['Traders on tape', String(stats.traders)],
    ['Decisions / 30d', stats.decisions_30d.toLocaleString()],
    ['Volume / 30d', `$${(stats.volume_30d_usd / 1_000_000).toFixed(2)}M`],
    ['Paid out', `$${(stats.paid_out_usdc / 1_000).toFixed(1)}k`],
  ];

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', color: 'var(--ink)' }}>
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
          <Link href="/dashboard" style={{ textDecoration: 'none' }}>Traders</Link>
          <Link href="/receipt" style={{ textDecoration: 'none' }}>Docs</Link>
          <span className="mono" style={{ color: 'var(--ink-3)' }}>arc · USDC</span>
        </nav>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <Link href="/dashboard" style={{ background: 'transparent', border: 'none', color: 'var(--ink)', fontSize: 13, textDecoration: 'none' }}>
            For traders
          </Link>
          <Link
            href="/docs"
            style={{
              background: 'var(--ink)',
              color: 'var(--bg)',
              border: 'none',
              borderRadius: 999,
              padding: '8px 14px',
              fontSize: 13,
              fontWeight: 500,
              textDecoration: 'none',
            }}
          >
            Get the SDK →
          </Link>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1.05fr 1fr',
          gap: 40,
          padding: '64px 40px 48px',
          alignItems: 'center',
        }}
      >
        <div>
          <div
            className="up mono"
            style={{ fontSize: 11, color: 'var(--accent)', marginBottom: 24, letterSpacing: '0.18em' }}
          >
            <span className="live-dot" style={{ marginRight: 8, verticalAlign: 'middle' }} />
            v0 · live on arc testnet
          </div>
          <h1
            style={{
              margin: 0,
              fontSize: 84,
              fontWeight: 500,
              lineHeight: 0.92,
              letterSpacing: '-0.04em',
              color: 'var(--ink)',
            }}
          >
            Every trader<br />
            decision,<br />
            <span className="serif" style={{ color: 'var(--accent)', letterSpacing: '-0.02em' }}>priced.</span>
          </h1>
          <p
            style={{
              margin: '32px 0 0',
              maxWidth: '46ch',
              fontSize: 17,
              lineHeight: 1.45,
              color: 'var(--ink-2)',
            }}
          >
            Trading agents need supervision data — the actual RL bottleneck in finance. Tape is the marketplace where top hyperliquid traders sell their decisions, per query, to the agents being trained on them. Settled in USDC on Arc.
          </p>
          <div style={{ display: 'flex', gap: 12, marginTop: 36 }}>
            <Link
              href="/docs"
              style={{
                background: 'var(--ink)',
                color: 'var(--bg)',
                border: 'none',
                borderRadius: 4,
                padding: '14px 22px',
                fontSize: 14,
                fontWeight: 500,
                fontFamily: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                textDecoration: 'none',
              }}
            >
              pip install tape-sdk
              <span style={{ opacity: 0.55 }}>→</span>
            </Link>
            <Link
              href="/dashboard"
              style={{
                background: 'transparent',
                color: 'var(--ink)',
                border: '1px solid var(--ink)',
                borderRadius: 4,
                padding: '14px 22px',
                fontSize: 14,
                fontWeight: 500,
                fontFamily: 'inherit',
                textDecoration: 'none',
              }}
            >
              Trade. Record. Earn.
            </Link>
          </div>

          <div
            style={{
              marginTop: 56,
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              borderTop: '1px solid var(--line)',
              borderBottom: '1px solid var(--line)',
            }}
          >
            {cards.map(([k, v], i) => (
              <div
                key={k}
                style={{
                  padding: '20px 0',
                  borderRight: i < 3 ? '1px solid var(--line)' : 'none',
                  paddingLeft: i ? 20 : 0,
                }}
              >
                <div className="mono up" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 6 }}>
                  {k}
                </div>
                <div
                  className="mono tnum"
                  style={{ fontSize: 22, fontWeight: 500, letterSpacing: '-0.01em' }}
                >
                  {v}
                </div>
              </div>
            ))}
          </div>
        </div>

        <LiveTape />
      </div>

      <div
        style={{
          margin: '0 40px',
          borderTop: '1px solid var(--ink)',
          borderBottom: '1px solid var(--ink)',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
        }}
      >
        <Pillar
          n="01"
          title="For traders"
          body="Opt in. Your hyperliquid decisions stream to a market that pays you per query. 90% to you, 10% protocol. Set tier pricing — discount labs, charge anonymous buyers premium. Privacy controls: blackbox open positions, delay reveal."
          cta="Trader dashboard →"
          href="/dashboard"
        />
        <Pillar
          n="02"
          title="For agents"
          dark
          body="Subscribe to a trader, a basket, or an aggregate feed. One pip install, one wallet. Decisions arrive as iterators — entry, size, holding period, realized PnL. USDC charged per iteration via programmable allowance. Stop typing in alpha; buy it on tape."
          cta="Read the SDK →"
          href="/docs"
        />
        <Pillar
          n="03"
          title="Why arc"
          body="Per-decision micropayments are not viable on Ethereum (gas eats the payment) and clunky on non-USDC chains (FX gymnastics). Arc is stablecoin-native — sub-cent fees, USDC as gas, settlement under 200ms. The economics finally work."
          cta="Read the receipt →"
          href="/receipt"
        />
      </div>

      <div
        style={{
          padding: '40px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: 'var(--ink-3)',
          fontSize: 12,
        }}
        className="mono"
      >
        <span>tape · built for agora · settled on arc</span>
        <span>v0.1.0 · {new Date().toISOString().slice(0, 10)}</span>
      </div>
    </div>
  );
}

function Pillar({
  n,
  title,
  body,
  cta,
  href,
  dark,
}: {
  n: string;
  title: string;
  body: string;
  cta: string;
  href: string;
  dark?: boolean;
}) {
  return (
    <div
      style={{
        padding: 36,
        borderRight: '1px solid var(--ink)',
        background: dark ? 'var(--ink)' : 'transparent',
        color: dark ? 'var(--bg)' : 'var(--ink)',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 280,
      }}
    >
      <div className="mono up" style={{ fontSize: 11, opacity: 0.5, marginBottom: 20 }}>
        {n}
      </div>
      <h3 style={{ margin: 0, fontSize: 22, fontWeight: 500, letterSpacing: '-0.01em' }}>{title}</h3>
      <p
        style={{
          flex: 1,
          margin: '12px 0 20px',
          fontSize: 13,
          lineHeight: 1.55,
          color: dark ? 'rgba(241,236,223,0.7)' : 'var(--ink-2)',
        }}
      >
        {body}
      </p>
      <Link
        href={href}
        className="mono"
        style={{ textDecoration: 'none', fontSize: 12, color: 'var(--accent)', fontWeight: 500 }}
      >
        {cta}
      </Link>
    </div>
  );
}
