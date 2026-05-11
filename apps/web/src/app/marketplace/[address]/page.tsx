import { notFound } from 'next/navigation';
import { MarketplaceProfile, type MarketplaceProfileProps } from '@/components/MarketplaceProfile';
import { api, ApiError, type TraderStat } from '@/lib/api';
import { SEED_TRADERS } from '@/lib/seed';

export const dynamic = 'force-dynamic';

interface RouteParams {
  params: Promise<{ address: string }>;
}

function fallbackTrader(address: string): TraderStat | null {
  // Render the page even when the listener is down — pulls a matching trader
  // from the bundled design seed so demo recordings don't break on infra hiccups.
  const seed = SEED_TRADERS.find((t) => t.addr.toLowerCase() === address.toLowerCase());
  if (!seed) return null;
  return {
    address: seed.addr,
    handle: seed.handle,
    decisions: seed.decisions30d,
    closed: Math.floor(seed.decisions30d * 0.78),
    win_rate: seed.winRate,
    sharpe: seed.sharpe,
    pnl_30d: seed.pnl30d,
    avg_size_usd: 240_000,
    focus: seed.focus,
    style: seed.style,
    accent_color: seed.accent,
    price_per_decision_usdc: seed.pricePerDecision,
    verified: seed.tier === 'verified',
  };
}

async function loadProfile(address: string): Promise<MarketplaceProfileProps['initial'] | null> {
  // Run the two fetches in parallel so a slow listener doesn't double the
  // first-paint latency.
  const [traderRes, decisionsRes] = await Promise.allSettled([
    api.trader(address),
    api.decisions(address, { limit: 8, preview: true }),
  ]);

  // Real 404 from the listener → we still don't render the page (the trader
  // genuinely doesn't exist). Any other failure (timeout, DNS, etc.) falls
  // back to the seed so the page stays demo-ready.
  if (traderRes.status === 'rejected') {
    if (traderRes.reason instanceof ApiError && traderRes.reason.status === 404) {
      return null;
    }
    const seed = fallbackTrader(address);
    if (!seed) return null;
    return { trader: seed, earned_usdc: 0, decisions: [] };
  }

  return {
    trader: traderRes.value.trader,
    earned_usdc: traderRes.value.earned_usdc,
    decisions: decisionsRes.status === 'fulfilled' ? decisionsRes.value.decisions : [],
  };
}

export default async function MarketplaceProfilePage({ params }: RouteParams) {
  const { address } = await params;
  const initial = await loadProfile(address.toLowerCase());
  if (!initial) notFound();
  return <MarketplaceProfile initial={initial} />;
}
