'use client';

import { useEffect, useState } from 'react';
import { SEED_DECISIONS, type SeedDecision } from '@/lib/seed';
import { formatUSD } from '@/lib/format';

// ─── topic dispatch ───────────────────────────────────────────────────────
type Topic =
  | 'quickstart'
  | 'auth'
  | 'allowance'
  | 'subscribe'
  | 'basket'
  | 'aggregate'
  | 'webhooks'
  | 'schema'
  | 'pricing'
  | 'errors';

const NAV: { label: string; section: string; items: { id: Topic; label: string }[] }[] = [
  {
    label: 'GET STARTED',
    section: 'getting-started',
    items: [
      { id: 'quickstart', label: 'Quickstart' },
      { id: 'auth', label: 'Authentication' },
      { id: 'allowance', label: 'USDC allowance' },
    ],
  },
  {
    label: 'STREAMS',
    section: 'streams',
    items: [
      { id: 'subscribe', label: 'tape.subscribe' },
      { id: 'basket', label: 'tape.basket' },
      { id: 'aggregate', label: 'tape.aggregate' },
      { id: 'webhooks', label: 'Webhooks' },
    ],
  },
  {
    label: 'REFERENCE',
    section: 'reference',
    items: [
      { id: 'schema', label: 'Decision schema' },
      { id: 'pricing', label: 'Pricing tiers' },
      { id: 'errors', label: 'Errors' },
    ],
  },
];

const EYEBROW: Record<Topic, string> = {
  quickstart: 'QUICKSTART',
  auth: 'AUTHENTICATION',
  allowance: 'USDC ALLOWANCE',
  subscribe: 'TAPE.SUBSCRIBE',
  basket: 'TAPE.BASKET',
  aggregate: 'TAPE.AGGREGATE',
  webhooks: 'WEBHOOKS',
  schema: 'DECISION SCHEMA',
  pricing: 'PRICING TIERS',
  errors: 'ERRORS',
};


export function SDKView() {
  const [topic, setTopic] = useState<Topic>('quickstart');

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '320px 1fr',
        minHeight: '100vh',
        background: '#0E0B07',
        color: '#F1ECDF',
        fontFamily: 'JetBrains Mono, monospace',
      }}
    >
      <Sidebar current={topic} onSelect={setTopic} />

      <div style={{ overflow: 'auto', padding: '40px 48px' }}>
        <div className="mono up" style={{ fontSize: 10, color: '#D38A55', marginBottom: 8, letterSpacing: '0.18em' }}>
          {EYEBROW[topic]}
        </div>
        {topic === 'quickstart' && <Quickstart />}
        {topic === 'auth' && <AuthDoc />}
        {topic === 'allowance' && <AllowanceDoc />}
        {topic === 'subscribe' && <SubscribeDoc />}
        {topic === 'basket' && <BasketDoc />}
        {topic === 'aggregate' && <AggregateDoc />}
        {topic === 'webhooks' && <WebhooksDoc />}
        {topic === 'schema' && <SchemaDoc />}
        {topic === 'pricing' && <PricingDoc />}
        {topic === 'errors' && <ErrorsDoc />}
      </div>
    </div>
  );
}

// ─── sidebar ──────────────────────────────────────────────────────────────

function Sidebar({ current, onSelect }: { current: Topic; onSelect: (t: Topic) => void }) {
  return (
    <div
      style={{
        borderRight: '1px solid rgba(255,255,255,0.08)',
        padding: '24px 20px',
        display: 'flex',
        flexDirection: 'column',
        position: 'sticky',
        top: 0,
        height: '100vh',
      }}
    >
      <span className="wordmark" style={{ fontSize: 20, color: '#F1ECDF' }}>
        tape<span style={{ color: '#D38A55' }}>.</span>
      </span>
      <div style={{ marginTop: 4, fontSize: 10, opacity: 0.45 }}>sdk · v0.1.0</div>

      {NAV.map((section) => (
        <SideSection key={section.label} label={section.label}>
          {section.items.map((item) => (
            <SideItem
              key={item.id}
              active={current === item.id}
              onClick={() => onSelect(item.id)}
            >
              {item.label}
            </SideItem>
          ))}
        </SideSection>
      ))}

      <div style={{ marginTop: 'auto', paddingTop: 24, fontSize: 10, opacity: 0.45 }}>
        <div>arc network · usdc</div>
        <div style={{ marginTop: 4 }}>0xBuyer...c92F</div>
      </div>
    </div>
  );
}

function SideSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 24 }}>
      <div style={{ fontSize: 9, opacity: 0.4, letterSpacing: '0.18em', marginBottom: 8 }}>{label}</div>
      {children}
    </div>
  );
}

function SideItem({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'block',
        width: '100%',
        textAlign: 'left',
        padding: '4px 0 4px 8px',
        marginLeft: -10,
        fontSize: 12,
        fontFamily: 'inherit',
        color: active ? '#D38A55' : 'rgba(241,236,223,0.7)',
        borderLeft: active ? '2px solid #D38A55' : '2px solid transparent',
        background: 'transparent',
        cursor: 'pointer',
      }}
      onMouseEnter={(e) => {
        if (!active) e.currentTarget.style.color = '#F1ECDF';
      }}
      onMouseLeave={(e) => {
        if (!active) e.currentTarget.style.color = 'rgba(241,236,223,0.7)';
      }}
    >
      {children}
    </button>
  );
}

// ─── shared content primitives ────────────────────────────────────────────

function H1({ children }: { children: React.ReactNode }) {
  return (
    <h1
      style={{
        margin: 0,
        fontSize: 40,
        fontWeight: 500,
        letterSpacing: '-0.02em',
        lineHeight: 1.05,
        fontFamily: 'Geist, sans-serif',
      }}
    >
      {children}
    </h1>
  );
}

function H2({ children }: { children: React.ReactNode }) {
  return (
    <h2
      style={{
        margin: '32px 0 12px',
        fontSize: 18,
        fontWeight: 500,
        fontFamily: 'Geist, sans-serif',
      }}
    >
      {children}
    </h2>
  );
}

function P({ children, max = 64 }: { children: React.ReactNode; max?: number }) {
  return (
    <p
      style={{
        marginTop: 14,
        maxWidth: `${max}ch`,
        fontSize: 14,
        lineHeight: 1.6,
        color: 'rgba(241,236,223,0.7)',
        fontFamily: 'Geist, sans-serif',
      }}
    >
      {children}
    </p>
  );
}

function Italic({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ fontFamily: 'Instrument Serif, serif', fontStyle: 'italic', color: '#D38A55' }}>
      {children}
    </span>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code
      style={{
        background: 'rgba(255,255,255,0.06)',
        padding: '1px 6px',
        borderRadius: 3,
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: '0.9em',
        color: '#D38A55',
      }}
    >
      {children}
    </code>
  );
}

function CodeFrame({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        marginTop: 18,
        background: '#1A1410',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 4,
        overflow: 'hidden',
      }}
    >
      {title && (
        <div
          style={{
            padding: '8px 14px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 10,
            color: 'rgba(241,236,223,0.5)',
          }}
        >
          <span>{title}</span>
          <span>copy</span>
        </div>
      )}
      <pre
        style={{
          margin: 0,
          padding: '16px 18px',
          fontSize: 12,
          lineHeight: 1.7,
          fontFamily: 'JetBrains Mono, monospace',
          whiteSpace: 'pre',
          overflowX: 'auto',
        }}
      >
        {children}
      </pre>
    </div>
  );
}

function Row({
  k,
  v,
  doc,
  i,
  last,
}: {
  k: string;
  v: string;
  doc?: string | null;
  i: number;
  last: boolean;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '180px 160px 1fr',
        padding: '10px 16px',
        fontSize: 12,
        borderBottom: last ? 'none' : '1px solid rgba(255,255,255,0.06)',
        background: i % 2 ? 'rgba(255,255,255,0.015)' : 'transparent',
      }}
    >
      <span style={{ color: '#D38A55' }}>{k}</span>
      <span style={{ color: '#A89F8C' }}>{v}</span>
      <span style={{ opacity: 0.5, fontFamily: 'Geist, sans-serif' }}>{doc ?? '—'}</span>
    </div>
  );
}

// ─── topic: quickstart ────────────────────────────────────────────────────

function Quickstart() {
  const [running, setRunning] = useState(true);
  const [lines, setLines] = useState<{ ts: string; d: SeedDecision; cost: number; charge: string }[]>([]);
  const [spent, setSpent] = useState(2.4);
  const [received, setReceived] = useState(2);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const d = SEED_DECISIONS[Math.floor(Math.random() * SEED_DECISIONS.length)];
      const cost = 1.2;
      setLines((L) =>
        [
          { ts: new Date().toISOString().slice(11, 19), d, cost, charge: 'tx_' + Math.random().toString(36).slice(2, 10) },
          ...L,
        ].slice(0, 8),
      );
      setSpent((s) => s + cost);
      setReceived((r) => r + 1);
    }, 1700);
    return () => clearInterval(t);
  }, [running]);

  return (
    <>
      <H1>
        Buy a trader's decisions <Italic>per query.</Italic>
      </H1>
      <P>
        One iterator. One USDC allowance. Decisions arrive with full semantics — entry, size, holding period,
        realized PnL — and your wallet is charged per item under a programmable allowance you control. No
        subscriptions, no plans. Pay for the alpha you actually consume.
      </P>

      <div style={{ marginTop: 36, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <CodeBlockQuickstart />
        <RunPanel running={running} setRunning={setRunning} lines={lines} spent={spent} received={received} />
      </div>
    </>
  );
}

function CodeBlockQuickstart() {
  return (
    <CodeFrame title="quickstart.py">
      <span style={{ color: '#7B6F5C' }}># install &amp; connect</span>
      {'\n'}
      <span style={{ color: '#A89F8C' }}>$ pip install tape-sdk</span>
      {'\n'}
      <span style={{ color: '#A89F8C' }}>$ tape auth --wallet 0xBuyer...c92F</span>
      {'\n\n'}
      <span style={{ color: '#7B6F5C' }}># subscribe to a trader</span>
      {'\n'}
      <span style={{ color: '#D38A55' }}>import</span> tape
      {'\n\n'}
      stream = <span style={{ color: '#9DC4AC' }}>tape.subscribe(</span>
      {'\n'}
      {'    '}trader_addr=<span style={{ color: '#9DC4AC' }}>"0xa1f2...8e3c"</span>,
      {'\n'}
      {'    '}max_per_query=<span style={{ color: '#9DC4AC' }}>1.50</span>,
      {'\n'}
      {'    '}delay_tolerance=<span style={{ color: '#9DC4AC' }}>"realtime"</span>,
      {'\n'}
      )
      {'\n\n'}
      <span style={{ color: '#D38A55' }}>for</span> decision <span style={{ color: '#D38A55' }}>in</span>{' '}
      stream:
      {'\n'}
      {'    '}<span style={{ color: '#9DC4AC' }}>agent.observe(decision)</span>
      {'\n'}
      {'    '}<span style={{ color: '#9DC4AC' }}>replay_buffer.add(decision)</span>
      {'\n'}
      {'    '}<span style={{ color: '#7B6F5C' }}># usdc auto-charged via arc</span>
    </CodeFrame>
  );
}

// ─── topic: authentication ────────────────────────────────────────────────

function AuthDoc() {
  return (
    <>
      <H1>
        Authenticate <Italic>once.</Italic>
      </H1>
      <P>
        The SDK reads your wallet from the env. <Code>tape auth</Code> prints the
        env-var block you should export; the actual key never leaves your shell history.
        Demo mode skips chain calls entirely so you can run the SDK against a
        local listener with no wallet at all.
      </P>

      <H2>Set the env</H2>
      <CodeFrame title="bash">
        <span style={{ color: '#7B6F5C' }}># inspect what to set</span>
        {'\n'}
        <span style={{ color: '#A89F8C' }}>$ tape auth --wallet 0xBuyer...c92F --rpc https://rpc.arc.network</span>
        {'\n\n'}
        <span style={{ color: '#A89F8C' }}>$ export TAPE_API_URL=http://localhost:8000</span>
        {'\n'}
        <span style={{ color: '#A89F8C' }}>$ export ARC_RPC_URL=https://rpc.arc.network</span>
        {'\n'}
        <span style={{ color: '#A89F8C' }}>$ export TAPE_BUYER_PRIVATE_KEY=0x...</span>
        {'\n'}
        <span style={{ color: '#A89F8C' }}>$ export TAPE_BUYER_USDC_ALLOWANCE=50</span>
        {'\n'}
        <span style={{ color: '#A89F8C' }}>$ export TAPE_DEMO_MODE=0   </span>
        <span style={{ color: '#7B6F5C' }}># 1 = bypass chain, useful for local dev</span>
      </CodeFrame>

      <H2>Three modes</H2>
      <P max={66}>
        <Code>TAPE_DEMO_MODE=1</Code> — listener seeds 1,400 decisions, no chain calls. <em>Default.</em>
        <br />
        <Code>TAPE_DEMO_MODE=0</Code> + RPC + private key — live mode. The SDK signs <Code>AccessGate.requestDecision()</Code> per query.
        <br />
        Webhook mode (push, not pull) is on the roadmap — see Webhooks.
      </P>
    </>
  );
}

// ─── topic: usdc allowance ────────────────────────────────────────────────

function AllowanceDoc() {
  return (
    <>
      <H1>
        One approval. <Italic>Many queries.</Italic>
      </H1>
      <P>
        Per-query approvals are clunky and gas-heavy. Tape uses a programmable
        USDC allowance: you authorize <Code>PaymentRouter</Code> for a budget once,
        then <Code>AccessGate.requestDecision()</Code> pulls inside that budget on
        every iteration. Top up by raising the allowance, or revoke by setting it to 0.
      </P>

      <H2>How it works</H2>
      <P max={66}>
        On the first <Code>tape.subscribe()</Code> call, the SDK reads your current
        USDC allowance for <Code>PaymentRouter</Code>. If it's below{' '}
        <Code>TAPE_BUYER_USDC_ALLOWANCE</Code> (default 50), it submits one{' '}
        <Code>USDC.approve(router, target)</Code> tx and waits for the receipt.
        After that, every decision is one <Code>AccessGate.requestDecision()</Code>{' '}
        call — no more approvals.
      </P>

      <CodeFrame title="python">
        <span style={{ color: '#D38A55' }}>from</span> tape.wallet{' '}
        <span style={{ color: '#D38A55' }}>import</span> BuyerWallet, ChainConfig
        {'\n\n'}
        wallet = BuyerWallet(private_key, ChainConfig.from_env())
        {'\n'}
        wallet.usdc_balance(){'  '}<span style={{ color: '#7B6F5C' }}># current USDC, in human units</span>
        {'\n'}
        wallet.allowance(){'    '}<span style={{ color: '#7B6F5C' }}># router's spend cap, in human units</span>
        {'\n'}
        wallet.ensure_allowance(<span style={{ color: '#9DC4AC' }}>100.0</span>){'  '}
        <span style={{ color: '#7B6F5C' }}># top-up to 100 USDC (no-op if already higher)</span>
      </CodeFrame>

      <H2>Revoke</H2>
      <P max={66}>
        <Code>wallet.usdc.functions.approve(router, 0).transact(...)</Code>. Done.
        Future <Code>requestDecision()</Code> calls will revert with{' '}
        <Code>ERC20InsufficientAllowance</Code>; the iterator surfaces this as{' '}
        <Code>ApiError(status=402)</Code>.
      </P>
    </>
  );
}

// ─── topic: tape.subscribe ────────────────────────────────────────────────

function SubscribeDoc() {
  return (
    <>
      <H1>
        Subscribe to <Italic>one</Italic> trader.
      </H1>
      <P>
        Returns a <Code>DecisionStream</Code> — a Python iterator that yields{' '}
        <Code>Decision</Code> objects and charges USDC per item.
      </P>

      <H2>Signature</H2>
      <CodeFrame title="python">
        <span style={{ color: '#D38A55' }}>def</span>{' '}
        <span style={{ color: '#9DC4AC' }}>subscribe</span>(
        {'\n'}
        {'    '}trader_addr: <span style={{ color: '#A89F8C' }}>str</span>,
        {'\n'}
        {'    '}max_per_query: <span style={{ color: '#A89F8C' }}>float</span> ={' '}
        <span style={{ color: '#9DC4AC' }}>2.0</span>,
        {'\n'}
        {'    '}delay_tolerance: <span style={{ color: '#A89F8C' }}>'realtime' | '1m' | '5m' | '1h' | '1d'</span> ={' '}
        <span style={{ color: '#9DC4AC' }}>'realtime'</span>,
        {'\n'}) -&gt; <span style={{ color: '#A89F8C' }}>DecisionStream</span>
      </CodeFrame>

      <H2>Live counters</H2>
      <P max={66}>
        <Code>stream.spent_usdc</Code> and <Code>stream.received_count</Code> tick on
        every yield. Use them to drive a progress bar or stop early.
      </P>

      <CodeFrame title="example.py">
        stream = tape.<span style={{ color: '#9DC4AC' }}>subscribe</span>(<span style={{ color: '#9DC4AC' }}>"0xa1f2…"</span>, max_per_query=<span style={{ color: '#9DC4AC' }}>1.50</span>)
        {'\n\n'}
        <span style={{ color: '#D38A55' }}>for</span> d <span style={{ color: '#D38A55' }}>in</span> stream:
        {'\n'}
        {'    '}agent.<span style={{ color: '#9DC4AC' }}>observe</span>(d)
        {'\n'}
        {'    '}<span style={{ color: '#D38A55' }}>if</span> stream.received_count &gt;={' '}
        <span style={{ color: '#9DC4AC' }}>1000</span>:
        {'\n'}
        {'        '}<span style={{ color: '#D38A55' }}>break</span>
        {'\n\n'}
        <span style={{ color: '#D38A55' }}>print</span>(<span style={{ color: '#9DC4AC' }}>f"spent ${'{stream.spent_usdc:.2f}'}"</span>)
      </CodeFrame>
    </>
  );
}

// ─── topic: tape.basket ───────────────────────────────────────────────────

function BasketDoc() {
  return (
    <>
      <H1>
        Subscribe to <Italic>many</Italic> traders, interleaved.
      </H1>
      <P>
        <Code>tape.basket(addrs)</Code> returns a single iterator that yields decisions
        across every address in the list, in the order they happen. Useful when you want
        diverse supervision without managing N separate streams.
      </P>

      <H2>Signature</H2>
      <CodeFrame title="python">
        <span style={{ color: '#D38A55' }}>def</span>{' '}
        <span style={{ color: '#9DC4AC' }}>basket</span>(
        {'\n'}
        {'    '}trader_addrs: <span style={{ color: '#A89F8C' }}>list[str]</span>,
        {'\n'}
        {'    '}max_per_query: <span style={{ color: '#A89F8C' }}>float</span> ={' '}
        <span style={{ color: '#9DC4AC' }}>2.0</span>,
        {'\n'}
        {'    '}delay_tolerance: <span style={{ color: '#A89F8C' }}>DelayTolerance</span> ={' '}
        <span style={{ color: '#9DC4AC' }}>'realtime'</span>,
        {'\n'}) -&gt; <span style={{ color: '#A89F8C' }}>DecisionStream</span>
      </CodeFrame>

      <CodeFrame title="example.py">
        addrs = [<span style={{ color: '#9DC4AC' }}>"0xa1f2…"</span>, <span style={{ color: '#9DC4AC' }}>"0xb7e3…"</span>, <span style={{ color: '#9DC4AC' }}>"0xc2d8…"</span>]
        {'\n'}
        stream = tape.<span style={{ color: '#9DC4AC' }}>basket</span>(addrs, max_per_query=<span style={{ color: '#9DC4AC' }}>1.20</span>)
        {'\n\n'}
        <span style={{ color: '#D38A55' }}>for</span> d <span style={{ color: '#D38A55' }}>in</span> stream:
        {'\n'}
        {'    '}<span style={{ color: '#D38A55' }}>print</span>(d.trader_addr, d.symbol, d.side)
      </CodeFrame>

      <P max={66}>
        Pricing is per-trader: each address charges its own per-query rate. The combined
        spend tally is in <Code>stream.spent_usdc</Code>.
      </P>
    </>
  );
}

// ─── topic: tape.aggregate ────────────────────────────────────────────────

function AggregateDoc() {
  return (
    <>
      <H1>
        Curated feeds. <Italic>One subscription.</Italic>
      </H1>
      <P>
        <Code>tape.aggregate("top-10")</Code> resolves to a <Code>basket</Code> of the
        Sharpe-ranked top N traders right now. Refreshed every time you call it. Useful
        when you want broad alpha without picking traders by hand.
      </P>

      <H2>Available feeds</H2>
      <CodeFrame>
        <span style={{ color: '#D38A55' }}>"top-10"</span>{'  '}<span style={{ color: '#7B6F5C' }}># Sharpe ≥ 0.5, ranked desc, capped at 10</span>
        {'\n'}
        <span style={{ color: '#D38A55' }}>"top-25"</span>
        {'\n'}
        <span style={{ color: '#D38A55' }}>"top-50"</span>
      </CodeFrame>

      <H2>What it does</H2>
      <P max={66}>
        Calls <Code>GET /traders/top?n=N</Code> on the listener, gets back the N
        addresses, then constructs a <Code>basket(...)</Code> over them. The Sharpe floor
        (<Code>0.5</Code>) is enforced server-side so a low-quality trader can't pollute
        an aggregate feed even if they crack the top N briefly.
      </P>

      <CodeFrame title="example.py">
        <span style={{ color: '#D38A55' }}>import</span> tape
        {'\n\n'}
        <span style={{ color: '#7B6F5C' }}># Sharpe top-10, 1.20 USDC per query</span>
        {'\n'}
        stream = tape.<span style={{ color: '#9DC4AC' }}>aggregate</span>(<span style={{ color: '#9DC4AC' }}>"top-10"</span>, max_per_query=<span style={{ color: '#9DC4AC' }}>1.20</span>)
        {'\n\n'}
        <span style={{ color: '#D38A55' }}>for</span> d <span style={{ color: '#D38A55' }}>in</span> stream:
        {'\n'}
        {'    '}replay_buffer.<span style={{ color: '#9DC4AC' }}>add</span>(d)
      </CodeFrame>
    </>
  );
}

// ─── topic: webhooks ──────────────────────────────────────────────────────

function WebhooksDoc() {
  return (
    <>
      <H1>
        Push, not pull. <Italic>Coming.</Italic>
      </H1>
      <P>
        Pull-style subscription via <Code>tape.subscribe(...)</Code> covers the RL training
        loop case. For event-driven consumers (alerting, copy-trading bots, indexers),
        push is on the roadmap.
      </P>

      <H2>Available today: SSE</H2>
      <P max={66}>
        The listener exposes a Server-Sent Events feed at{' '}
        <Code>GET /stream/{'{trader}'}</Code>. In demo mode it streams without payment;
        in chain mode the same payment-then-deliver gate applies.
      </P>

      <CodeFrame title="bash">
        <span style={{ color: '#A89F8C' }}>$ curl -N http://localhost:8000/stream/0xa1f2…?demo=1</span>
        {'\n\n'}
        data: {'{'}<span style={{ color: '#D38A55' }}>"decision_id"</span>: <span style={{ color: '#9DC4AC' }}>"0x…"</span>, <span style={{ color: '#D38A55' }}>"symbol"</span>: <span style={{ color: '#9DC4AC' }}>"BTC-PERP"</span>, <span style={{ color: '#D38A55' }}>"side"</span>: <span style={{ color: '#9DC4AC' }}>"LONG"</span>, …{'}'}
        {'\n'}
        data: {'{'}<span style={{ color: '#D38A55' }}>"decision_id"</span>: <span style={{ color: '#9DC4AC' }}>"0x…"</span>, …{'}'}
      </CodeFrame>

      <H2>Roadmap: HTTP webhooks</H2>
      <P max={66}>
        Register a URL + signing secret with the listener; on every decision the listener
        POSTs an HMAC-signed payload. Tracking is{' '}
        <a href="https://github.com/your-org/tape/issues" style={{ color: '#D38A55' }}>
          here
        </a>
        .
      </P>
    </>
  );
}

// ─── topic: decision schema ───────────────────────────────────────────────

const SCHEMA: [string, string, string | null][] = [
  ['decision_id', 'string', 'stable per-trader id; on-chain bytes32'],
  ['trader_addr', 'string', '0x… on hyperliquid'],
  ['occurred_at', 'datetime', 'wall-clock decision time, ms precision (ISO 8601)'],
  ['symbol', 'string', 'e.g. BTC-PERP, HYPE-PERP'],
  ['side', 'enum', 'LONG | SHORT | CLOSE | ADJUST'],
  ['size_usd', 'decimal', 'notional position delta'],
  ['leverage', 'decimal', 'effective leverage on the leg'],
  ['entry_px', 'decimal', null],
  ['exit_px', 'decimal | null', 'null while position is open'],
  ['realized_pnl', 'decimal | null', 'null while position is open'],
  ['hold_ms', 'integer | null', 'time from entry to exit; null while open'],
  ['hash', 'bytes32', 'pinned to arc · DecisionPointer'],
  ['pinned_tx', 'string | null', 'arc tx hash; null until pinner submits'],
];

function SchemaDoc() {
  return (
    <>
      <H1>
        Every decision is a <Italic>fully-attributed</Italic> action trace.
      </H1>
      <P>
        <Code>Decision</Code> is a pydantic model — validate it, dump it, log it. The hash
        column is <Code>keccak256(canonical_json)</Code> and is anchored on Arc the moment
        the pinner picks the row up.
      </P>

      <div
        style={{
          marginTop: 24,
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        {SCHEMA.map(([k, v, doc], i) => (
          <Row key={k} k={k} v={v} doc={doc} i={i} last={i === SCHEMA.length - 1} />
        ))}
      </div>

      <H2>Derived properties</H2>
      <P max={64}>
        <Code>decision.is_closed</Code> — true when <Code>exit_px</Code> or{' '}
        <Code>realized_pnl</Code> is set.
        <br />
        <Code>decision.time_to_exit</Code> — seconds from entry to exit (None while open).
      </P>
    </>
  );
}

// ─── topic: pricing tiers ─────────────────────────────────────────────────

const TIERS: [string, string, string][] = [
  ['0  Anonymous', 'default', 'no on-chain identity; trader can charge a premium'],
  ['1  OssResearch', 'discounted', 'attribution required; usually the cheapest tier'],
  ['2  VerifiedLab', 'pre-vetted', 'AI labs, research orgs (Anthropic, DeepMind, …)'],
  ['3  VerifiedFund', 'pre-vetted', 'quant funds, prop shops (Jane Street, Citadel, …)'],
];

function PricingDoc() {
  return (
    <>
      <H1>
        Per-trader. <Italic>Per-tier.</Italic>
      </H1>
      <P>
        Each opted-in trader sets a default per-decision price plus optional overrides
        per buyer tier. <Code>AccessGate</Code> looks up the price for the buyer's tier
        on every <Code>requestDecision</Code> call.
      </P>

      <H2>Tiers</H2>
      <div
        style={{
          marginTop: 16,
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        {TIERS.map(([k, v, doc], i) => (
          <Row key={k} k={k} v={v} doc={doc} i={i} last={i === TIERS.length - 1} />
        ))}
      </div>

      <H2>Trader-side: set a tier price</H2>
      <CodeFrame title="solidity">
        <span style={{ color: '#7B6F5C' }}>// $0.85 USDC for verified labs</span>
        {'\n'}
        registry.<span style={{ color: '#9DC4AC' }}>setTierPrice</span>(BuyerTier.VerifiedLab, <span style={{ color: '#9DC4AC' }}>850_000</span>);
        {'\n\n'}
        <span style={{ color: '#7B6F5C' }}>// fallback to default for any tier without an override</span>
        {'\n'}
        registry.<span style={{ color: '#9DC4AC' }}>updateProfile</span>(<span style={{ color: '#9DC4AC' }}>1_200_000</span>, profileHash);
      </CodeFrame>

      <H2>Protocol cut</H2>
      <P max={64}>
        <Code>PaymentRouter</Code> splits every payment 90/10 trader/protocol —{' '}
        <Code>TRADER_BPS = 9000</Code>, <Code>PROTOCOL_BPS = 1000</Code>. The split is
        atomic with delivery: if the transfer reverts, the buyer gets nothing.
      </P>
    </>
  );
}

// ─── topic: errors ────────────────────────────────────────────────────────

const ERRORS: [string, string, string][] = [
  ['401', 'no buyer', 'live mode requires the SDK to know who is paying — set TAPE_BUYER_PRIVATE_KEY'],
  ['402', 'payment required', 'no AccessLog for (buyer, decision) — caller must call AccessGate.requestDecision first'],
  ['404', 'not found', 'trader address or decision_id not in the listener\'s DB'],
  ['422', 'validation failed', 'request params didn\'t match the schema; details under .errors[]'],
  ['500', 'server error', 'unhandled exception server-side — incident logged with request_id; never leaks the stack'],
  ['503', 'not ready', '/healthz/ready: DB or chain RPC is failing; returned only by the readiness probe'],
];

function ErrorsDoc() {
  return (
    <>
      <H1>
        Errors are <Italic>typed.</Italic>
      </H1>
      <P>
        Every API failure returns <Code>application/problem+json</Code> (RFC 7807). The
        SDK wraps non-2xx responses in <Code>tape.ApiError</Code> — catch it once, branch
        on <Code>err.status</Code>.
      </P>

      <H2>Status codes</H2>
      <div
        style={{
          marginTop: 16,
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        {ERRORS.map(([k, v, doc], i) => (
          <Row key={k} k={k} v={v} doc={doc} i={i} last={i === ERRORS.length - 1} />
        ))}
      </div>

      <H2>SDK side</H2>
      <CodeFrame title="python">
        <span style={{ color: '#D38A55' }}>from</span> tape <span style={{ color: '#D38A55' }}>import</span> ApiError
        {'\n\n'}
        <span style={{ color: '#D38A55' }}>try</span>:
        {'\n'}
        {'    '}<span style={{ color: '#D38A55' }}>for</span> d <span style={{ color: '#D38A55' }}>in</span> tape.<span style={{ color: '#9DC4AC' }}>subscribe</span>(addr):
        {'\n'}
        {'        '}…
        {'\n'}
        <span style={{ color: '#D38A55' }}>except</span> ApiError <span style={{ color: '#D38A55' }}>as</span> e:
        {'\n'}
        {'    '}<span style={{ color: '#D38A55' }}>if</span> e.status == <span style={{ color: '#9DC4AC' }}>402</span>:
        {'\n'}
        {'        '}<span style={{ color: '#7B6F5C' }}># top up allowance + retry</span>
        {'\n'}
        {'        '}wallet.<span style={{ color: '#9DC4AC' }}>ensure_allowance</span>(<span style={{ color: '#9DC4AC' }}>100</span>)
        {'\n'}
        {'    '}<span style={{ color: '#D38A55' }}>elif</span> e.status == <span style={{ color: '#9DC4AC' }}>503</span>:
        {'\n'}
        {'        '}<span style={{ color: '#7B6F5C' }}># listener not ready — back off + reconnect</span>
        {'\n'}
        {'        '}time.<span style={{ color: '#9DC4AC' }}>sleep</span>(<span style={{ color: '#9DC4AC' }}>5</span>)
      </CodeFrame>
    </>
  );
}

// ─── run panel (used by quickstart) ────────────────────────────────────────

function RunPanel({
  running,
  setRunning,
  lines,
  spent,
  received,
}: {
  running: boolean;
  setRunning: (fn: (b: boolean) => boolean) => void;
  lines: { ts: string; d: SeedDecision; cost: number; charge: string }[];
  spent: number;
  received: number;
}) {
  return (
    <div
      style={{
        background: '#1A1410',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 4,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          padding: '8px 14px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 10,
          color: 'rgba(241,236,223,0.5)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {running && <span className="live-dot" />}
          <span>$ python quickstart.py</span>
        </div>
        <button
          onClick={() => setRunning((r) => !r)}
          style={{ background: 'transparent', border: 'none', color: '#D38A55', fontSize: 10, fontFamily: 'inherit' }}
        >
          {running ? 'PAUSE' : 'RUN'}
        </button>
      </div>
      <div style={{ padding: '14px 16px', fontSize: 11, lineHeight: 1.7, flex: 1, minHeight: 280 }}>
        {lines.length === 0 && <span style={{ color: 'rgba(241,236,223,0.4)' }}>connecting to tape...</span>}
        {lines.map((l, i) => {
          const isLong = l.d.side === 'LONG';
          return (
            <div key={i} style={{ opacity: 1 - i * 0.08, marginBottom: 4 }}>
              <span style={{ color: 'rgba(241,236,223,0.4)' }}>[{l.ts}]</span>
              <span style={{ color: isLong ? '#9DC4AC' : '#E29B85', marginLeft: 8 }}>{l.d.side}</span>
              <span style={{ marginLeft: 6 }}>{l.d.symbol}</span>
              <span style={{ opacity: 0.55, marginLeft: 6 }}>
                {formatUSD(l.d.size, { decimals: 0, compact: true })}
              </span>
              <span style={{ opacity: 0.4, marginLeft: 6 }}>@ {l.d.entry}</span>
              <span style={{ color: '#D38A55', marginLeft: 8 }}>−${l.cost.toFixed(2)}</span>
              <span style={{ opacity: 0.3, marginLeft: 6, fontSize: 10 }}>{l.charge}</span>
            </div>
          );
        })}
      </div>
      <div
        style={{
          padding: '10px 16px',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 16,
          fontSize: 11,
        }}
      >
        <Stat k="spent" v={`$${spent.toFixed(2)}`} c="#D38A55" />
        <Stat k="decisions" v={String(received)} />
        <Stat k="allowance" v="$50.00" sub={`${((spent / 50) * 100).toFixed(0)}% used`} />
      </div>
    </div>
  );
}

function Stat({ k, v, c, sub }: { k: string; v: string; c?: string; sub?: string }) {
  return (
    <div>
      <div style={{ fontSize: 9, opacity: 0.45, letterSpacing: '0.16em', textTransform: 'uppercase' }}>{k}</div>
      <div style={{ marginTop: 4, color: c ?? '#F1ECDF' }} className="tnum">
        {v}
      </div>
      {sub && <div style={{ fontSize: 9, opacity: 0.4, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}
