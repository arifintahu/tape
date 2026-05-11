'use client';

import Link from 'next/link';
import { useState } from 'react';
import { type Address, keccak256, parseUnits, stringToHex } from 'viem';
import { useWriteContract } from 'wagmi';
import { CONTRACTS, TRADER_REGISTRY_ABI, contractsReady } from '@/lib/wagmi';
import { shortAddr } from '@/lib/format';

/**
 * Rendered on the dashboard when the connected wallet isn't yet a registered
 * trader (the listener returns 404 for `/traders/{addr}`). Single CTA:
 * `TraderRegistry.optIn(defaultPriceUsdc, profileHash)`.
 *
 * The price input is in dollars; we convert to USDC's 6-decimal uint128 for
 * the contract call. The profile hash is `keccak256(addr || price)` for now —
 * a real production app would pin a profile JSON to IPFS first.
 */
export function OptInCard({ address }: { address: string }) {
  const ready = contractsReady();
  const [price, setPrice] = useState('1.20');
  const [tx, setTx] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { writeContractAsync } = useWriteContract();

  const submit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const dollars = Number(price);
      if (!Number.isFinite(dollars) || dollars <= 0) {
        throw new Error('price must be a positive number');
      }
      const priceUsdc = parseUnits(dollars.toFixed(6), 6); // uint128 in 6-dec
      const profileHash = keccak256(stringToHex(`tape:${address}:${dollars}`));
      const hash = await writeContractAsync({
        abi: TRADER_REGISTRY_ABI,
        address: CONTRACTS.registry as Address,
        functionName: 'optIn',
        args: [priceUsdc, profileHash],
      });
      setTx(hash);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section style={{ padding: '48px 0 32px' }}>
      <div className="up mono" style={{ fontSize: 10, color: 'var(--accent)', marginBottom: 12 }}>
        NOT ON TAPE YET
      </div>
      <h1
        style={{
          margin: 0,
          fontSize: 'clamp(40px, 6vw, 64px)',
          fontWeight: 500,
          letterSpacing: '-0.02em',
          lineHeight: 1.05,
        }}
      >
        Opt in to{' '}
        <span className="serif" style={{ color: 'var(--accent)' }}>
          start earning.
        </span>
      </h1>
      <p
        style={{
          marginTop: 16,
          maxWidth: '52ch',
          fontSize: 15,
          lineHeight: 1.55,
          color: 'var(--ink-2)',
        }}
      >
        Your wallet{' '}
        <code className="mono" style={{ color: 'var(--ink)' }}>
          {shortAddr(address, 10, 8)}
        </code>{' '}
        isn't in the trader registry. Calling{' '}
        <code className="mono" style={{ color: 'var(--accent)' }}>
          TraderRegistry.optIn()
        </code>{' '}
        flips you live: the listener starts capturing your hyperliquid decisions, the
        marketplace lists your profile, and every paid query routes 90 % to you on Arc.
      </p>

      <div
        className="split-2"
        style={{
          marginTop: 36,
          gap: 32,
          alignItems: 'flex-start',
        }}
      >
        {/* form */}
        <div
          style={{
            padding: 24,
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            borderRadius: 4,
          }}
        >
          <div className="up mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 12 }}>
            DEFAULT PRICE
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span className="mono" style={{ fontSize: 20, color: 'var(--ink-3)' }}>
              $
            </span>
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              inputMode="decimal"
              className="mono tnum"
              style={{
                fontSize: 28,
                fontWeight: 500,
                background: 'transparent',
                border: 'none',
                color: 'var(--ink)',
                outline: 'none',
                width: 120,
                fontFamily: 'inherit',
              }}
            />
            <span className="mono" style={{ fontSize: 14, color: 'var(--ink-3)' }}>
              / decision
            </span>
          </div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 6 }}>
            anonymous tier rate · raise/lower in dashboard later
          </div>

          <button
            onClick={submit}
            disabled={!ready || submitting || tx !== null}
            style={{
              marginTop: 20,
              width: '100%',
              padding: '14px 16px',
              background: tx ? 'var(--positive)' : 'var(--ink)',
              color: 'var(--bg)',
              border: 'none',
              borderRadius: 4,
              fontFamily: 'inherit',
              fontSize: 14,
              fontWeight: 500,
              cursor: !ready || submitting || tx !== null ? 'not-allowed' : 'pointer',
              opacity: !ready || submitting ? 0.6 : 1,
            }}
          >
            {tx ? '✓ opt-in submitted' : submitting ? 'submitting…' : 'Opt in'}
          </button>

          {!ready && (
            <div
              className="mono"
              style={{ fontSize: 10, color: 'var(--warn)', marginTop: 12, lineHeight: 1.5 }}
            >
              contracts not configured — set NEXT_PUBLIC_TRADER_REGISTRY_ADDRESS in apps/web/.env after running{' '}
              <code>forge script Deploy.s.sol</code>
            </div>
          )}

          {error && (
            <div
              className="mono"
              style={{ fontSize: 10, color: 'var(--negative)', marginTop: 12, lineHeight: 1.5, wordBreak: 'break-all' }}
            >
              {error}
            </div>
          )}

          {tx && (
            <div
              className="mono"
              style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 12, wordBreak: 'break-all' }}
            >
              tx <code style={{ color: 'var(--positive)' }}>{tx}</code> — refresh once mined
            </div>
          )}
        </div>

        {/* what happens */}
        <div>
          <div className="up mono" style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 12 }}>
            WHAT OPT-IN DOES
          </div>
          <Step n="01" title="TraderRegistry.optIn(price, profileHash)" sub="one tx, gas paid in USDC on Arc" />
          <Step n="02" title="Listener whitelists you" sub="hyperliquid websocket subscription begins" />
          <Step n="03" title="Marketplace lists your profile" sub="anonymous label until you set a handle" />
          <Step n="04" title="Buyers pay per query" sub="90 % to you, 10 % to protocol, atomic with delivery" last />

          <div
            className="mono"
            style={{
              marginTop: 24,
              fontSize: 10,
              color: 'var(--ink-3)',
              lineHeight: 1.6,
            }}
          >
            Want to look around first?{' '}
            <Link href="/marketplace" style={{ color: 'var(--accent)' }}>
              browse the marketplace →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Step({
  n,
  title,
  sub,
  last,
}: {
  n: string;
  title: string;
  sub: string;
  last?: boolean;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '32px 1fr',
        gap: 12,
        paddingBottom: last ? 0 : 16,
      }}
    >
      <div style={{ position: 'relative' }}>
        <div
          style={{
            width: 22,
            height: 22,
            borderRadius: 2,
            background: 'var(--accent)',
            color: 'var(--bg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 10,
            fontWeight: 600,
            fontFamily: 'JetBrains Mono, monospace',
          }}
        >
          {n}
        </div>
        {!last && (
          <div
            style={{
              position: 'absolute',
              left: 11,
              top: 26,
              bottom: -10,
              width: 1,
              background: 'var(--line)',
            }}
          />
        )}
      </div>
      <div>
        <div
          className="mono"
          style={{ fontSize: 13, color: 'var(--ink)', wordBreak: 'break-all' }}
        >
          {title}
        </div>
        <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 3 }}>{sub}</div>
      </div>
    </div>
  );
}
