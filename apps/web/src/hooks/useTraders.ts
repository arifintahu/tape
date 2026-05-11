'use client';

/**
 * React Query hooks for the listener API. The page-level fetch on the server
 * already gives us SSR'd HTML; this is for client-side revalidation, the
 * tickers, and the marketplace's view switches.
 */
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/index';

const STALE_30S = 30_000;

export function useGlobalStats() {
  return useQuery({
    queryKey: ['stats'],
    queryFn: () => api.stats(),
    staleTime: STALE_30S,
  });
}

export function useTraders(params?: { min_sharpe?: number; limit?: number }) {
  return useQuery({
    queryKey: ['traders', params],
    queryFn: () => api.traders(params),
    staleTime: STALE_30S,
  });
}

export function useTrader(address: string | undefined) {
  return useQuery({
    queryKey: ['trader', address],
    queryFn: () => api.trader(address as string),
    staleTime: STALE_30S,
    enabled: Boolean(address),
  });
}

export function useDecisions(
  trader: string | undefined,
  opts?: { limit?: number; preview?: boolean },
) {
  return useQuery({
    queryKey: ['decisions', trader, opts],
    queryFn: () => api.decisions(trader as string, opts),
    staleTime: STALE_30S,
    enabled: Boolean(trader),
  });
}

export function useBuyers(trader: string | undefined) {
  return useQuery({
    queryKey: ['buyers', trader],
    queryFn: () => api.buyers(trader as string),
    staleTime: STALE_30S,
    enabled: Boolean(trader),
  });
}
