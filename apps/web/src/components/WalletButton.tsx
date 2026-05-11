'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useDisconnect } from 'wagmi';

/**
 * Brand-styled wallet control. Wraps RainbowKit's `ConnectButton.Custom` so
 * we can render the connect / connected / wrong-chain states with the same
 * Bloomberg-meets-Stripe pill that ships across marketplace + dashboard.
 *
 * Why custom: the default ConnectButton hides Disconnect behind an account
 * modal. Users on a fresh demo expect to see "Disconnect" inline next to
 * their address, so we render it explicitly when connected.
 */
export function WalletButton() {
  const { disconnect } = useDisconnect();

  return (
    <ConnectButton.Custom>
      {({ account, chain, openConnectModal, openChainModal, mounted }) => {
        // RainbowKit recommends hiding the entire control until mounted to
        // avoid a hydration flash where the button shows the wrong state.
        const ready = mounted;
        const wrap = (children: React.ReactNode) => (
          <div
            {...(!ready && { 'aria-hidden': true, style: { opacity: 0, pointerEvents: 'none' } })}
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            {children}
          </div>
        );

        if (!ready || !account || !chain) {
          return wrap(
            <button
              type="button"
              onClick={openConnectModal}
              style={pillButton('solid')}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.85')}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
            >
              Connect →
            </button>,
          );
        }

        if (chain.unsupported) {
          return wrap(
            <button
              type="button"
              onClick={openChainModal}
              style={{ ...pillButton('solid'), background: 'var(--negative)' }}
            >
              Wrong network
            </button>,
          );
        }

        return wrap(
          <>
            <span
              className="mono"
              title={account.address}
              style={{
                fontSize: 12,
                padding: '6px 12px',
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 999,
                color: 'var(--ink)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                maxWidth: 180,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              <span className="live-dot" style={{ background: 'var(--positive)' }} />
              {account.displayName}
            </span>
            <button
              type="button"
              onClick={() => disconnect()}
              aria-label={`Disconnect ${account.displayName}`}
              style={pillButton('outline')}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--ink)';
                e.currentTarget.style.color = 'var(--bg)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = 'var(--ink)';
              }}
            >
              Disconnect
            </button>
          </>,
        );
      }}
    </ConnectButton.Custom>
  );
}

function pillButton(variant: 'solid' | 'outline'): React.CSSProperties {
  const solid: React.CSSProperties = {
    background: 'var(--ink)',
    color: 'var(--bg)',
    border: 'none',
  };
  const outline: React.CSSProperties = {
    background: 'transparent',
    color: 'var(--ink)',
    border: '1px solid var(--ink)',
  };
  return {
    padding: '7px 14px',
    fontSize: 12,
    fontWeight: 500,
    fontFamily: 'inherit',
    borderRadius: 999,
    cursor: 'pointer',
    lineHeight: 1.2,
    transition: 'background-color 0.12s, color 0.12s, opacity 0.12s',
    ...(variant === 'solid' ? solid : outline),
  };
}
