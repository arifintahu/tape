import { RLDemo } from '@/components/RLDemo';

export const dynamic = 'force-dynamic';

export default function RLDemoPage() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <RLDemo />
    </div>
  );
}
