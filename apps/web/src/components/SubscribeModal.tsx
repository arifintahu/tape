'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useEffect, useMemo, useState } from 'react';
import { type Address, parseUnits } from 'viem';
import { useAccount, useReadContract, useWriteContract } from 'wagmi';
import { api, type DecisionRow, type TraderStat } from '@/lib/api';
import { ACCESS_GATE_ABI, CONTRACTS, USDC_ABI, contractsReady } from '@/lib/wagmi';
import { shortAddr } from '@/lib/format';

// ─── modal shell ──────────────────────────────────────────────────────────

export function SubscribeModal({
  trader,
  onClose,
}: {
  trader: TraderStat;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'sdk' | 'live'>('sdk');

  // Lock body scroll while open + close on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscribe-title"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(20, 17, 12, 0.55)',
        backdropFilter: 'blur(6px)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 640,
          maxHeight: '90vh',
          overflow: 'auto',
          background: 'var(--bg)',
          border: '1px solid var(--ink)',
          borderRadius: 6,
          color: 'var(--ink)',
          fontFamily: 'inherit',
        }}
      >
        <header
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid var(--line)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div>
            <div className="up mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4 }}>
              SUBSCRIBE
            </div>
            <h2 id="subscribe-title" style={{ margin: 0, fontSize: 22, fontWeight: 500, letterSpacing: '-0.01em' }}>
              {trader.handle ?? shortAddr(trader.address)}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              background: 'transparent',
              border: 'none',
              fontSize: 22,
              color: 'var(--ink-3)',
              cursor: 'pointer',
              padding: 4,
              lineHeight: 1,
            }}
          >
            ×
          </button>
        </header>

        <div
          role="tablist"
          style={{
            display: 'flex',
            gap: 0,
            borderBottom: '1px solid var(--line)',
          }}
        >
          <Tab id="sdk" label="Python SDK" current={tab} onClick={() => setTab('sdk')} />
          <Tab id="live" label="Buy on-chain" current={tab} onClick={() => setTab('live')} />
        </div>

        <div style={{ padding: 24 }}>
          {tab === 'sdk' && <SdkTab trader={trader} />}
          {tab === 'live' && <LiveTab trader={trader} />}
        </div>
      </div>
    </div>
  );
}

function Tab({
  id,
  label,
  current,
  onClick,
}: {
  id: 'sdk' | 'live';
  label: string;
  current: 'sdk' | 'live';
  onClick: () => void;
}) {
  const active = current === id;
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      style={{
        flex: 1,
        padding: '14px 16px',
        background: 'transparent',
        border: 'none',
        borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent',
        color: active ? 'var(--accent)' : 'var(--ink-2)',
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: 11,
        letterSpacing: '0.18em',
        textTransform: 'uppercase',
        fontWeight: 500,
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  );
}

// ─── SDK tab ──────────────────────────────────────────────────────────────

function SdkTab({ trader }: { trader: TraderStat }) {
  const snippet = `import tape

stream = tape.subscribe(
    trader_addr="${trader.address}",
    max_per_query=${trader.price_per_decision_usdc.toFixed(2)},
    delay_tolerance="realtime",
)

for decision in stream:
    agent.observe(decision)
    replay_buffer.add(decision)
`;
  const [copied, setCopied] = useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--ink-2)' }}>
        One <code className="mono" style={{ color: 'var(--accent)' }}>pip install</code>, one allowance,
        one iterator. USDC is auto-charged per item from your buyer wallet under a programmable cap
        you control.
      </p>

      <CodeBlock
        title="quickstart.py"
        copyText={snippet}
        copied={copied}
        onCopy={() => {
          navigator.clipboard.writeText(snippet);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
      >
{`import tape

stream = tape.subscribe(
    trader_addr="${trader.address}",
    max_per_query=${trader.price_per_decision_usdc.toFixed(2)},
    delay_tolerance="realtime",
)

for decision in stream:
    agent.observe(decision)
    replay_buffer.add(decision)`}
      </CodeBlock>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 12,
          fontSize: 12,
        }}
      >
        <Spec k="install" v="pip install tape-sdk" />
        <Spec k="auth" v="tape auth --wallet 0x..." />
        <Spec k="rate" v={`$${trader.price_per_decision_usdc.toFixed(2)} / decision`} />
        <Spec k="settles" v="USDC on Arc · sub-cent fees" />
      </div>

      <p
        className="mono"
        style={{
          fontSize: 10,
          color: 'var(--ink-3)',
          letterSpacing: '0.04em',
          margin: 0,
        }}
      >
        Full docs at <a href="/docs" style={{ color: 'var(--accent)' }}>localhost:3000/docs</a> · 90 % to the trader · 10 % to the protocol
      </p>
    </div>
  );
}

function Spec({ k, v }: { k: string; v: string }) {
  return (
    <div
      style={{
        padding: '10px 12px',
        background: 'var(--surface)',
        border: '1px solid var(--line)',
        borderRadius: 4,
      }}
    >
      <div className="mono up" style={{ fontSize: 9, color: 'var(--ink-3)', marginBottom: 4 }}>
        {k}
      </div>
      <div className="mono" style={{ fontSize: 12, color: 'var(--ink)' }}>
        {v}
      </div>
    </div>
  );
}

// ─── Live (on-chain) tab ─────────────────────────────────────────────────

type Step = 'idle' | 'pickingDecision' | 'approving' | 'requesting' | 'waitingServe' | 'served' | 'error';

function LiveTab({ trader }: { trader: TraderStat }) {
  const ready = contractsReady();
  const { isConnected, address: buyer } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const [step, setStep] = useState<Step>('idle');
  const [error, setError] = useState<string | null>(null);
  const [decisionId, setDecisionId] = useState<string | null>(null);
  const [served, setServed] = useState<DecisionRow | null>(null);

  const priceRaw = parseUnits(trader.price_per_decision_usdc.toFixed(6), 6);
  const allowanceTopUp = parseUnits('50', 6); // top up to 50 USDC if below

  const allowanceQ = useReadContract({
    abi: USDC_ABI,
    address: CONTRACTS.usdc as Address,
    functionName: 'allowance',
    args: buyer && CONTRACTS.router ? [buyer, CONTRACTS.router as Address] : undefined,
    query: { enabled: Boolean(buyer && ready) },
  });

  const balanceQ = useReadContract({
    abi: USDC_ABI,
    address: CONTRACTS.usdc as Address,
    functionName: 'balanceOf',
    args: buyer ? [buyer] : undefined,
    query: { enabled: Boolean(buyer && ready) },
  });

  const allowance = (allowanceQ.data as bigint | undefined) ?? 0n;
  const balance = (balanceQ.data as bigint | undefined) ?? 0n;
  const needsApproval = allowance < priceRaw;

  const buy = async () => {
    setError(null);
    try {
      // 1. Pick the most recent decision the trader has on offer.
      setStep('pickingDecision');
      const r = await api.decisions(trader.address, { limit: 1, preview: true });
      const did = r.decisions[0]?.decision_id;
      if (!did) {
        throw new Error('this trader has no available decisions yet');
      }
      setDecisionId(did);

      // 2. Top up USDC allowance if it's below the price.
      if (allowance < priceRaw) {
        setStep('approving');
        await writeContractAsync({
          abi: USDC_ABI,
          address: CONTRACTS.usdc as Address,
          functionName: 'approve',
          args: [CONTRACTS.router as Address, allowanceTopUp],
        });
        await allowanceQ.refetch();
      }

      // 3. Buy the decision.
      setStep('requesting');
      const decisionIdBytes = did as `0x${string}`;
      await writeContractAsync({
        abi: ACCESS_GATE_ABI,
        address: CONTRACTS.gate as Address,
        functionName: 'requestDecision',
        args: [trader.address as Address, decisionIdBytes],
      });

      // 4. The listener tails events; poll until access_logs lands.
      setStep('waitingServe');
      const start = Date.now();
      while (Date.now() - start < 30_000) {
        try {
          const d = await api.decision(trader.address, did, buyer!.toLowerCase());
          setServed(d);
          setStep('served');
          return;
        } catch {
          await new Promise((res) => setTimeout(res, 1500));
        }
      }
      throw new Error('listener did not serve the decision within 30 s');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStep('error');
    }
  };

  if (!ready) {
    return (
      <Notice tone="warn" title="Contracts not configured">
        On-chain buy needs the contract addresses in <code className="mono">apps/web/.env</code>.
        Set <code className="mono">NEXT_PUBLIC_*_ADDRESS</code> after running{' '}
        <code className="mono">forge script Deploy.s.sol</code>, then refresh.
      </Notice>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div
        style={{
          padding: '14px 16px',
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          borderRadius: 4,
        }}
      >
        <div className="up mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 6 }}>
          PRICE
        </div>
        <div className="mono tnum" style={{ fontSize: 28, fontWeight: 500 }}>
          ${trader.price_per_decision_usdc.toFixed(2)}
        </div>
        <div className="mono" style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4 }}>
          buys 1 decision · routed 90 / 10 trader / protocol · settles in USDC
        </div>
      </div>

      {!isConnected ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0' }}>
          <ConnectButton />
        </div>
      ) : (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              fontSize: 12,
            }}
          >
            <Spec k="buyer" v={shortAddr(buyer!, 8, 6)} />
            <Spec k="balance" v={`${(Number(balance) / 1e6).toFixed(2)} USDC`} />
            <Spec k="allowance" v={`${(Number(allowance) / 1e6).toFixed(2)} USDC`} />
            <Spec k="needs approval?" v={needsApproval ? 'yes' : 'no'} />
          </div>

          <button
            onClick={buy}
            disabled={step !== 'idle' && step !== 'served' && step !== 'error'}
            style={{
              padding: '14px 18px',
              background: 'var(--ink)',
              color: 'var(--bg)',
              border: 'none',
              borderRadius: 4,
              fontFamily: 'inherit',
              fontSize: 14,
              fontWeight: 500,
              cursor: step === 'idle' || step === 'served' || step === 'error' ? 'pointer' : 'progress',
              opacity: step === 'idle' || step === 'served' || step === 'error' ? 1 : 0.6,
            }}
          >
            {buttonLabel(step, needsApproval)}
          </button>

          <Steps step={step} needsApproval={needsApproval} />

          {error && (
            <Notice tone="error" title="Transaction failed">
              <code className="mono" style={{ fontSize: 11 }}>{error}</code>
            </Notice>
          )}

          {served && <ServedDecision decision={served} />}
        </>
      )}
    </div>
  );
}

function buttonLabel(step: Step, needsApproval: boolean): string {
  switch (step) {
    case 'pickingDecision':
      return 'fetching latest decision…';
    case 'approving':
      return 'approving USDC…';
    case 'requesting':
      return 'calling AccessGate…';
    case 'waitingServe':
      return 'waiting for listener…';
    case 'served':
      return 'buy another';
    case 'error':
      return 'try again';
    default:
      return needsApproval ? 'Approve + buy 1 decision' : 'Buy 1 decision';
  }
}

function Steps({ step, needsApproval }: { step: Step; needsApproval: boolean }) {
  const items: { id: Step; label: string }[] = [
    { id: 'pickingDecision', label: 'Pick latest decision' },
    ...(needsApproval ? [{ id: 'approving' as Step, label: 'Approve USDC allowance' }] : []),
    { id: 'requesting', label: 'Call AccessGate.requestDecision' },
    { id: 'waitingServe', label: 'Listener tails event + serves' },
  ];

  const order: Step[] = ['pickingDecision', 'approving', 'requesting', 'waitingServe', 'served'];
  const idx = order.indexOf(step);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {items.map((s, i) => {
        const sIdx = order.indexOf(s.id);
        const done = idx > sIdx || step === 'served';
        const active = step === s.id;
        return (
          <div
            key={s.id}
            className="mono"
            style={{
              fontSize: 11,
              color: done ? 'var(--positive)' : active ? 'var(--accent)' : 'var(--ink-3)',
              padding: '4px 0',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>{`0${i + 1} ·`}</span>
            <span>{done ? '✓' : active ? '…' : ' '}</span>
            <span>{s.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function ServedDecision({ decision }: { decision: DecisionRow }) {
  return (
    <div
      style={{
        padding: 16,
        background: 'var(--surface)',
        border: '1px solid var(--positive)',
        borderRadius: 4,
      }}
    >
      <div className="up mono" style={{ fontSize: 9, color: 'var(--positive)', marginBottom: 8 }}>
        ✓ SERVED
      </div>
      <div
        className="mono"
        style={{
          fontSize: 11,
          lineHeight: 1.7,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-all',
          color: 'var(--ink)',
        }}
      >
        {JSON.stringify(decision, null, 2)}
      </div>
    </div>
  );
}

function Notice({
  tone,
  title,
  children,
}: {
  tone: 'warn' | 'error';
  title: string;
  children: React.ReactNode;
}) {
  const color = tone === 'error' ? 'var(--negative)' : 'var(--warn)';
  return (
    <div
      style={{
        padding: 16,
        background: 'var(--surface)',
        border: `1px solid ${color}`,
        borderRadius: 4,
      }}
    >
      <div className="up mono" style={{ fontSize: 9, color, marginBottom: 8 }}>
        {title}
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--ink-2)' }}>{children}</div>
    </div>
  );
}

function CodeBlock({
  title,
  children,
  copyText,
  copied,
  onCopy,
}: {
  title: string;
  children: React.ReactNode;
  copyText: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div
      style={{
        background: '#0E0B07',
        border: '1px solid var(--line)',
        borderRadius: 4,
        overflow: 'hidden',
        color: '#F1ECDF',
      }}
    >
      <div
        style={{
          padding: '8px 14px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: 10,
          color: 'rgba(241,236,223,0.5)',
        }}
      >
        <span className="mono">{title}</span>
        <button
          onClick={onCopy}
          aria-label={copied ? 'copied' : 'copy code'}
          style={{
            background: 'transparent',
            border: 'none',
            color: copied ? '#9DC4AC' : '#D38A55',
            fontFamily: 'inherit',
            fontSize: 10,
            cursor: 'pointer',
          }}
        >
          {copied ? '✓ COPIED' : 'COPY'}
        </button>
      </div>
      <pre
        style={{
          margin: 0,
          padding: '14px 18px',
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
