'use client';

import { useEffect, useMemo, useState } from 'react';

const N = 80;

export function RLDemo() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => (x + 1) % N), 80);
    return () => clearInterval(t);
  }, []);

  const { baseline, tape } = useMemo(() => {
    const b: number[] = [];
    const p: number[] = [];
    let bv = 100;
    let pv = 100;
    // Deterministic curves so the SSR/CSR mismatch warning doesn't fire.
    for (let i = 0; i < N; i++) {
      bv += Math.sin(i * 0.6) * 0.4 - 0.05 + (Math.sin(i * 1.7) * 0.3);
      pv += Math.sin(i * 0.4) * 0.3 + 0.42 + (Math.sin(i * 0.9) * 0.15);
      b.push(bv);
      p.push(pv);
    }
    return { baseline: b, tape: p };
  }, []);

  const w = 520;
  const h = 220;
  const max = Math.max(...baseline, ...tape) + 4;
  const min = Math.min(...baseline, ...tape) - 4;
  const toPath = (arr: number[], lim: number) =>
    arr
      .slice(0, lim)
      .map((v, i) => {
        const x = (i / (N - 1)) * w;
        const y = h - ((v - min) / (max - min)) * h;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  const baseEnd = baseline[Math.max(0, tick - 1)] ?? 100;
  const tapeEnd = tape[Math.max(0, tick - 1)] ?? 100;

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100%', padding: 0, color: 'var(--ink)' }}>
      <div
        style={{
          padding: '32px 48px 20px',
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--line)',
        }}
      >
        <div>
          <div className="up mono" style={{ fontSize: 10, color: 'var(--accent)', letterSpacing: '0.18em', marginBottom: 8 }}>
            DEMO · the RL lift
          </div>
          <h1 style={{ margin: 0, fontSize: 36, fontWeight: 500, letterSpacing: '-0.02em' }}>
            Same agent. Same hyperparams. <span className="serif" style={{ color: 'var(--accent)' }}>Tape data.</span>
          </h1>
        </div>
        <div className="mono" style={{ fontSize: 11, color: 'var(--ink-3)' }}>
          <span className="live-dot" style={{ marginRight: 6 }} />
          training, t={tick}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, background: 'var(--line)' }}>
        <AgentPanel
          title="Agent A · no supervision"
          tag="baseline"
          equity={baseEnd}
          color="var(--ink-2)"
          dashed
          path={toPath(baseline, tick)}
          w={w}
          h={h}
          stats={[
            ['Sharpe', '0.31'],
            ['Win %', '46.2'],
            ['Max DD', '−18.4%'],
          ]}
        />
        <AgentPanel
          title="Agent B · trained on tape"
          tag="tape"
          equity={tapeEnd}
          color="var(--accent)"
          path={toPath(tape, tick)}
          w={w}
          h={h}
          highlight
          stats={[
            ['Sharpe', '2.41'],
            ['Win %', '68.4'],
            ['Max DD', '−4.7%'],
          ]}
        />
      </div>

      <div
        style={{
          padding: '24px 48px',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 24,
          background: 'var(--ink)',
          color: 'var(--bg)',
        }}
      >
        {[
          ['Sharpe lift', '+2.10'],
          ['Win-rate lift', '+22.2pp'],
          ['Drawdown reduction', '−13.7pp'],
          ['Spent on tape', '$48.20'],
        ].map(([k, v], i) => (
          <div
            key={k}
            style={{
              paddingLeft: i ? 24 : 0,
              borderLeft: i ? '1px solid rgba(241,236,223,0.12)' : 'none',
            }}
          >
            <div className="mono up" style={{ fontSize: 9, opacity: 0.55, marginBottom: 6 }}>
              {k}
            </div>
            <div
              className="mono tnum"
              style={{ fontSize: 26, fontWeight: 500, letterSpacing: '-0.01em', color: 'var(--accent)' }}
            >
              {v}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AgentPanel({
  title,
  tag,
  equity,
  color,
  dashed,
  path,
  w,
  h,
  stats,
  highlight,
}: {
  title: string;
  tag: string;
  equity: number;
  color: string;
  dashed?: boolean;
  path: string;
  w: number;
  h: number;
  stats: [string, string][];
  highlight?: boolean;
}) {
  return (
    <div style={{ background: 'var(--surface)', padding: '28px 32px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 500 }}>{title}</h3>
        <span
          className="mono up"
          style={{
            fontSize: 9,
            padding: '2px 7px',
            borderRadius: 2,
            background: highlight ? 'var(--accent)' : 'var(--surface-2)',
            color: highlight ? 'var(--bg)' : 'var(--ink-3)',
            letterSpacing: '0.16em',
          }}
        >
          {tag}
        </span>
      </div>
      <div className="mono tnum" style={{ fontSize: 36, fontWeight: 500, letterSpacing: '-0.02em', color, marginTop: 12 }}>
        {equity.toFixed(2)} <span style={{ fontSize: 14, color: 'var(--ink-3)' }}>USDC</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} style={{ display: 'block', marginTop: 16 }}>
        {[0, 0.25, 0.5, 0.75, 1].map((g) => (
          <line key={g} x1={0} x2={w} y1={g * h} y2={g * h} stroke="var(--line)" strokeWidth="1" />
        ))}
        <path
          d={path}
          stroke={color}
          strokeWidth="1.6"
          fill="none"
          strokeDasharray={dashed ? '3 3' : 'none'}
          strokeLinecap="round"
        />
      </svg>
      <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        {stats.map(([k, v]) => (
          <div key={k}>
            <div className="mono up" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 4 }}>
              {k}
            </div>
            <div className="mono tnum" style={{ fontSize: 16, fontWeight: 500 }}>
              {v}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
