/**
 * Runtime schemas for every API response we read.
 *
 * The listener's API surface is defined in `services/listener/tape_listener/api`.
 * Keep these schemas mirrored — if the listener changes a payload shape, this
 * file is the single place the web app needs to update.
 *
 * Why zod and not just TypeScript types: a deployment skew between the web
 * and the listener turns into a clear runtime error here, rather than a
 * silent `undefined` propagating into the UI.
 */
import { z } from 'zod';

export const SideSchema = z.enum(['LONG', 'SHORT', 'CLOSE', 'ADJUST']);
export type Side = z.infer<typeof SideSchema>;

export const GlobalStatsSchema = z.object({
  traders: z.number().int().nonnegative(),
  decisions_30d: z.number().int().nonnegative(),
  volume_30d_usd: z.number().nonnegative(),
  paid_out_usdc: z.number().nonnegative(),
});
export type GlobalStats = z.infer<typeof GlobalStatsSchema>;

export const TraderStatSchema = z.object({
  address: z.string(),
  handle: z.string().nullable(),
  decisions: z.number().int().nonnegative(),
  closed: z.number().int().nonnegative(),
  win_rate: z.number(),
  sharpe: z.number(),
  pnl_30d: z.number(),
  avg_size_usd: z.number(),
  focus: z.array(z.string()),
  style: z.string().nullable(),
  accent_color: z.string().nullable(),
  price_per_decision_usdc: z.number(),
  verified: z.boolean(),
});
export type TraderStat = z.infer<typeof TraderStatSchema>;

export const TradersResponseSchema = z.object({
  traders: z.array(TraderStatSchema),
  count: z.number().int().nonnegative(),
});

export const TopAggregateSchema = z.object({
  top: z.array(z.string()),
  n: z.number().int().nonnegative(),
});

export const TraderDetailSchema = z.object({
  trader: TraderStatSchema,
  earned_usdc: z.number().nonnegative(),
});

export const DecisionSchema = z.object({
  schema_version: z.number(),
  decision_id: z.string(),
  trader_addr: z.string(),
  occurred_at: z.string(),
  symbol: z.string(),
  side: SideSchema,
  size_usd: z.number(),
  leverage: z.number(),
  entry_px: z.number().nullable().optional(),
  exit_px: z.number().nullable().optional(),
  realized_pnl: z.number().nullable().optional(),
  hold_ms: z.number().nullable().optional(),
  hash: z.string().nullable().optional(),
  pinned_tx: z.string().nullable().optional(),
});
export type DecisionRow = z.infer<typeof DecisionSchema>;

export const DecisionsResponseSchema = z.object({
  trader: z.string(),
  count: z.number().int().nonnegative(),
  decisions: z.array(DecisionSchema),
});

export const BuyerRowSchema = z.object({
  buyer: z.string(),
  queries: z.number().int().nonnegative(),
  spend_usdc: z.number(),
  last_seen: z.string().nullable(),
});
export type BuyerRow = z.infer<typeof BuyerRowSchema>;

export const BuyersResponseSchema = z.object({
  trader: z.string(),
  buyers: z.array(BuyerRowSchema),
});

export const HealthSchema = z.object({
  ok: z.boolean(),
  demo_mode: z.boolean(),
  chain_id: z.number(),
});
