/**
 * Type-safe HTTP client. Every response is validated with zod before it
 * reaches the UI; a schema mismatch surfaces as `ApiError` instead of
 * propagating undefined fields into render code.
 *
 * The previous hand-typed `lib/api.ts` is preserved as a compat shim for
 * any caller still importing the old paths.
 */
import { z } from 'zod';
import {
  BuyersResponseSchema,
  DecisionSchema,
  DecisionsResponseSchema,
  GlobalStatsSchema,
  HealthSchema,
  TopAggregateSchema,
  TraderDetailSchema,
  TradersResponseSchema,
} from './schemas';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || '/api';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T extends z.ZodTypeAny>(
  path: string,
  schema: T,
  init?: RequestInit,
): Promise<z.infer<T>> {
  const res = await fetch(`${API_BASE}${path}`, {
    cache: 'no-store',
    ...init,
  });
  if (!res.ok) {
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      // server didn't return JSON; ignore — status alone is enough
    }
    throw new ApiError(
      `${res.status} ${res.statusText} — ${path}`,
      res.status,
      body,
    );
  }
  const json = await res.json();
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(
      `Schema mismatch on ${path}: ${parsed.error.message}`,
      res.status,
      json,
    );
  }
  return parsed.data;
}

export const api = {
  health: () => request('/health', HealthSchema),
  stats: () => request('/stats', GlobalStatsSchema),
  traders: (params?: { min_sharpe?: number; limit?: number }) =>
    request(
      `/traders?min_sharpe=${params?.min_sharpe ?? 0}&limit=${params?.limit ?? 50}`,
      TradersResponseSchema,
    ),
  trader: (address: string) =>
    request(`/traders/${address}`, TraderDetailSchema),
  decisions: (trader: string, opts?: { limit?: number; preview?: boolean }) =>
    request(
      `/decisions/${trader}?limit=${opts?.limit ?? 50}&preview=${opts?.preview ? 1 : 0}`,
      DecisionsResponseSchema,
    ),
  decision: (trader: string, id: string, buyer: string) =>
    request(
      `/decisions/${trader}/${id}?buyer=${buyer}`,
      DecisionSchema,
    ),
  buyers: (trader: string) =>
    request(`/buyers/${trader}`, BuyersResponseSchema),
  topAggregate: (n = 10) =>
    request(`/traders/top?n=${n}`, TopAggregateSchema),
};

export type {
  BuyerRow,
  DecisionRow,
  GlobalStats,
  Side,
  TraderStat,
} from './schemas';
