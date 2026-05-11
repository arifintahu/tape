/**
 * USD formatter mirroring the design's `formatUSD`. Compact mode emits 'M' / 'k'.
 */
export function formatUSD(
  n: number,
  opts: { decimals?: number; compact?: boolean } = {},
): string {
  const { decimals = 2, compact = false } = opts;
  if (compact && Math.abs(n) >= 1_000) {
    if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
    if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  }
  return `$${n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function shortAddr(a: string, head = 6, tail = 4): string {
  if (!a) return '';
  return a.length <= head + tail ? a : `${a.slice(0, head)}…${a.slice(-tail)}`;
}

export function relativeTime(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86_400)}d`;
}
