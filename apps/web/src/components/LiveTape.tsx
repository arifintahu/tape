'use client';

import { useEffect, useState } from 'react';
import { SEED_DECISIONS } from '@/lib/seed';
import { formatUSD } from '@/lib/format';

export function LiveTape() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1400);
    return () => clearInterval(t);
  }, []);
  const visible = Array.from({ length: 6 }, (_, i) => SEED_DECISIONS[(tick + i) % SEED_DECISIONS.length]);

  return (
    <div
      style={{
        background: 'var(--ink)',
        color: 'var(--bg)',
        borderRadius: 6,
        overflow: 'hidden',
        boxShadow: '0 24px 60px rgba(0,0,0,0.18)',
        fontFamily: 'JetBrains Mono, monospace',
      }}
    >
      <div
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="live-dot" />
          <span className="up" style={{ fontSize: 10, opacity: 0.65 }}>live · the tape</span>
        </div>
        <span className="up" style={{ fontSize: 10, opacity: 0.45 }}>arc/usdc</span>
      </div>
      <div style={{ padding: '8px 0', fontSize: 12 }}>
        {visible.map((d, i) => {
          const isLong = d.side === 'LONG';
          const fade = 1 - i * 0.13;
          return (
            <div
              key={`${tick}-${i}`}
              style={{
                display: 'grid',
                gridTemplateColumns: '64px 64px 1fr auto auto',
                alignItems: 'center',
                gap: 10,
                padding: '7px 16px',
                opacity: fade,
                borderLeft: i === 0 ? '2px solid var(--accent)' : '2px solid transparent',
              }}
            >
              <span style={{ opacity: 0.5 }}>{d.ts}</span>
              <span style={{ color: isLong ? '#9DC4AC' : '#E29B85', fontWeight: 600 }}>{d.side}</span>
              <span>
                {d.symbol} <span style={{ opacity: 0.45 }}>{d.lev}x</span>
              </span>
              <span style={{ opacity: 0.7 }}>{formatUSD(d.size, { decimals: 0, compact: true })}</span>
              <span style={{ color: '#D38A55', opacity: 0.85 }}>
                ${(0.85 + ((tick + i) * 37) % 100 / 100 * 1.5).toFixed(2)}
              </span>
            </div>
          );
        })}
      </div>
      <div
        style={{
          padding: '10px 16px',
          borderTop: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 10,
          opacity: 0.5,
        }}
      >
        <span>last hr · 218 decisions · $182.40 paid out</span>
        <span>↗ tape.live/HL-A1F2</span>
      </div>
    </div>
  );
}
