/**
 * Static seed data mirroring `plan/design/project/data.js` so the site can
 * render meaningful content offline. The listener API serves the canonical
 * version when reachable; this is the fallback.
 */

export interface SeedTrader {
  id: string;
  handle: string;
  addr: string;
  rank: number;
  focus: string[];
  style: string;
  pnl30d: number;
  winRate: number;
  sharpe: number;
  monthlyEarn: number;
  decisions30d: number;
  avgHold: string;
  tier: 'verified' | 'whitelisted';
  pricePerDecision: number;
  accent: string;
}

export const SEED_TRADERS: SeedTrader[] = [
  { id: 'HL-A1F2', handle: 'chameleon.eth', addr: '0xa1f2000000000000000000000000000000008e3c',
    rank: 1, focus: ['BTC', 'ETH'], style: 'momentum', pnl30d: 1_842_300, winRate: 64,
    sharpe: 2.81, monthlyEarn: 12_480, decisions30d: 1_247, avgHold: '4h 12m',
    tier: 'verified', pricePerDecision: 1.2, accent: '#B8794A' },
  { id: 'HL-B7E3', handle: 'shadowbook', addr: '0xb7e300000000000000000000000000000001a92',
    rank: 2, focus: ['HYPE', 'SOL'], style: 'mean-reversion', pnl30d: 1_126_800,
    winRate: 71, sharpe: 3.24, monthlyEarn: 9_120, decisions30d: 893, avgHold: '1h 47m',
    tier: 'verified', pricePerDecision: 1.5, accent: '#3F5D4D' },
  { id: 'HL-C2D8', handle: 'perpkid', addr: '0xc2d8000000000000000000000000000000005f17',
    rank: 3, focus: ['ETH', 'ARB', 'OP'], style: 'arbitrage', pnl30d: 968_400,
    winRate: 58, sharpe: 2.12, monthlyEarn: 7_340, decisions30d: 2_104, avgHold: '24m',
    tier: 'verified', pricePerDecision: 0.85, accent: '#7A4A2A' },
  { id: 'HL-D9A4', handle: 'the_alchemist', addr: '0xd9a400000000000000000000000000000000c081',
    rank: 4, focus: ['BTC', 'AVAX'], style: 'macro', pnl30d: 743_100, winRate: 52,
    sharpe: 1.94, monthlyEarn: 5_210, decisions30d: 412, avgHold: '2d 14h',
    tier: 'whitelisted', pricePerDecision: 2.0, accent: '#8E6A1F' },
  { id: 'HL-E3B7', handle: 'jane.hl', addr: '0xe3b70000000000000000000000000000000004d62',
    rank: 5, focus: ['DOGE', 'PEPE', 'WIF'], style: 'meme-rotation', pnl30d: 612_900,
    winRate: 47, sharpe: 1.71, monthlyEarn: 4_180, decisions30d: 3_284, avgHold: '11m',
    tier: 'verified', pricePerDecision: 0.45, accent: '#B8794A' },
  { id: 'HL-F8C1', handle: 'cracked.dev', addr: '0xf8c1000000000000000000000000000000009e35',
    rank: 6, focus: ['ETH', 'BTC'], style: 'liquidations', pnl30d: 528_400, winRate: 81,
    sharpe: 4.02, monthlyEarn: 3_940, decisions30d: 167, avgHold: '6h 33m',
    tier: 'whitelisted', pricePerDecision: 3.5, accent: '#3F5D4D' },
  { id: 'HL-G4H9', handle: 'midnight', addr: '0x4h90000000000000000000000000000000007b18',
    rank: 7, focus: ['SOL', 'JUP'], style: 'swing', pnl30d: 412_700, winRate: 56,
    sharpe: 1.88, monthlyEarn: 2_810, decisions30d: 521, avgHold: '8h 22m',
    tier: 'verified', pricePerDecision: 0.95, accent: '#7A4A2A' },
];

export interface SeedDecision {
  ts: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  size: number;
  lev: number;
  entry: number;
  pnl: number | null;
  status: 'open' | 'closed';
  trader: string;
}

export const SEED_DECISIONS: SeedDecision[] = [
  { ts: '14:32:08', symbol: 'BTC-PERP', side: 'LONG', size: 240_000, lev: 5, entry: 67_482.5, pnl: null, status: 'open', trader: 'HL-A1F2' },
  { ts: '14:31:54', symbol: 'HYPE-PERP', side: 'SHORT', size: 87_500, lev: 3, entry: 28.41, pnl: null, status: 'open', trader: 'HL-B7E3' },
  { ts: '14:31:22', symbol: 'ETH-PERP', side: 'LONG', size: 158_000, lev: 4, entry: 3_812.04, pnl: 4_280, status: 'closed', trader: 'HL-C2D8' },
  { ts: '14:30:47', symbol: 'SOL-PERP', side: 'LONG', size: 64_200, lev: 8, entry: 184.92, pnl: -812, status: 'closed', trader: 'HL-E3B7' },
  { ts: '14:30:11', symbol: 'BTC-PERP', side: 'SHORT', size: 412_000, lev: 2, entry: 67_501.2, pnl: null, status: 'open', trader: 'HL-F8C1' },
  { ts: '14:29:34', symbol: 'ARB-PERP', side: 'LONG', size: 41_800, lev: 6, entry: 0.7421, pnl: 318, status: 'closed', trader: 'HL-C2D8' },
  { ts: '14:28:51', symbol: 'AVAX-PERP', side: 'LONG', size: 92_400, lev: 4, entry: 38.14, pnl: 1_240, status: 'closed', trader: 'HL-D9A4' },
  { ts: '14:28:09', symbol: 'DOGE-PERP', side: 'SHORT', size: 28_100, lev: 10, entry: 0.1842, pnl: null, status: 'open', trader: 'HL-E3B7' },
  { ts: '14:27:33', symbol: 'ETH-PERP', side: 'LONG', size: 320_000, lev: 3, entry: 3_810.18, pnl: 7_120, status: 'closed', trader: 'HL-A1F2' },
];

export interface SeedBuyer {
  id: string;
  label: string;
  tier: string;
  spend30d: number;
  queries: number;
  color: string;
}

export const SEED_BUYERS: SeedBuyer[] = [
  { id: '0x7Aa1...c92F', label: 'Anthropic Forecasting',     tier: 'verified-lab',  spend30d: 4_280.5, queries: 18_420, color: '#3F5D4D' },
  { id: '0x4F2c...b13e', label: 'Jane Street Quant Sandbox', tier: 'verified-fund', spend30d: 3_120,   queries: 11_240, color: '#7A4A2A' },
  { id: '0x9Ed8...7a04', label: 'unverified',                tier: 'anonymous',     spend30d: 1_840.75, queries:  4_218, color: '#8E6A1F' },
  { id: '0x2Bb7...51f8', label: 'tradingagents-rl/v0.4',     tier: 'oss-research',  spend30d:   980.2,  queries:  9_128, color: '#B8794A' },
  { id: '0x1Fc4...e803', label: 'unverified',                tier: 'anonymous',     spend30d:   612.4,  queries:  1_840, color: '#8B3A2A' },
];
