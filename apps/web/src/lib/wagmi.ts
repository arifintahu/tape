'use client';

import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import {
  bitgetWallet,
  braveWallet,
  coinbaseWallet,
  frameWallet,
  injectedWallet,
  metaMaskWallet,
  okxWallet,
  phantomWallet,
  rabbyWallet,
  safeWallet,
  trustWallet,
  walletConnectWallet,
} from '@rainbow-me/rainbowkit/wallets';
import { defineChain } from 'viem';

const chainId = Number(process.env.NEXT_PUBLIC_ARC_CHAIN_ID ?? 31337);

// Local Arc placeholder — point at `anvil` for hackathon dev. Replace with the
// real Arc testnet config when chain details are public.
export const arc = defineChain({
  id: chainId,
  name: chainId === 31337 ? 'Anvil' : 'Arc Testnet',
  nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 6 },
  rpcUrls: {
    default: { http: [process.env.NEXT_PUBLIC_ARC_RPC_URL ?? 'http://127.0.0.1:8545'] },
  },
  blockExplorers: {
    default: { name: 'Arc Explorer', url: process.env.NEXT_PUBLIC_ARC_EXPLORER ?? '#' },
  },
  testnet: true,
});

// RainbowKit's default picker only ships MetaMask / Rainbow / Coinbase /
// WalletConnect. Trader-focused EVM wallets (Rabby, OKX, Phantom-EVM, Brave,
// Trust, Bitget, Frame, Safe) are imported explicitly below. `injectedWallet`
// is the catch-all that picks up *any* `window.ethereum`-style browser
// extension — so wallets we don't have a dedicated icon for still show up
// when their extension is installed.
export const wagmiConfig = getDefaultConfig({
  appName: 'tape',
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? 'tape-hackathon',
  chains: [arc],
  ssr: true,
  wallets: [
    {
      groupName: 'Popular',
      wallets: [
        metaMaskWallet,
        rabbyWallet,
        okxWallet,
        coinbaseWallet,
        walletConnectWallet,
      ],
    },
    {
      groupName: 'Other',
      wallets: [
        injectedWallet,
        braveWallet,
        phantomWallet,
        trustWallet,
        bitgetWallet,
        frameWallet,
        safeWallet,
      ],
    },
  ],
});

export const CONTRACTS = {
  registry: process.env.NEXT_PUBLIC_TRADER_REGISTRY_ADDRESS ?? '',
  router: process.env.NEXT_PUBLIC_PAYMENT_ROUTER_ADDRESS ?? '',
  pointer: process.env.NEXT_PUBLIC_DECISION_POINTER_ADDRESS ?? '',
  gate: process.env.NEXT_PUBLIC_ACCESS_GATE_ADDRESS ?? '',
  usdc: process.env.NEXT_PUBLIC_USDC_ADDRESS ?? '',
} as const;

/** Returns true when every env-driven contract address is set. */
export function contractsReady(): boolean {
  return Boolean(
    CONTRACTS.registry &&
      CONTRACTS.router &&
      CONTRACTS.pointer &&
      CONTRACTS.gate &&
      CONTRACTS.usdc,
  );
}

// Minimal ABIs — only the calls the web app needs. Keeping them inline (vs.
// pulling generated artifacts) keeps the bundle small and the contract
// surface auditable in one place.
export const USDC_ABI = [
  {
    type: 'function',
    name: 'approve',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'allowance',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: '', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const;

export const ACCESS_GATE_ABI = [
  {
    type: 'function',
    name: 'requestDecision',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'trader', type: 'address' },
      { name: 'decisionId', type: 'bytes32' },
    ],
    outputs: [{ name: 'priceUsdc', type: 'uint256' }],
  },
] as const;

export const TRADER_REGISTRY_ABI = [
  {
    type: 'function',
    name: 'optIn',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'defaultPriceUsdc', type: 'uint128' },
      { name: 'profileHash', type: 'bytes32' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'isActive',
    stateMutability: 'view',
    inputs: [{ name: 'trader', type: 'address' }],
    outputs: [{ name: '', type: 'bool' }],
  },
] as const;
