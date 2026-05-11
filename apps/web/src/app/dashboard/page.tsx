import { TraderDashboard } from '@/components/TraderDashboard';

// Wallet-required client surface. No SSR fetch — the trader dashboard is
// always keyed to the connected wallet, so there's no useful initial state
// before hydration. To browse a specific trader's public profile, use
// `/marketplace/<address>` instead.
export const dynamic = 'force-dynamic';

export default function DashboardPage() {
  return <TraderDashboard />;
}
