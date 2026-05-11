/**
 * Compat shim — re-exports the new zod-validated client at `./api/index.ts`.
 *
 * Existing callers (`import { api, type TraderStat } from '@/lib/api'`)
 * keep working unchanged; new code should import from `@/lib/api/index`.
 */
export {
  API_BASE,
  ApiError,
  api,
  type BuyerRow,
  type DecisionRow,
  type GlobalStats,
  type Side,
  type TraderStat,
} from './api/index';
