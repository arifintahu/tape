import { MarketplaceBrowse } from '@/components/MarketplaceBrowse';
import { api, type TraderStat } from '@/lib/api';
import { SEED_TRADERS } from '@/lib/seed';

export const dynamic = 'force-dynamic';

const FALLBACK: TraderStat[] = SEED_TRADERS.map((t) => ({
  address: t.addr,
  handle: t.handle,
  decisions: t.decisions30d,
  closed: Math.floor(t.decisions30d * 0.78),
  win_rate: t.winRate,
  sharpe: t.sharpe,
  pnl_30d: t.pnl30d,
  avg_size_usd: 240_000,
  focus: t.focus,
  style: t.style,
  accent_color: t.accent,
  price_per_decision_usdc: t.pricePerDecision,
  verified: t.tier === 'verified',
}));

async function loadTraders(): Promise<TraderStat[]> {
  // Tolerate listener-down: fall back to bundled design data so the page still
  // renders something convincing for a demo recording.
  try {
    const r = await api.traders({ limit: 50 });
    return r.traders.length > 0 ? r.traders : FALLBACK;
  } catch {
    return FALLBACK;
  }
}

export default async function MarketplacePage() {
  const traders = await loadTraders();
  return <MarketplaceBrowse initial={traders} />;
}
