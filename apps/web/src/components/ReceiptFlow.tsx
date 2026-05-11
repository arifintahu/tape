export function ReceiptFlow() {
  return (
    <div style={{ background: 'var(--bg)', minHeight: '100%', padding: '40px 48px', color: 'var(--ink)' }}>
      <div className="up mono" style={{ fontSize: 10, color: 'var(--accent)', letterSpacing: '0.18em', marginBottom: 8 }}>
        ON-CHAIN · the receipt
      </div>
      <h1 style={{ margin: 0, fontSize: 36, fontWeight: 500, letterSpacing: '-0.02em' }}>
        One decision. <span className="serif" style={{ color: 'var(--accent)' }}>One settlement.</span>
      </h1>
      <p style={{ marginTop: 12, maxWidth: '64ch', fontSize: 14, lineHeight: 1.55, color: 'var(--ink-2)' }}>
        Every query is a real Arc transaction. Hash pinned to <span className="mono">DecisionPointer</span>, payment
        routed 90/10 by <span className="mono">PaymentRouter</span>, buyer attribution emitted by{' '}
        <span className="mono">AccessGate</span>. Fees are sub-cent. Settlement under 200ms.
      </p>

      <div style={{ marginTop: 36, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <div
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            borderRadius: 4,
            overflow: 'hidden',
          }}
        >
          <div
            className="mono"
            style={{
              padding: '12px 16px',
              borderBottom: '1px solid var(--line)',
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>arc tx · 0x9f3a…c071</span>
            <span style={{ fontSize: 11, color: 'var(--positive)' }}>
              <span className="live-dot" style={{ marginRight: 6 }} /> confirmed · 142ms
            </span>
          </div>
          <div className="mono tnum" style={{ padding: '20px 16px' }}>
            <Step c="var(--accent)" label="01" title="AccessGate.requestDecision()" sub="buyer 0x7Aa1...c92F · trader HL-A1F2" />
            <Step c="var(--accent)" label="02" title="USDC.transferFrom()" sub="−$1.20 from buyer allowance" />
            <Step c="var(--accent)" label="03" title="PaymentRouter.split(1.20)" sub="→ $1.08 trader · $0.12 protocol" />
            <Step c="var(--positive)" label="04" title="DecisionPointer.read(0xa1f2…)" sub="hash matched · backend served" last />
          </div>
        </div>

        <div
          style={{
            background: '#0E0B07',
            color: '#F1ECDF',
            borderRadius: 4,
            fontFamily: 'JetBrains Mono, monospace',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '12px 16px',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              fontSize: 11,
              opacity: 0.55,
            }}
          >
            events · block 18,402,917
          </div>
          <div style={{ padding: 16, fontSize: 11, lineHeight: 1.7 }}>
            {[
              ['Transfer', 'USDC', 'buyer→router · 1.20'],
              ['SplitPaid', 'PaymentRouter', 'trader 1.08 · proto 0.12'],
              ['DecisionAccessed', 'AccessGate', 'buyer · trader · hash'],
              ['Pinned', 'DecisionPointer', '0xa1f2…00b3'],
            ].map(([n, c, p], i) => (
              <div
                key={i}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '160px 160px 1fr',
                  padding: '4px 0',
                  borderBottom: i < 3 ? '1px dashed rgba(255,255,255,0.06)' : 'none',
                }}
              >
                <span style={{ color: '#D38A55' }}>{n}</span>
                <span style={{ color: '#9DC4AC' }}>{c}</span>
                <span style={{ opacity: 0.6 }}>{p}</span>
              </div>
            ))}
            <div
              style={{
                marginTop: 14,
                padding: 10,
                background: 'rgba(211,138,85,0.08)',
                borderRadius: 2,
              }}
            >
              <span style={{ color: '#D38A55' }}>fee</span>
              <span style={{ opacity: 0.7 }}> = 0.0008 USDC</span>
              <span style={{ opacity: 0.4, marginLeft: 12 }}>(~$0.0008)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Step({ c, label, title, sub, last }: { c: string; label: string; title: string; sub: string; last?: boolean }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '32px 1fr', gap: 12, paddingBottom: last ? 0 : 16 }}>
      <div style={{ position: 'relative' }}>
        <div
          style={{
            width: 22,
            height: 22,
            borderRadius: 2,
            background: c,
            color: 'var(--bg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 10,
            fontWeight: 600,
          }}
        >
          {label}
        </div>
        {!last && <div style={{ position: 'absolute', left: 11, top: 26, bottom: -10, width: 1, background: 'var(--line)' }} />}
      </div>
      <div>
        <div style={{ fontSize: 13, color: 'var(--ink)' }}>{title}</div>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 3 }}>{sub}</div>
      </div>
    </div>
  );
}
